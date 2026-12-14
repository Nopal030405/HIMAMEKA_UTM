import { firebaseConfig, APP_CONFIG } from './firebase-config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js';
import {
    getAuth,
    GoogleAuthProvider,
    signInWithPopup,
    signOut,
    onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js';
import {
    getFirestore,
    collection,
    doc,
    getDoc,
    getDocs,
    setDoc,
    addDoc,
    updateDoc,
    deleteDoc,
    onSnapshot,
    writeBatch,
    runTransaction
} from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js';

const IS_FIREBASE_CONFIGURED = Boolean(
    firebaseConfig &&
    firebaseConfig.apiKey &&
    !firebaseConfig.apiKey.includes('PASTE_') &&
    firebaseConfig.projectId &&
    !firebaseConfig.projectId.includes('PASTE_')
);

const DEFAULT_KOP_WARNING =
    'Sesuaikan KOP suratnya jangan Lupa (apabila surat dari panitia pelaksana maka beri keterangan PANITIA PELAKSANA "APA", jika bukan maka hapus tulisan "PANITIA PELAKSANA" pada KOP nya.';

const DEFAULT_HERO_SLIDES = [
    {
        id: 'default-1',
        eyebrow: 'UNIVERSITAS TRUNOJOYO MADURA',
        title: 'Himpunan Mahasiswa',
        highlight: 'Mekatronika.',
        subtitle: 'Portal resmi Himpunan Mahasiswa Mekatronika UTM — pusat informasi, kolaborasi, dan layanan administrasi digital himpunan.',
        image_url: '/static/assets/hero/slide-1.jpg?v=20261210',
        sort_order: 1
    },
    {
        id: 'default-2',
        eyebrow: 'UNIVERSITAS TRUNOJOYO MADURA',
        title: 'Pengajuan Nomor Surat',
        highlight: 'Cepat & Terkontrol.',
        subtitle: 'Ajukan penomoran surat kepanitiaan maupun internal organisasi secara instan dengan persetujuan Admin.',
        image_url: '/static/assets/hero/slide-2.jpg?v=20261210',
        sort_order: 2
    },
    {
        id: 'default-3',
        eyebrow: 'MEKASUR • HIMAMEKA UTM',
        title: 'Template Surat Resmi',
        highlight: 'Siap Pakai.',
        subtitle: 'Akses format baku surat tugas, undangan, hingga keterangan sesuai standar administrasi himpunan.',
        image_url: '/static/assets/hero/slide-3.jpg?v=20261210',
        sort_order: 3
    }
];

const DEFAULT_TEMPLATES = [
    {
        id: 'tpl-1',
        nama: 'Surat Tugas',
        desc: 'Format standar untuk penugasan anggota atau pengurus.',
        url: '/static/document_templates/Surat_Tugas.rtf',
        fileName: 'Surat_Tugas.rtf',
        icon: '📋'
    },
    {
        id: 'tpl-2',
        nama: 'Surat Undangan',
        desc: 'Template undangan resmi untuk keperluan internal maupun eksternal.',
        url: '/static/document_templates/Surat_Undangan.rtf',
        fileName: 'Surat_Undangan.rtf',
        icon: '✉️'
    },
    {
        id: 'tpl-3',
        nama: 'Surat Keterangan',
        desc: 'Format baku untuk menerbitkan surat keterangan organisasi.',
        url: '/static/document_templates/Surat_Keterangan.rtf',
        fileName: 'Surat_Keterangan.rtf',
        icon: '📝'
    }
];

const DEFAULT_CONTACTS = [
    { name: 'Nopal', phone: '082229136632' },
    { name: 'Gita', phone: '081935135877' }
];

const escapeHtml = (str = '') => String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const extractLeadingNumber = (nomor) => {
    if (!nomor) return 0;
    const m = String(nomor).match(/^\s*(\d+)\s*\//);
    return m ? parseInt(m[1], 10) : 0;
};

const pad3 = (n) => String(n).padStart(3, '0');

let fbApp = null;
let auth = null;
let db = null;
let googleProvider = null;

if (IS_FIREBASE_CONFIGURED) {
    fbApp = initializeApp(firebaseConfig);
    auth = getAuth(fbApp);
    db = getFirestore(fbApp);
    googleProvider = new GoogleAuthProvider();
    googleProvider.setCustomParameters({ prompt: 'select_account' });
}

let currentRole = 'viewer';
let currentAdminEmail = '';
let explicitGoogleSignInPending = false;
let storageModuleCache = null;

const getStorageApi = async () => {
    if (!APP_CONFIG.USE_FIREBASE_STORAGE || !fbApp) return null;
    if (!storageModuleCache) {
        const mod = await import('https://www.gstatic.com/firebasejs/12.16.0/firebase-storage.js');
        storageModuleCache = {
            ...mod,
            storage: mod.getStorage(fbApp)
        };
    }
    return storageModuleCache;
};

const compressImageToDataUrl = (file, maxBytes = APP_CONFIG.MAX_FIRESTORE_DATAURL_BYTES) => {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const objectUrl = URL.createObjectURL(file);
        img.onload = () => {
            URL.revokeObjectURL(objectUrl);
            const maxW = 1600;
            let w = img.naturalWidth || img.width;
            let h = img.naturalHeight || img.height;
            if (w > maxW) {
                h = Math.round(h * (maxW / w));
                w = maxW;
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);

            let quality = 0.84;
            let dataUrl = canvas.toDataURL('image/jpeg', quality);
            while (dataUrl.length > maxBytes && quality > 0.42) {
                quality -= 0.1;
                dataUrl = canvas.toDataURL('image/jpeg', quality);
            }
            if (dataUrl.length > maxBytes) {
                const scale = 0.72;
                canvas.width = Math.round(w * scale);
                canvas.height = Math.round(h * scale);
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                dataUrl = canvas.toDataURL('image/jpeg', 0.7);
            }
            resolve(dataUrl);
        };
        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('Gagal membaca file gambar.'));
        };
        img.src = objectUrl;
    });
};

const readFileAsDataUrl = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
});

const uploadHeroAsset = async (file) => {
    const storageApi = await getStorageApi();
    if (storageApi) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `hero/${Date.now()}_${safeName}`;
        const storageRef = storageApi.ref(storageApi.storage, path);
        await storageApi.uploadBytes(storageRef, file);
        const url = await storageApi.getDownloadURL(storageRef);
        return { url, storagePath: path };
    }
    const dataUrl = await compressImageToDataUrl(file);
    return { url: dataUrl, storagePath: '' };
};

const uploadTemplateAsset = async (file) => {
    const storageApi = await getStorageApi();
    if (storageApi) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `templates/${Date.now()}_${safeName}`;
        const storageRef = storageApi.ref(storageApi.storage, path);
        await storageApi.uploadBytes(storageRef, file);
        const url = await storageApi.getDownloadURL(storageRef);
        return { url, storagePath: path };
    }
    if (file.size > 520 * 1024) {
        throw new Error(
            'Ukuran file melebihi 500 KB pada Opsi A (Gratis). Silakan gunakan kolom Link Google Drive / URL di bawah, atau upgrade ke Opsi B (Blaze Storage).'
        );
    }
    const dataUrl = await readFileAsDataUrl(file);
    if (dataUrl.length > APP_CONFIG.MAX_FIRESTORE_DATAURL_BYTES) {
        throw new Error('File terlalu besar untuk disimpan di Firestore (Opsi A). Gunakan Link Google Drive / URL.');
    }
    return { url: dataUrl, storagePath: '' };
};

const deleteStorageAssetIfAny = async (storagePath) => {
    if (!storagePath) return;
    const storageApi = await getStorageApi();
    if (!storageApi) return;
    try {
        await storageApi.deleteObject(storageApi.ref(storageApi.storage, storagePath));
    } catch (err) {
        console.warn('Gagal menghapus file lama di Storage:', err);
    }
};

document.addEventListener('DOMContentLoaded', () => {
    const configBanner = document.getElementById('firebase-config-banner');
    if (!IS_FIREBASE_CONFIGURED && configBanner) {
        configBanner.classList.remove('hidden');
    }

    // Shared app state
    let allLetters = [];
    let suratData = [];
    let pendingData = [];
    let allIncoming = [];
    let incomingApproved = [];
    let incomingPending = [];
    let heroSlides = [];
    let templateData = [];
    let contactsData = [...DEFAULT_CONTACTS];
    let adminWhitelist = [];
    let generalSettings = {
        min_next_letter_number: 1,
        kop_reminder_text: DEFAULT_KOP_WARNING,
        last_assigned_number: 0,
        active_year: 2026
    };
    let yearsData = {
        '2026': { year: 2026, status: 'active', sekjend: '-', sekretaris1: '-' }
    };
    let selectedDetailYear = 2026;

    // Global helper bindings
    window.navigateToSection = (targetId) => {
        const effectiveTarget = (targetId === 'ambil-nomor' && currentRole === 'admin') ? 'rekap-surat' : targetId;
        const sections = document.querySelectorAll('.section');
        const navBtns = document.querySelectorAll('.nav-btn');

        sections.forEach((s) => s.classList.add('hidden'));
        const targetEl = document.getElementById(effectiveTarget);
        if (targetEl) targetEl.classList.remove('hidden');

        navBtns.forEach((b) => {
            const btnTarget = b.getAttribute('data-target');
            const isActive = (effectiveTarget === 'homescreen' && btnTarget === 'homescreen')
                || (effectiveTarget !== 'homescreen' && btnTarget === 'mekasur-home');
            b.classList.toggle('active', isActive);
        });

        document.body.classList.toggle('on-portal-home', effectiveTarget === 'homescreen');

        if (effectiveTarget === 'rekap-surat') {
            filterTable();
            renderPendingTable();
            updatePendingBadge();
        }
        if (effectiveTarget === 'ambil-nomor') {
            updateViewerNotice();
        }
        if (effectiveTarget === 'template-surat') {
            showKopWarningModal();
        }
        if (effectiveTarget === 'rekap-tahunan') {
            renderYearsList();
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.showAdminLogin = () => {
        const modal = document.getElementById('admin-login-modal');
        const errBox = document.getElementById('admin-access-error');
        const statusEl = document.getElementById('admin-login-status');
        if (errBox) errBox.classList.add('hidden');
        if (statusEl) statusEl.textContent = '';
        if (modal) modal.classList.remove('hidden');
    };

    window.setRole = (role, shouldNavigate = true) => {
        currentRole = role;
        const isPortalHome = document.body.classList.contains('on-portal-home');
        document.body.className = `role-${role}${isPortalHome ? ' on-portal-home' : ''}`;
        const emailBadge = document.getElementById('admin-email-badge');
        if (emailBadge) {
            emailBadge.textContent = role === 'admin' && currentAdminEmail ? currentAdminEmail : '';
        }

        updateViewerNotice();
        filterTable();
        renderPendingTable();
        updatePendingBadge();

        const ambilSection = document.getElementById('ambil-nomor');
        if (shouldNavigate) {
            const target = role === 'admin' ? 'rekap-surat' : 'ambil-nomor';
            window.navigateToSection(target);
        } else if (role === 'admin' && ambilSection && !ambilSection.classList.contains('hidden')) {
            window.navigateToSection('homescreen');
        }
    };

    // === Viewer Notice & Button Text ===
    const updateViewerNotice = () => {
        const notice = document.getElementById('viewer-notice');
        const btnGenerate = document.getElementById('btn-generate');
        if (!notice) return;
        if (currentRole === 'viewer') {
            notice.classList.remove('hidden');
            if (btnGenerate) btnGenerate.textContent = '📨 Kirim Permintaan Nomor Surat';
        } else {
            notice.classList.add('hidden');
            if (btnGenerate) btnGenerate.textContent = 'Generate Nomor Surat';
        }
    };

    // === Navigation Logic ===
    const navBtns = document.querySelectorAll('.nav-btn');
    navBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target');
            window.navigateToSection(targetId);
        });
    });

    // === Modal: Peringatan Format KOP Surat ===
    const showKopWarningModal = () => {
        const modal = document.getElementById('kop-warning-modal');
        const textEl = document.getElementById('kop-warning-text');
        const inputEl = document.getElementById('kop-warning-input');
        const currentText = generalSettings.kop_reminder_text || DEFAULT_KOP_WARNING;
        if (textEl) textEl.textContent = currentText;
        if (inputEl) inputEl.value = currentText;
        if (modal) modal.classList.remove('hidden');
    };

    const closeKopModal = () => {
        const modal = document.getElementById('kop-warning-modal');
        if (modal) modal.classList.add('hidden');
    };
    document.getElementById('btn-close-kop-warning')?.addEventListener('click', closeKopModal);
    document.getElementById('btn-close-kop-warning-x')?.addEventListener('click', closeKopModal);
    document.getElementById('btn-open-kop-warning')?.addEventListener('click', showKopWarningModal);
    document.getElementById('btn-save-kop-warning')?.addEventListener('click', async () => {
        if (!db || currentRole !== 'admin') return;
        const inputEl = document.getElementById('kop-warning-input');
        const btn = document.getElementById('btn-save-kop-warning');
        const newText = inputEl?.value.trim();
        if (!newText) return;
        try {
            await setDoc(doc(db, 'settings', 'general'), { kop_reminder_text: newText }, { merge: true });
            const textEl = document.getElementById('kop-warning-text');
            if (textEl) textEl.textContent = newText;
            if (btn) {
                btn.textContent = '✅ Perubahan Tersimpan!';
                setTimeout(() => { btn.textContent = '💾 Simpan Perubahan Teks'; }, 2000);
            }
        } catch (err) {
            alert('Gagal menyimpan teks KOP: ' + err.message);
        }
    });

    // === Tab Switcher: Rekap Surat ===
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    tabBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            const targetTab = btn.getAttribute('data-tab');
            tabBtns.forEach((b) => b.classList.remove('active'));
            tabContents.forEach((tc) => tc.classList.add('hidden'));
            btn.classList.add('active');
            document.getElementById(targetTab)?.classList.remove('hidden');
            if (targetTab === 'tab-pending') renderPendingTable();
            if (targetTab === 'tab-semua') filterTable();
            if (targetTab === 'tab-masuk') renderMasukTable();
        });
    });

    // === Next Number Computation ===
    const getActiveYear = () => Number(generalSettings.active_year || 2026);

    const computeNextNumber = () => {
        const activeYear = getActiveYear();
        const approved = allLetters.filter((l) => {
            const isApproved = l.status === 'approved' || (!l.status && l.nomor && !String(l.nomor).startsWith('REQ-'));
            const itemYear = Number(l.year || 2026);
            return isApproved && itemYear === activeYear;
        });
        const maxPrefix = approved.reduce((mx, item) => Math.max(mx, extractLeadingNumber(item.nomor)), 0);
        const minSetting = Number(generalSettings.min_next_letter_number || 1);
        return Math.max(approved.length + 1, maxPrefix + 1, minSetting);
    };

    const refreshNextNumberUI = () => {
        const nextNum = computeNextNumber();
        const previewEl = document.getElementById('next-number-preview');
        const minInput = document.getElementById('min-next-number-input');
        if (previewEl) previewEl.textContent = `#${pad3(nextNum)}`;
        if (minInput && document.activeElement !== minInput) {
            minInput.value = Number(generalSettings.min_next_letter_number || 1);
        }
    };

    // === Letters Rendering & Filtering ===
    const tableBody = document.querySelector('#table-rekap tbody');
    const emptyState = document.getElementById('empty-state');
    const searchInput = document.getElementById('search-input');
    const filterJenis = document.getElementById('filter-jenis');
    const pendingTableBody = document.querySelector('#table-pending tbody');
    const emptyStatePending = document.getElementById('empty-state-pending');

    const updatePendingBadge = () => {
        const count =
            pendingData.filter((p) => p.status === 'pending').length +
            incomingPending.filter((p) => p.status === 'pending').length;
        const badge = document.getElementById('pending-badge');
        if (badge) {
            badge.textContent = count;
            count > 0 ? badge.classList.remove('hidden') : badge.classList.add('hidden');
        }
        const badgeNav = document.getElementById('pending-badge-nav');
        if (badgeNav) {
            count > 0 ? badgeNav.classList.remove('hidden') : badgeNav.classList.add('hidden');
        }
    };

    const sortLettersDesc = (list) => {
        return [...list].sort((a, b) => {
            const sa = extractLeadingNumber(a.nomor);
            const sb = extractLeadingNumber(b.nomor);
            if (sb !== sa) return sb - sa;
            return Number(b.createdAt || 0) - Number(a.createdAt || 0);
        });
    };

    const renderTable = (dataToRender = suratData) => {
        if (!tableBody) return;
        tableBody.innerHTML = '';
        if (dataToRender.length === 0) {
            emptyState?.classList.remove('hidden');
            return;
        }
        emptyState?.classList.add('hidden');
        dataToRender.forEach((surat) => {
            const kepanitiaanDisplay = surat.isKepanitiaan ? (surat.namaKegiatan || '✓') : '-';
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${escapeHtml(surat.nomor)}</strong></td>
                <td>${escapeHtml(surat.tanggal)}</td>
                <td>${escapeHtml(surat.jenis)}</td>
                <td>${escapeHtml(kepanitiaanDisplay)}</td>
                <td>${escapeHtml(surat.tujuan)}</td>
                <td>${escapeHtml(surat.perihal)}</td>
                <td><span class="status-badge badge-approved">✅ DISETUJUI</span></td>
                <td class="admin-only">
                    <div style="display: flex; gap: 5px;">
                        <button class="btn btn-blue" style="padding: 5px 10px; font-size: 0.8rem;" data-edit="${escapeHtml(surat.id)}">Edit</button>
                        <button class="btn btn-yellow" style="padding: 5px 10px; font-size: 0.8rem;" data-del="${escapeHtml(surat.id)}">Hapus</button>
                    </div>
                </td>
            `;
            tr.querySelector('[data-edit]')?.addEventListener('click', () => window.editSurat(surat.id));
            tr.querySelector('[data-del]')?.addEventListener('click', () => window.hapusSurat(surat.id));
            tableBody.appendChild(tr);
        });
    };

    const filterTable = () => {
        const searchTerm = (searchInput?.value || '').toLowerCase();
        const filterVal = filterJenis?.value || '';
        const filtered = suratData.filter((surat) => {
            const matchSearch =
                (surat.perihal || '').toLowerCase().includes(searchTerm) ||
                (surat.tujuan || '').toLowerCase().includes(searchTerm) ||
                (surat.nomor || '').toLowerCase().includes(searchTerm);
            const matchFilter = filterVal === '' || surat.jenis === filterVal;
            return matchSearch && matchFilter;
        });
        renderTable(sortLettersDesc(filtered));
    };

    searchInput?.addEventListener('input', filterTable);
    filterJenis?.addEventListener('change', filterTable);

    const renderMasukTable = () => {
        const tbody = document.querySelector('#table-masuk tbody');
        const emptyEl = document.getElementById('empty-state-masuk');
        if (!tbody) return;
        tbody.innerHTML = '';
        if (incomingApproved.length === 0) {
            emptyEl?.classList.remove('hidden');
            return;
        }
        emptyEl?.classList.add('hidden');
        const ordered = [...incomingApproved].sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
        ordered.forEach((item) => {
            const isExternal = item.fileUrl && item.fileUrl.startsWith('http') && !item.fileUrl.includes('firebasestorage');
            const fileHtml = item.fileUrl
                ? `<a href="${escapeHtml(item.fileUrl)}" ${isExternal ? 'target="_blank" rel="noopener"' : `download="${escapeHtml(item.fileName || 'surat-masuk')}"`} class="btn btn-blue" style="padding:4px 10px; font-size:0.78rem; text-decoration:none;">📎 Unduh</a>`
                : '-';
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${escapeHtml(item.nomor)}</strong></td>
                <td>${escapeHtml(item.tanggal || '-')}</td>
                <td>${escapeHtml(item.keperluan)}</td>
                <td>${fileHtml}</td>
                <td><span class="status-badge badge-approved">✅ DISIMPAN</span></td>
                <td class="admin-only">
                    <button class="btn btn-yellow" style="padding:5px 10px; font-size:0.8rem;" data-del-masuk="${escapeHtml(item.id)}">Hapus</button>
                </td>
            `;
            tr.querySelector('[data-del-masuk]')?.addEventListener('click', async () => {
                if (!db || currentRole !== 'admin') return;
                if (!confirm('Hapus data surat masuk ini?')) return;
                await deleteStorageAssetIfAny(item.storagePath);
                await deleteDoc(doc(db, 'incoming_letters', item.id));
            });
            tbody.appendChild(tr);
        });
    };

    const renderPendingTable = () => {
        if (!pendingTableBody) return;
        pendingTableBody.innerHTML = '';
        if (pendingData.length === 0 && incomingPending.length === 0) {
            emptyStatePending?.classList.remove('hidden');
            updatePendingBadge();
            return;
        }
        emptyStatePending?.classList.add('hidden');

        // Render pending Surat Masuk first if any
        incomingPending.forEach((item) => {
            let statusBadge = '<span class="status-badge badge-pending">⏳ MENUNGGU (MASUK)</span>';
            if (item.status === 'rejected') {
                statusBadge = '<span class="status-badge badge-rejected">❌ DITOLAK (MASUK)</span>';
            }
            const actionCell = item.status === 'pending'
                ? `<div style="display:flex; gap:5px; flex-wrap:wrap;">
                        <button class="btn btn-blue" style="padding:5px 10px; font-size:0.8rem;" data-app-masuk="${escapeHtml(item.id)}">✅ Setujui</button>
                        <button class="btn btn-yellow" style="padding:5px 10px; font-size:0.8rem;" data-rej-masuk="${escapeHtml(item.id)}">❌ Tolak</button>
                   </div>`
                : '<span style="font-size:0.8rem; color:#777;">Selesai</span>';
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${escapeHtml(item.tanggal || '-')}</td>
                <td>MASUK</td>
                <td>📥</td>
                <td>${escapeHtml(item.nomor)}</td>
                <td>-</td>
                <td>${escapeHtml(item.keperluan)}</td>
                <td>${statusBadge}</td>
                <td class="admin-only">${actionCell}</td>
            `;
            tr.querySelector('[data-app-masuk]')?.addEventListener('click', async () => {
                if (!db || currentRole !== 'admin') return;
                await updateDoc(doc(db, 'incoming_letters', item.id), { status: 'approved' });
                alert(`✅ Surat masuk ${item.nomor} disetujui & masuk ke rekapan!`);
            });
            tr.querySelector('[data-rej-masuk]')?.addEventListener('click', async () => {
                if (!db || currentRole !== 'admin') return;
                await updateDoc(doc(db, 'incoming_letters', item.id), { status: 'rejected' });
            });
            pendingTableBody.appendChild(tr);
        });

        const ordered = [...pendingData].sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));

        ordered.forEach((surat) => {
            const kepanitiaanDisplay = surat.isKepanitiaan ? (surat.namaKegiatan || '✓') : '-';
            let statusBadge = '';
            let followUpBtn = '';

            if (surat.status === 'pending') {
                statusBadge = '<span class="status-badge badge-pending">⏳ MENUNGGU</span>';
                const adminPhone = (contactsData[0]?.phone || '').replace(/^0/, '62');
                if (adminPhone) {
                    const msg = encodeURIComponent(
                        `Halo Admin MEKASUR,\n\nSaya ingin menindaklanjuti permintaan nomor surat saya:\n\n` +
                        `📅 Tanggal   : ${surat.tanggal}\n` +
                        `📄 Jenis     : ${surat.jenis}\n` +
                        `🎯 Tujuan    : ${surat.tujuan}\n` +
                        `📝 Perihal   : ${surat.perihal}\n\n` +
                        `Mohon kiranya dapat segera disetujui. Terima kasih! 🙏`
                    );
                    followUpBtn = `<a href="https://wa.me/${adminPhone}?text=${msg}" target="_blank"
                        style="display:inline-block; margin-top:5px; background:#25d366; color:white; padding:3px 8px; border-radius:3px; font-size:0.75rem; text-decoration:none; font-weight:bold; border:1px solid #128c7e;">
                        💬 Hubungi Admin
                    </a>`;
                }
            } else if (surat.status === 'approved') {
                statusBadge = `<span class="status-badge badge-approved">✅ DISETUJUI: <strong>${escapeHtml(surat.nomor)}</strong></span>`;
            } else if (surat.status === 'rejected') {
                statusBadge = '<span class="status-badge badge-rejected">❌ DITOLAK</span>';
            }

            let actionCell = '<span style="font-size:0.8rem; color:#777;">Selesai</span>';
            if (surat.status === 'pending') {
                actionCell = `
                    <div style="display:flex; gap:5px; flex-wrap:wrap;">
                        <button class="btn btn-blue" style="padding:5px 10px; font-size:0.8rem;" data-approve="${escapeHtml(surat.id)}">✅ Setujui</button>
                        <button class="btn btn-yellow" style="padding:5px 10px; font-size:0.8rem;" data-reject="${escapeHtml(surat.id)}">❌ Tolak</button>
                    </div>
                `;
            }

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${escapeHtml(surat.tanggal)}</td>
                <td>${escapeHtml(surat.lingkup || '-')}</td>
                <td>${escapeHtml(surat.jenis)}</td>
                <td>${escapeHtml(kepanitiaanDisplay)}</td>
                <td>${escapeHtml(surat.tujuan)}</td>
                <td>${escapeHtml(surat.perihal)}</td>
                <td>
                    ${statusBadge}
                    ${followUpBtn ? `<div>${followUpBtn}</div>` : ''}
                </td>
                <td class="admin-only">${actionCell}</td>
            `;
            tr.querySelector('[data-approve]')?.addEventListener('click', () => window.approveSurat(surat.id));
            tr.querySelector('[data-reject]')?.addEventListener('click', () => window.rejectSurat(surat.id));
            pendingTableBody.appendChild(tr);
        });
        updatePendingBadge();
    };

    const syncDerivedLetterLists = () => {
        suratData = allLetters.filter((l) => l.status === 'approved' || (!l.status && l.nomor && !String(l.nomor).startsWith('REQ-')));
        pendingData = allLetters.filter((l) => l.status === 'pending' || l.status === 'rejected' || (l.nomor && String(l.nomor).startsWith('REQ-')));
        filterTable();
        renderPendingTable();
        updatePendingBadge();
        refreshNextNumberUI();
    };

    // === Approve, Reject, Edit, Delete ===
    const buildOfficialNumber = (seq, tanggal, lingkup, jenis, isKepanitiaan, namaKegiatan) => {
        const romawiMonths = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
        let year = '2026';
        let romawi = '-';
        if (tanggal && tanggal.includes('-')) {
            const parts = tanggal.split('-');
            if (parts.length === 3) {
                year = parts[0];
                const mIdx = parseInt(parts[1], 10) - 1;
                if (mIdx >= 0 && mIdx < 12) romawi = romawiMonths[mIdx];
            }
        }
        let panpelPart = '';
        if (isKepanitiaan && namaKegiatan && namaKegiatan !== '-') {
            panpelPart = `/Panpel${String(namaKegiatan).replace(/\s+/g, '')}`;
        }
        return `${pad3(seq)}/${lingkup}/${jenis}${panpelPart}/HIMAMEKA/KM-UTM/${romawi}/${year}`;
    };

    window.approveSurat = async (id) => {
        if (!db || currentRole !== 'admin') return;
        const letter = allLetters.find((l) => l.id === id);
        if (!letter) return;

        try {
            const existingNomors = new Set(allLetters.map((l) => l.nomor));
            const baseCount = computeNextNumber();

            const finalNomor = await runTransaction(db, async (tx) => {
                const genRef = doc(db, 'settings', 'general');
                const genSnap = await tx.get(genRef);
                const genData = genSnap.exists() ? genSnap.data() : {};
                let seq = Math.max(
                    baseCount,
                    Number(genData.min_next_letter_number || 1)
                );
                let candidate = buildOfficialNumber(
                    seq,
                    letter.tanggal,
                    letter.lingkup,
                    letter.jenis,
                    Boolean(letter.isKepanitiaan),
                    letter.namaKegiatan || ''
                );
                while (existingNomors.has(candidate)) {
                    seq += 1;
                    candidate = buildOfficialNumber(
                        seq,
                        letter.tanggal,
                        letter.lingkup,
                        letter.jenis,
                        Boolean(letter.isKepanitiaan),
                        letter.namaKegiatan || ''
                    );
                }
                tx.set(genRef, { last_assigned_number: seq }, { merge: true });
                tx.update(doc(db, 'letters', id), {
                    nomor: candidate,
                    seqNumber: seq,
                    year: Number(letter.year || getActiveYear()),
                    status: 'approved'
                });
                return candidate;
            });

            alert(`✅ Permintaan nomor surat berhasil disetujui!\n\nNomor: ${finalNomor}`);
        } catch (err) {
            console.error('Gagal approve surat:', err);
            alert('Gagal menyetujui surat: ' + err.message);
        }
    };

    window.rejectSurat = async (id) => {
        if (!db || currentRole !== 'admin') return;
        if (!confirm('Apakah Anda yakin ingin MENOLAK permintaan nomor surat ini?')) return;
        try {
            await updateDoc(doc(db, 'letters', id), { status: 'rejected' });
            alert('Permintaan nomor surat telah ditolak.');
        } catch (err) {
            alert('Gagal menolak surat: ' + err.message);
        }
    };

    window.hapusSurat = async (id) => {
        if (!db || currentRole !== 'admin') return;
        if (!confirm('Apakah Anda yakin ingin menghapus data surat ini?')) return;
        try {
            await deleteDoc(doc(db, 'letters', id));
        } catch (err) {
            alert('Gagal menghapus surat: ' + err.message);
        }
    };

    const editModal = document.getElementById('edit-modal');
    window.editSurat = (id) => {
        const surat = suratData.find((s) => s.id === id);
        if (!surat) return;
        document.getElementById('edit-index').value = surat.id;
        document.getElementById('edit-nomor').value = surat.nomor;
        document.getElementById('edit-tanggal').value = surat.tanggal && surat.tanggal !== '-' ? surat.tanggal : '';
        document.getElementById('edit-tujuan').value = surat.tujuan || '';
        document.getElementById('edit-perihal').value = surat.perihal || '';
        editModal?.classList.remove('hidden');
    };

    document.getElementById('btn-cancel-edit')?.addEventListener('click', () => editModal?.classList.add('hidden'));
    document.getElementById('form-edit-surat')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!db || currentRole !== 'admin') return;
        const id = document.getElementById('edit-index').value;
        const tanggal = document.getElementById('edit-tanggal').value || '-';
        const tujuan = document.getElementById('edit-tujuan').value.trim();
        const perihal = document.getElementById('edit-perihal').value.trim();
        try {
            await updateDoc(doc(db, 'letters', id), { tanggal, tujuan, perihal });
            editModal?.classList.add('hidden');
        } catch (err) {
            alert('Gagal mengupdate data: ' + err.message);
        }
    });

    // === Viewer Form: Ambil Nomor Surat ===
    const formSurat = document.getElementById('form-surat');
    const isKepanitiaanCb = document.getElementById('is-kepanitiaan');
    const kegiatanGroup = document.getElementById('kegiatan-group');
    const namaKegiatanInput = document.getElementById('nama-kegiatan');

    isKepanitiaanCb?.addEventListener('change', (e) => {
        if (e.target.checked) {
            kegiatanGroup?.classList.remove('hidden');
            namaKegiatanInput?.setAttribute('required', 'true');
        } else {
            kegiatanGroup?.classList.add('hidden');
            namaKegiatanInput?.removeAttribute('required');
            if (namaKegiatanInput) namaKegiatanInput.value = '';
        }
    });

    formSurat?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!db) {
            alert('Firebase belum dikonfigurasi! Isi firebaseConfig di public/static/js/firebase-config.js terlebih dahulu.');
            return;
        }
        const tanggal = document.getElementById('tanggal').value;
        const lingkup = document.getElementById('lingkup').value;
        const jenis = document.getElementById('jenis').value;
        const tujuan = document.getElementById('tujuan').value.trim();
        const perihal = document.getElementById('perihal').value.trim();
        const isKepanitiaan = Boolean(isKepanitiaanCb?.checked);
        const namaKegiatan = (namaKegiatanInput?.value || '').trim();
        const reqNomor = `REQ-${Date.now()}`;

        try {
            await addDoc(collection(db, 'letters'), {
                nomor: reqNomor,
                seqNumber: 0,
                year: getActiveYear(),
                tanggal,
                lingkup,
                jenis,
                isKepanitiaan,
                namaKegiatan,
                tujuan,
                perihal,
                status: 'pending',
                createdAt: Date.now()
            });

            formSurat.reset();
            kegiatanGroup?.classList.add('hidden');
            namaKegiatanInput?.removeAttribute('required');

            const toastDetail = document.getElementById('toast-detail');
            if (toastDetail) {
                toastDetail.innerHTML = `
                    <div><strong>Jenis:</strong> ${escapeHtml(jenis)}</div>
                    <div><strong>Tujuan:</strong> ${escapeHtml(tujuan)}</div>
                    <div><strong>Perihal:</strong> ${escapeHtml(perihal)}</div>
                    <div><strong>Tanggal:</strong> ${escapeHtml(tanggal)}</div>
                `;
            }
            document.getElementById('submit-toast')?.classList.remove('hidden');
        } catch (err) {
            console.error('Gagal mengirim permintaan:', err);
            alert('Gagal mengirim permintaan nomor surat: ' + err.message);
        }
    });

    window.closeToast = (e) => {
        if (!e || e.target.id === 'submit-toast' || e.target.id === 'btn-close-toast') {
            document.getElementById('submit-toast')?.classList.add('hidden');
        }
    };
    document.getElementById('btn-close-toast')?.addEventListener('click', () => {
        document.getElementById('submit-toast')?.classList.add('hidden');
    });

    // === Admin Manual Letter (Di Luar Sistem) ===
    const manualModal = document.getElementById('manual-letter-modal');
    const formManual = document.getElementById('form-manual-letter');
    const manualKepCb = document.getElementById('manual-is-kepanitiaan');
    const manualKegGroup = document.getElementById('manual-kegiatan-group');
    const manualKegInput = document.getElementById('manual-nama-kegiatan');

    window.openManualLetterModal = () => {
        if (currentRole !== 'admin') {
            window.showAdminLogin();
            return;
        }
        formManual?.reset();
        manualKegGroup?.classList.add('hidden');
        manualKegInput?.removeAttribute('required');
        manualModal?.classList.remove('hidden');
    };

    document.getElementById('btn-open-manual-letter')?.addEventListener('click', window.openManualLetterModal);
    document.getElementById('btn-cancel-manual-letter')?.addEventListener('click', () => manualModal?.classList.add('hidden'));
    document.getElementById('btn-cancel-manual-x')?.addEventListener('click', () => manualModal?.classList.add('hidden'));

    manualKepCb?.addEventListener('change', (e) => {
        if (e.target.checked) {
            manualKegGroup?.classList.remove('hidden');
            manualKegInput?.setAttribute('required', 'true');
        } else {
            manualKegGroup?.classList.add('hidden');
            manualKegInput?.removeAttribute('required');
            if (manualKegInput) manualKegInput.value = '';
        }
    });

    formManual?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!db || currentRole !== 'admin') return;
        const nomor = document.getElementById('manual-nomor').value.trim();
        const tanggal = document.getElementById('manual-tanggal').value;
        const lingkup = document.getElementById('manual-lingkup').value;
        const jenis = document.getElementById('manual-jenis').value;
        const isKepanitiaan = Boolean(manualKepCb?.checked);
        const namaKegiatan = (manualKegInput?.value || '').trim();
        const tujuan = document.getElementById('manual-tujuan').value.trim();
        const perihal = document.getElementById('manual-perihal').value.trim();

        if (allLetters.some((l) => l.nomor === nomor)) {
            alert('Nomor surat tersebut sudah terdaftar di Rekap Surat!');
            return;
        }

        const btn = document.getElementById('btn-save-manual-letter');
        if (btn) {
            btn.disabled = true;
            btn.textContent = '⏳ Menyimpan...';
        }
        try {
            await addDoc(collection(db, 'letters'), {
                nomor,
                seqNumber: extractLeadingNumber(nomor),
                year: getActiveYear(),
                tanggal,
                lingkup,
                jenis,
                isKepanitiaan,
                namaKegiatan,
                tujuan,
                perihal,
                status: 'approved',
                createdAt: Date.now()
            });
            manualModal?.classList.add('hidden');
            formManual.reset();
            window.navigateToSection('rekap-surat');
            document.querySelector('.tab-btn[data-tab="tab-semua"]')?.click();
            alert(`✅ Surat di luar sistem berhasil dicatat!\n\nNomor: ${nomor}`);
        } catch (err) {
            alert('Gagal menyimpan surat: ' + err.message);
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.textContent = '💾 Simpan ke Rekap Surat';
            }
        }
    });

    // === Next Number Setting ===
    document.getElementById('form-next-number')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!db || currentRole !== 'admin') return;
        const val = Number(document.getElementById('min-next-number-input')?.value || 1);
        if (val < 1) {
            alert('Nomor urut awal minimal 1!');
            return;
        }
        try {
            await setDoc(doc(db, 'settings', 'general'), { min_next_letter_number: val }, { merge: true });
            alert(`✅ Nomor urut minimal diset ke #${pad3(val)}`);
        } catch (err) {
            alert('Gagal menyimpan pengaturan: ' + err.message);
        }
    });

    // === Excel Export / Template / Import (SheetJS) ===
    const exportExcelWorkbook = (includeSlots) => {
        if (typeof XLSX === 'undefined') {
            alert('Library Excel belum selesai dimuat. Coba beberapa detik lagi.');
            return;
        }
        const headers = ['No_Urut', 'Nomor_Surat', 'Tanggal', 'Lingkup', 'Jenis', 'Kepanitiaan', 'Nama_Kegiatan', 'Tujuan', 'Perihal', 'Status'];
        const aoa = [headers];

        if (includeSlots) {
            const bySeq = new Map();
            const extra = [];
            allLetters.forEach((ltr) => {
                const seq = extractLeadingNumber(ltr.nomor);
                if (seq >= 1 && seq <= 225 && !bySeq.has(seq)) bySeq.set(seq, ltr);
                else extra.push(ltr);
            });
            for (let seq = 1; seq <= 225; seq++) {
                const ltr = bySeq.get(seq);
                aoa.push(
                    ltr
                        ? [pad3(seq), ltr.nomor || '', ltr.tanggal || '', ltr.lingkup || '', ltr.jenis || '', ltr.isKepanitiaan ? 'Ya' : 'Tidak', ltr.namaKegiatan || '', ltr.tujuan || '', ltr.perihal || '', ltr.status || 'approved']
                        : [pad3(seq), '', '', '', '', 'Tidak', '', '', '', 'approved']
                );
            }
            extra.forEach((ltr) => {
                const seq = extractLeadingNumber(ltr.nomor);
                aoa.push([seq ? pad3(seq) : '-', ltr.nomor || '', ltr.tanggal || '', ltr.lingkup || '', ltr.jenis || '', ltr.isKepanitiaan ? 'Ya' : 'Tidak', ltr.namaKegiatan || '', ltr.tujuan || '', ltr.perihal || '', ltr.status || 'approved']);
            });
        } else {
            const ordered = [...allLetters].sort((a, b) => extractLeadingNumber(a.nomor) - extractLeadingNumber(b.nomor));
            ordered.forEach((ltr, idx) => {
                const seq = extractLeadingNumber(ltr.nomor);
                aoa.push([seq ? pad3(seq) : pad3(idx + 1), ltr.nomor || '', ltr.tanggal || '', ltr.lingkup || '', ltr.jenis || '', ltr.isKepanitiaan ? 'Ya' : 'Tidak', ltr.namaKegiatan || '', ltr.tujuan || '', ltr.perihal || '', ltr.status || 'approved']);
            });
        }

        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        ws['!cols'] = [{ wch: 10 }, { wch: 42 }, { wch: 13 }, { wch: 10 }, { wch: 10 }, { wch: 13 }, { wch: 26 }, { wch: 28 }, { wch: 36 }, { wch: 12 }];
        XLSX.utils.book_append_sheet(wb, ws, 'Rekap_Surat');

        const guideRows = [
            ['PANDUAN PENGISIAN REKAP SURAT MEKASUR'],
            ['Format Nomor Baku', 'XXX/[Lingkup]/[Jenis]/[PanpelNamaKegiatan]/HIMAMEKA/KM-UTM/[BulanRomawi]/[Tahun]'],
            ['Kode Lingkup', 'A=Internal | B=Eksternal FT | C=Pimpinan FT | D=Eksternal Univ/Umum'],
            ['Kode Jenis', 'SK, SU, SPm, SPb, SPj, SPn, SM, ST, SKet, SR, SB'],
            ['Catatan Import', 'Baris yang Nomor_Surat / Tanggal / Tujuan / Perihal-nya kosong otomatis dilewati.']
        ];
        const wsGuide = XLSX.utils.aoa_to_sheet(guideRows);
        wsGuide['!cols'] = [{ wch: 24 }, { wch: 76 }];
        XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan_Kode');

        const fileName = includeSlots ? 'rekap_surat_mekasur_001_225.xlsx' : 'rekap_surat_mekasur_export.xlsx';
        XLSX.writeFile(wb, fileName);
    };

    document.getElementById('btn-export-template-excel')?.addEventListener('click', () => exportExcelWorkbook(true));
    document.getElementById('btn-export-excel')?.addEventListener('click', () => exportExcelWorkbook(false));

    const normalizeExcelDate = (val) => {
        if (!val) return '';
        if (val instanceof Date && !isNaN(val.getTime())) {
            const y = val.getFullYear();
            const m = String(val.getMonth() + 1).padStart(2, '0');
            const d = String(val.getDate()).padStart(2, '0');
            return `${y}-${m}-${d}`;
        }
        return String(val).trim();
    };

    const upsertLettersBatch = async (rows) => {
        const byNomor = new Map(allLetters.map((l) => [l.nomor, l.id]));
        let inserted = 0;
        let updated = 0;
        const CHUNK = 400;
        for (let i = 0; i < rows.length; i += CHUNK) {
            const slice = rows.slice(i, i + CHUNK);
            const batch = writeBatch(db);
            slice.forEach((row) => {
                const payload = {
                    nomor: row.nomor,
                    seqNumber: extractLeadingNumber(row.nomor),
                    tanggal: row.tanggal,
                    lingkup: row.lingkup,
                    jenis: row.jenis,
                    isKepanitiaan: Boolean(row.isKepanitiaan),
                    namaKegiatan: row.namaKegiatan || '',
                    tujuan: row.tujuan,
                    perihal: row.perihal,
                    status: row.status || 'approved',
                    createdAt: Date.now()
                };
                const existingId = byNomor.get(row.nomor);
                if (existingId) {
                    batch.update(doc(db, 'letters', existingId), payload);
                    updated += 1;
                } else {
                    const ref = doc(collection(db, 'letters'));
                    batch.set(ref, payload);
                    inserted += 1;
                }
            });
            await batch.commit();
        }
        return { inserted, updated };
    };

    const btnImportExcel = document.getElementById('btn-import-excel');
    const importExcelInput = document.getElementById('import-excel-file');
    btnImportExcel?.addEventListener('click', () => {
        if (currentRole !== 'admin') return window.showAdminLogin();
        if (importExcelInput) {
            importExcelInput.value = '';
            importExcelInput.click();
        }
    });

    importExcelInput?.addEventListener('change', async () => {
        if (!db || currentRole !== 'admin') return;
        const file = importExcelInput.files?.[0];
        if (!file) return;
        if (typeof XLSX === 'undefined') {
            alert('Library Excel belum siap.');
            return;
        }
        btnImportExcel.disabled = true;
        btnImportExcel.textContent = '⏳ Mengimport...';
        try {
            const buf = await file.arrayBuffer();
            const wb = XLSX.read(buf, { type: 'array', cellDates: true });
            const ws = wb.Sheets['Rekap_Surat'] || wb.Sheets[wb.SheetNames[0]];
            const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
            if (!aoa.length) throw new Error('File Excel kosong.');

            const headers = aoa[0].map((h) => String(h || '').trim().toLowerCase());
            const findCol = (aliases) => headers.findIndex((h) => aliases.includes(h));
            const idxNomor = findCol(['nomor_surat', 'nomor surat', 'no. surat', 'no surat', 'nomor']);
            const idxTanggal = findCol(['tanggal', 'tanggal surat', 'tgl']);
            const idxLingkup = findCol(['lingkup', 'lingkup surat']);
            const idxJenis = findCol(['jenis', 'jenis surat']);
            const idxKep = findCol(['kepanitiaan', 'is_kepanitiaan', 'iskepanitiaan']);
            const idxKeg = findCol(['nama_kegiatan', 'nama kegiatan', 'namakegiatan', 'kegiatan']);
            const idxTujuan = findCol(['tujuan', 'tujuan surat']);
            const idxPerihal = findCol(['perihal']);
            const idxStatus = findCol(['status']);

            if (idxNomor < 0 || idxTujuan < 0 || idxPerihal < 0) {
                throw new Error('Header Excel harus memiliki kolom Nomor_Surat, Tanggal, Tujuan, dan Perihal.');
            }

            const parsed = [];
            let skipped = 0;
            for (let r = 1; r < aoa.length; r++) {
                const row = aoa[r];
                const nomor = String(row[idxNomor] || '').trim();
                const tanggal = idxTanggal >= 0 ? normalizeExcelDate(row[idxTanggal]) : '-';
                const tujuan = String(row[idxTujuan] || '').trim();
                const perihal = String(row[idxPerihal] || '').trim();
                if (!nomor || !tanggal || !tujuan || !perihal) {
                    skipped += 1;
                    continue;
                }
                const lingkup = idxLingkup >= 0 ? (String(row[idxLingkup] || '').trim() || 'A') : 'A';
                const jenis = idxJenis >= 0 ? (String(row[idxJenis] || '').trim() || 'SK') : 'SK';
                const kepRaw = idxKep >= 0 ? String(row[idxKep] || '').trim().toLowerCase() : '';
                const isKepanitiaan = ['ya', 'yes', '1', 'true', '✓'].includes(kepRaw);
                const namaKegiatan = idxKeg >= 0 ? String(row[idxKeg] || '').trim() : '';
                let status = idxStatus >= 0 ? String(row[idxStatus] || '').trim().toLowerCase() : 'approved';
                if (!['approved', 'pending', 'rejected'].includes(status)) status = 'approved';

                parsed.push({ nomor, tanggal, lingkup, jenis, isKepanitiaan, namaKegiatan, tujuan, perihal, status });
            }

            const { inserted, updated } = await upsertLettersBatch(parsed);
            alert(`✅ Import Excel selesai!\n\n• Ditambahkan: ${inserted} surat\n• Diperbarui: ${updated} surat\n• Baris kosong dilewati: ${skipped}`);
        } catch (err) {
            alert('Gagal import Excel: ' + err.message);
        } finally {
            btnImportExcel.disabled = false;
            btnImportExcel.textContent = '⬆️ Import Excel';
            importExcelInput.value = '';
        }
    });

    // === Seed 180 Initial Letters from JSON ===
    const btnSeedInitial = document.getElementById('btn-seed-initial-letters');
    btnSeedInitial?.addEventListener('click', async () => {
        if (!db || currentRole !== 'admin') return;
        if (!confirm('Muat 180 data rekap surat awal (001–180) ke database Firestore? Data yang sudah ada dengan nomor sama akan diperbarui.')) return;
        btnSeedInitial.disabled = true;
        btnSeedInitial.textContent = '⏳ Memuat...';
        try {
            const res = await fetch('/data/initial-letters-180.json');
            if (!res.ok) throw new Error('File initial-letters-180.json tidak ditemukan.');
            const rows = await res.json();
            const { inserted, updated } = await upsertLettersBatch(rows);
            alert(`✅ Data awal berhasil dimuat ke Firestore!\n\n• Ditambahkan: ${inserted}\n• Diperbarui: ${updated}`);
        } catch (err) {
            alert('Gagal memuat 180 data awal: ' + err.message);
        } finally {
            btnSeedInitial.disabled = false;
            btnSeedInitial.textContent = '📦 Muat 180 Data Awal';
        }
    });

    // === Templates Logic ===
    const templateContainer = document.getElementById('template-container');
    const templateModal = document.getElementById('template-modal');
    const formTambahTemplate = document.getElementById('form-tambah-template');

    const renderTemplates = () => {
        if (!templateContainer) return;
        templateContainer.innerHTML = '';
        templateData.forEach((tpl) => {
            const div = document.createElement('div');
            div.className = 'card neo-card bg-white template-card custom-template';
            div.style.position = 'relative';
            const dlName = tpl.fileName || 'template';
            const icon = tpl.icon || '📁';
            const isExternal = tpl.url && tpl.url.startsWith('http') && !tpl.url.includes('firebasestorage');

            div.innerHTML = `
                <button class="admin-only" style="position: absolute; top: 10px; right: 10px; background: #ff4d4d; color: white; border: 2px solid black; border-radius: 50%; width: 30px; height: 30px; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 0.8rem; box-shadow: 2px 2px 0px black;" title="Hapus Template">✕</button>
                <div class="template-icon bg-yellow">${escapeHtml(icon)}</div>
                <h3>${escapeHtml(tpl.nama)}</h3>
                <p>${escapeHtml(tpl.desc)}</p>
                <a href="${escapeHtml(tpl.url)}" ${isExternal ? 'target="_blank" rel="noopener"' : `download="${escapeHtml(dlName)}"`} class="btn btn-blue w-100" style="text-decoration: none;">${isExternal ? 'Buka / Unduh File' : 'Unduh File'}</a>
            `;
            div.querySelector('.admin-only')?.addEventListener('click', () => window.hapusTemplate(tpl));
            templateContainer.appendChild(div);
        });
    };

    window.hapusTemplate = async (tpl) => {
        if (!db || currentRole !== 'admin') return;
        if (!confirm(`Apakah Anda yakin ingin menghapus template "${tpl.nama}"?`)) return;
        try {
            await deleteStorageAssetIfAny(tpl.storagePath);
            await deleteDoc(doc(db, 'templates', tpl.id));
        } catch (err) {
            alert('Gagal menghapus template: ' + err.message);
        }
    };

    document.getElementById('btn-tambah-template')?.addEventListener('click', () => templateModal?.classList.remove('hidden'));
    document.getElementById('btn-cancel-template')?.addEventListener('click', () => templateModal?.classList.add('hidden'));

    formTambahTemplate?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!db || currentRole !== 'admin') return;
        const nama = document.getElementById('template-nama').value.trim();
        const desc = document.getElementById('template-desc').value.trim();
        const fileInput = document.getElementById('template-file');
        const extUrl = document.getElementById('template-external-url')?.value.trim() || '';
        const btnSave = document.getElementById('btn-save-template');

        if (!fileInput?.files?.length && !extUrl) {
            alert('Pilih file template atau masukkan Link Google Drive / URL!');
            return;
        }
        if (btnSave) {
            btnSave.disabled = true;
            btnSave.textContent = '⏳ Menyimpan...';
        }
        try {
            let url = extUrl;
            let storagePath = '';
            let fileName = nama;
            if (fileInput?.files?.length > 0) {
                const file = fileInput.files[0];
                fileName = file.name;
                const uploaded = await uploadTemplateAsset(file);
                url = uploaded.url;
                storagePath = uploaded.storagePath;
            }
            await addDoc(collection(db, 'templates'), {
                nama,
                desc,
                url,
                storagePath,
                fileName,
                icon: '📁',
                createdAt: Date.now()
            });
            formTambahTemplate.reset();
            templateModal?.classList.add('hidden');
        } catch (err) {
            alert(err.message || 'Gagal menyimpan template!');
        } finally {
            if (btnSave) {
                btnSave.disabled = false;
                btnSave.textContent = 'Simpan Template';
            }
        }
    });

    // === Contacts Logic ===
    const helpContactsContainer = document.getElementById('help-contacts-container');
    const contactSettingsModal = document.getElementById('contact-settings-modal');

    const renderContacts = () => {
        if (!helpContactsContainer) return;
        helpContactsContainer.innerHTML = '';
        contactsData.forEach((contact, index) => {
            const waNumber = String(contact.phone || '').replace(/^0/, '62');
            const link = document.createElement('a');
            link.href = `https://wa.me/${waNumber}`;
            link.target = '_blank';
            link.className = 'footer-contact-row wa-logo-dynamic';

            const img = document.createElement('img');
            img.src = `/static/assets/${index + 1}.png`;
            img.alt = `WA ${contact.name}`;

            const span = document.createElement('span');
            span.textContent = contact.name;

            link.appendChild(img);
            link.appendChild(span);
            helpContactsContainer.appendChild(link);
        });
    };

    document.getElementById('btn-edit-contacts')?.addEventListener('click', () => {
        document.getElementById('contact1-name').value = contactsData[0]?.name || '';
        document.getElementById('contact1-phone').value = contactsData[0]?.phone || '';
        document.getElementById('contact2-name').value = contactsData[1]?.name || '';
        document.getElementById('contact2-phone').value = contactsData[1]?.phone || '';
        contactSettingsModal?.classList.remove('hidden');
    });
    document.getElementById('btn-cancel-contact')?.addEventListener('click', () => contactSettingsModal?.classList.add('hidden'));
    document.getElementById('form-contact-settings')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!db || currentRole !== 'admin') return;
        const newContacts = [
            { name: document.getElementById('contact1-name').value.trim(), phone: document.getElementById('contact1-phone').value.trim() },
            { name: document.getElementById('contact2-name').value.trim(), phone: document.getElementById('contact2-phone').value.trim() }
        ];
        try {
            await setDoc(doc(db, 'settings', 'contacts'), { items: newContacts });
            contactSettingsModal?.classList.add('hidden');
        } catch (err) {
            alert('Gagal menyimpan kontak: ' + err.message);
        }
    });

    document.getElementById('btn-scroll-top')?.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    document.querySelectorAll('.footer-link-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            btn.classList.toggle('is-active-yellow');
        });
    });

    // === Hero Carousel & Admin Hero Manager ===
    const heroCarousel = document.getElementById('hero-carousel');
    const heroTrack = document.getElementById('hero-track');
    const heroIndicators = document.getElementById('hero-indicators');
    const heroSlideCopy = document.getElementById('hero-slide-copy');
    const heroEyebrowText = document.getElementById('hero-eyebrow-text');
    const heroTitleText = document.getElementById('hero-title-text');
    const heroSubtitleText = document.getElementById('hero-subtitle-text');
    const heroManagerModal = document.getElementById('hero-manager-modal');
    const heroAdminList = document.getElementById('hero-admin-list');
    const formHeroSlide = document.getElementById('form-hero-slide');
    const heroFormTitle = document.getElementById('hero-form-title');
    const heroEditIdInput = document.getElementById('hero-edit-id');
    const heroEyebrowInput = document.getElementById('hero-eyebrow-input');
    const heroTitleInput = document.getElementById('hero-title-input');
    const heroHighlightInput = document.getElementById('hero-highlight-input');
    const heroSubtitleInput = document.getElementById('hero-subtitle-input');
    const heroImageInput = document.getElementById('hero-image-input');
    const heroPreviewWrap = document.getElementById('hero-preview-wrap');
    const heroPreviewImg = document.getElementById('hero-preview-img');
    const btnCancelHeroEdit = document.getElementById('btn-cancel-hero-edit');
    const btnSaveHeroSlide = document.getElementById('btn-save-hero-slide');

    let currentHeroIndex = 0;
    let heroAutoTimer = null;
    let heroPaused = false;

    const updateHeroCopy = (slide, animate = true) => {
        if (!slide) return;
        const applyText = () => {
            if (heroEyebrowText) heroEyebrowText.textContent = slide.eyebrow || 'HIMPUNAN MAHASISWA MEKATRONIKA UTM';
            if (heroTitleText) {
                const titlePart = escapeHtml(slide.title || 'Sistem Administrasi');
                const highlightPart = slide.highlight ? ` <span class="hero-highlight">${escapeHtml(slide.highlight)}</span>` : '';
                heroTitleText.innerHTML = `${titlePart}${highlightPart}`;
            }
            if (heroSubtitleText) heroSubtitleText.textContent = slide.subtitle || '';
        };
        if (animate && heroSlideCopy) {
            heroSlideCopy.classList.add('is-transitioning');
            setTimeout(() => {
                applyText();
                heroSlideCopy.classList.remove('is-transitioning');
            }, 160);
        } else {
            applyText();
        }
    };

    const goToHeroSlide = (index, animateCopy = true) => {
        const list = heroSlides.length ? heroSlides : DEFAULT_HERO_SLIDES;
        currentHeroIndex = (index + list.length) % list.length;
        if (heroTrack) heroTrack.style.transform = `translateX(-${currentHeroIndex * 100}%)`;
        heroIndicators?.querySelectorAll('.hero-indicator').forEach((dot, idx) => {
            dot.classList.toggle('active', idx === currentHeroIndex);
            dot.setAttribute('aria-selected', idx === currentHeroIndex ? 'true' : 'false');
        });
        updateHeroCopy(list[currentHeroIndex], animateCopy);
    };

    const startHeroAutoSlide = () => {
        if (heroAutoTimer) clearInterval(heroAutoTimer);
        heroAutoTimer = setInterval(() => {
            const list = heroSlides.length ? heroSlides : DEFAULT_HERO_SLIDES;
            if (!heroPaused && list.length > 1) {
                const homeSection = document.getElementById('homescreen');
                const modalOpen = heroManagerModal && !heroManagerModal.classList.contains('hidden');
                if (homeSection && !homeSection.classList.contains('hidden') && !modalOpen) {
                    goToHeroSlide(currentHeroIndex + 1);
                }
            }
        }, 6500);
    };

    const renderHeroCarousel = () => {
        if (!heroTrack || !heroIndicators) return;
        const list = heroSlides.length ? heroSlides : DEFAULT_HERO_SLIDES;
        heroTrack.innerHTML = '';
        heroIndicators.innerHTML = '';
        if (currentHeroIndex >= list.length) currentHeroIndex = 0;

        list.forEach((slide, idx) => {
            const slideEl = document.createElement('div');
            slideEl.className = 'hero-slide';
            slideEl.innerHTML = `<img src="${escapeHtml(slide.image_url)}" alt="${escapeHtml(slide.title)}" onerror="this.src='/static/assets/hero/slide-1.jpg?v=20261210'">`;
            heroTrack.appendChild(slideEl);

            const barBtn = document.createElement('button');
            barBtn.type = 'button';
            barBtn.className = `hero-indicator${idx === currentHeroIndex ? ' active' : ''}`;
            barBtn.setAttribute('aria-label', `Tampilkan slide ${idx + 1}`);
            barBtn.setAttribute('aria-selected', idx === currentHeroIndex ? 'true' : 'false');
            barBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                goToHeroSlide(idx);
                startHeroAutoSlide();
            });
            heroIndicators.appendChild(barBtn);
        });

        goToHeroSlide(currentHeroIndex, false);
        startHeroAutoSlide();
    };

    const resetHeroForm = () => {
        formHeroSlide?.reset();
        if (heroEditIdInput) heroEditIdInput.value = '';
        if (heroFormTitle) heroFormTitle.textContent = '➕ Tambah Slide Baru';
        btnCancelHeroEdit?.classList.add('hidden');
        heroPreviewWrap?.classList.add('hidden');
        if (heroPreviewImg) heroPreviewImg.src = '';
    };

    const populateHeroEditForm = (slide) => {
        if (!slide) return;
        if (heroEditIdInput) heroEditIdInput.value = slide.id;
        if (heroEyebrowInput) heroEyebrowInput.value = slide.eyebrow || '';
        if (heroTitleInput) heroTitleInput.value = slide.title || '';
        if (heroHighlightInput) heroHighlightInput.value = slide.highlight || '';
        if (heroSubtitleInput) heroSubtitleInput.value = slide.subtitle || '';
        if (heroImageInput) heroImageInput.value = '';
        if (heroFormTitle) heroFormTitle.textContent = `✏️ Edit Slide: ${slide.title}`;
        btnCancelHeroEdit?.classList.remove('hidden');
        if (heroPreviewImg && heroPreviewWrap && slide.image_url) {
            heroPreviewImg.src = slide.image_url;
            heroPreviewWrap.classList.remove('hidden');
        }
    };

    const renderHeroAdminList = () => {
        if (!heroAdminList) return;
        heroAdminList.innerHTML = '';
        heroSlides.forEach((slide, idx) => {
            const item = document.createElement('div');
            item.className = 'hero-admin-item';
            item.innerHTML = `
                <img class="hero-admin-thumb" src="${escapeHtml(slide.image_url)}" alt="${escapeHtml(slide.title)}" onerror="this.src='/static/assets/hero/slide-1.jpg?v=20261210'">
                <div class="hero-admin-meta">
                    <span style="font-size:0.74rem; font-weight:700; color:#00539C; text-transform:uppercase;">Slide #${idx + 1} • ${escapeHtml(slide.eyebrow || '-')}</span>
                    <h5>${escapeHtml(slide.title)} <span style="background:#FFD662; padding:0 4px;">${escapeHtml(slide.highlight || '')}</span></h5>
                    <p>${escapeHtml(slide.subtitle || '')}</p>
                </div>
                <div class="hero-admin-actions">
                    <button type="button" class="btn btn-cream" data-action="up" ${idx === 0 ? 'disabled' : ''} title="Geser ke atas">⬆️</button>
                    <button type="button" class="btn btn-cream" data-action="down" ${idx === heroSlides.length - 1 ? 'disabled' : ''} title="Geser ke bawah">⬇️</button>
                    <button type="button" class="btn btn-blue" data-action="edit">✏️ Edit</button>
                    <button type="button" class="btn btn-yellow" data-action="delete">🗑️</button>
                </div>
            `;
            item.querySelector('[data-action="up"]')?.addEventListener('click', () => moveHeroSlide(idx, -1));
            item.querySelector('[data-action="down"]')?.addEventListener('click', () => moveHeroSlide(idx, 1));
            item.querySelector('[data-action="edit"]')?.addEventListener('click', () => populateHeroEditForm(slide));
            item.querySelector('[data-action="delete"]')?.addEventListener('click', () => deleteHeroSlide(slide));
            heroAdminList.appendChild(item);
        });
    };

    const moveHeroSlide = async (idx, delta) => {
        if (!db || currentRole !== 'admin') return;
        const targetIdx = idx + delta;
        if (targetIdx < 0 || targetIdx >= heroSlides.length) return;
        const reordered = [...heroSlides];
        const [moved] = reordered.splice(idx, 1);
        reordered.splice(targetIdx, 0, moved);

        const batch = writeBatch(db);
        reordered.forEach((s, i) => {
            batch.update(doc(db, 'hero_slides', s.id), { sort_order: i + 1 });
        });
        await batch.commit();
        currentHeroIndex = targetIdx;
    };

    const deleteHeroSlide = async (slide) => {
        if (!db || currentRole !== 'admin') return;
        if (heroSlides.length <= 1) {
            alert('Minimal harus ada 1 slide hero yang tampil!');
            return;
        }
        if (!confirm('Apakah Anda yakin ingin menghapus slide hero ini?')) return;
        try {
            await deleteStorageAssetIfAny(slide.storagePath);
            await deleteDoc(doc(db, 'hero_slides', slide.id));
            if (heroEditIdInput && heroEditIdInput.value === slide.id) resetHeroForm();
        } catch (err) {
            alert('Gagal menghapus slide: ' + err.message);
        }
    };

    window.openHeroManagerModal = () => {
        if (currentRole !== 'admin') return window.showAdminLogin();
        resetHeroForm();
        renderHeroAdminList();
        heroManagerModal?.classList.remove('hidden');
    };

    document.getElementById('btn-manage-hero')?.addEventListener('click', (e) => {
        e.stopPropagation();
        window.openHeroManagerModal();
    });
    document.getElementById('btn-close-hero-modal')?.addEventListener('click', () => heroManagerModal?.classList.add('hidden'));
    document.getElementById('btn-new-hero-slide')?.addEventListener('click', () => {
        resetHeroForm();
        heroTitleInput?.focus();
    });
    btnCancelHeroEdit?.addEventListener('click', resetHeroForm);

    heroImageInput?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (file && heroPreviewImg && heroPreviewWrap) {
            heroPreviewImg.src = URL.createObjectURL(file);
            heroPreviewWrap.classList.remove('hidden');
        }
    });

    formHeroSlide?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!db || currentRole !== 'admin') return;
        const editId = heroEditIdInput?.value || '';
        const eyebrow = (heroEyebrowInput?.value || '').trim();
        const title = (heroTitleInput?.value || '').trim();
        const highlight = (heroHighlightInput?.value || '').trim();
        const subtitle = (heroSubtitleInput?.value || '').trim();
        const file = heroImageInput?.files?.[0];

        if (!title) {
            alert('Judul utama slide wajib diisi!');
            return;
        }
        if (btnSaveHeroSlide) {
            btnSaveHeroSlide.disabled = true;
            btnSaveHeroSlide.textContent = '⏳ Menyimpan...';
        }
        try {
            if (editId) {
                const existing = heroSlides.find((s) => s.id === editId);
                let image_url = existing?.image_url || '/static/assets/hero/slide-1.jpg?v=20261210';
                let storagePath = existing?.storagePath || '';
                if (file) {
                    const uploaded = await uploadHeroAsset(file);
                    await deleteStorageAssetIfAny(storagePath);
                    image_url = uploaded.url;
                    storagePath = uploaded.storagePath;
                }
                await updateDoc(doc(db, 'hero_slides', editId), {
                    eyebrow, title, highlight, subtitle, image_url, storagePath
                });
            } else {
                let image_url = '/static/assets/hero/slide-1.jpg?v=20261210';
                let storagePath = '';
                if (file) {
                    const uploaded = await uploadHeroAsset(file);
                    image_url = uploaded.url;
                    storagePath = uploaded.storagePath;
                }
                const maxOrder = heroSlides.reduce((mx, s) => Math.max(mx, Number(s.sort_order || 0)), 0);
                await addDoc(collection(db, 'hero_slides'), {
                    eyebrow, title, highlight, subtitle, image_url, storagePath, sort_order: maxOrder + 1
                });
            }
            resetHeroForm();
        } catch (err) {
            alert('Gagal menyimpan slide: ' + err.message);
        } finally {
            if (btnSaveHeroSlide) {
                btnSaveHeroSlide.disabled = false;
                btnSaveHeroSlide.textContent = '💾 Simpan Slide';
            }
        }
    });

    document.getElementById('hero-prev-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        goToHeroSlide(currentHeroIndex - 1);
        startHeroAutoSlide();
    });
    document.getElementById('hero-next-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        goToHeroSlide(currentHeroIndex + 1);
        startHeroAutoSlide();
    });

    if (heroCarousel) {
        heroCarousel.addEventListener('mouseenter', () => { heroPaused = true; });
        heroCarousel.addEventListener('mouseleave', () => { heroPaused = false; });
        heroCarousel.addEventListener('click', (e) => {
            if (e.target.closest('.hero-interactive')) return;
            goToHeroSlide(currentHeroIndex + 1);
            startHeroAutoSlide();
        });
        let touchStartX = 0;
        heroCarousel.addEventListener('touchstart', (e) => {
            touchStartX = e.changedTouches[0].screenX;
        }, { passive: true });
        heroCarousel.addEventListener('touchend', (e) => {
            const diffX = e.changedTouches[0].screenX - touchStartX;
            if (Math.abs(diffX) > 45) {
                goToHeroSlide(diffX < 0 ? currentHeroIndex + 1 : currentHeroIndex - 1);
                startHeroAutoSlide();
            }
        }, { passive: true });
    }

    document.addEventListener('keydown', (e) => {
        const homeSection = document.getElementById('homescreen');
        if (!homeSection || homeSection.classList.contains('hidden')) return;
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
        if (heroManagerModal && !heroManagerModal.classList.contains('hidden')) return;
        if (e.key === 'ArrowRight') {
            goToHeroSlide(currentHeroIndex + 1);
            startHeroAutoSlide();
        } else if (e.key === 'ArrowLeft') {
            goToHeroSlide(currentHeroIndex - 1);
            startHeroAutoSlide();
        }
    });

    // === Admin Whitelist Modal ===
    const adminUsersModal = document.getElementById('admin-users-modal');
    const adminUsersListEl = document.getElementById('admin-users-list');

    const renderAdminUsersList = () => {
        if (!adminUsersListEl) return;
        adminUsersListEl.innerHTML = '';

        APP_CONFIG.PRIMARY_ADMIN_EMAILS.forEach((email) => {
            const row = document.createElement('div');
            row.className = 'admin-user-row';
            row.innerHTML = `
                <span>⭐ ${escapeHtml(email)}</span>
                <span style="font-size:0.75rem; background:#FFD662; border:1px solid black; padding:2px 8px;">Utama</span>
            `;
            adminUsersListEl.appendChild(row);
        });

        adminWhitelist.forEach((item) => {
            if (APP_CONFIG.PRIMARY_ADMIN_EMAILS.includes(item.id)) return;
            const row = document.createElement('div');
            row.className = 'admin-user-row';
            row.innerHTML = `
                <span>👤 ${escapeHtml(item.email || item.id)}</span>
                <button type="button" class="btn btn-yellow" style="padding:4px 8px; font-size:0.75rem;">Hapus</button>
            `;
            row.querySelector('button')?.addEventListener('click', async () => {
                if (!confirm(`Cabut akses Admin untuk ${item.id}?`)) return;
                await deleteDoc(doc(db, 'admins', item.id));
            });
            adminUsersListEl.appendChild(row);
        });
    };

    document.getElementById('btn-open-admin-users')?.addEventListener('click', () => {
        if (currentRole !== 'admin') return window.showAdminLogin();
        renderAdminUsersList();
        adminUsersModal?.classList.remove('hidden');
    });
    document.getElementById('btn-close-admin-users')?.addEventListener('click', () => adminUsersModal?.classList.add('hidden'));

    document.getElementById('form-add-admin-user')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!db || currentRole !== 'admin') return;
        const input = document.getElementById('new-admin-email');
        const email = (input?.value || '').trim().toLowerCase();
        if (!email) return;
        try {
            await setDoc(doc(db, 'admins', email), {
                email,
                addedBy: currentAdminEmail,
                addedAt: Date.now()
            });
            if (input) input.value = '';
        } catch (err) {
            alert('Gagal menambah akun Admin: ' + err.message);
        }
    });

    // === Google Sign-In & Logout ===
    const adminLoginModal = document.getElementById('admin-login-modal');
    const btnGoogleLogin = document.getElementById('btn-google-login');
    const loginStatusEl = document.getElementById('admin-login-status');
    const loginErrBox = document.getElementById('admin-access-error');

    const closeLoginModal = () => adminLoginModal?.classList.add('hidden');
    document.getElementById('btn-cancel-login')?.addEventListener('click', closeLoginModal);
    document.getElementById('btn-cancel-login-x')?.addEventListener('click', closeLoginModal);

    btnGoogleLogin?.addEventListener('click', async () => {
        if (!auth || !googleProvider) {
            alert('Firebase belum dikonfigurasi! Isi public/static/js/firebase-config.js terlebih dahulu.');
            return;
        }
        if (loginErrBox) loginErrBox.classList.add('hidden');
        if (loginStatusEl) loginStatusEl.textContent = 'Membuka popup Google...';
        btnGoogleLogin.disabled = true;
        explicitGoogleSignInPending = true;
        try {
            await signInWithPopup(auth, googleProvider);
        } catch (err) {
            explicitGoogleSignInPending = false;
            if (loginStatusEl) loginStatusEl.textContent = '';
            if (loginErrBox) {
                if (err.code === 'auth/unauthorized-domain') {
                    loginErrBox.textContent = `Domain ${window.location.hostname} belum diizinkan di Firebase Console. Buka Authentication → Settings → Authorized domains lalu tambahkan "${window.location.hostname}".`;
                } else {
                    loginErrBox.textContent = `Login dibatalkan atau gagal: ${err.message}`;
                }
                loginErrBox.classList.remove('hidden');
            }
        } finally {
            btnGoogleLogin.disabled = false;
        }
    });

    document.getElementById('btn-logout')?.addEventListener('click', async () => {
        if (!confirm('Apakah Anda yakin ingin logout dari akun Admin?')) return;
        if (auth) await signOut(auth).catch(() => {});
        currentAdminEmail = '';
        window.setRole('viewer', false);
    });

    // === Initial Firestore Seed for First Admin Login ===
    const ensureDefaultDataSeeded = async () => {
        if (!db) return;
        try {
            const heroSnap = await getDocs(collection(db, 'hero_slides'));
            if (heroSnap.empty) {
                const b = writeBatch(db);
                DEFAULT_HERO_SLIDES.forEach((s) => {
                    const { id, ...payload } = s;
                    b.set(doc(collection(db, 'hero_slides')), payload);
                });
                await b.commit();
            }

            const tplSnap = await getDocs(collection(db, 'templates'));
            if (tplSnap.empty) {
                const b = writeBatch(db);
                DEFAULT_TEMPLATES.forEach((t) => {
                    const { id, ...payload } = t;
                    b.set(doc(collection(db, 'templates')), { ...payload, createdAt: Date.now() });
                });
                await b.commit();
            }

            const contactsSnap = await getDoc(doc(db, 'settings', 'contacts'));
            if (!contactsSnap.exists()) {
                await setDoc(doc(db, 'settings', 'contacts'), { items: DEFAULT_CONTACTS });
            }

            const genSnap = await getDoc(doc(db, 'settings', 'general'));
            if (!genSnap.exists()) {
                await setDoc(doc(db, 'settings', 'general'), {
                    min_next_letter_number: 1,
                    last_assigned_number: 0,
                    kop_reminder_text: DEFAULT_KOP_WARNING
                });
            }
        } catch (err) {
            console.warn('Auto-seed defaults dilewati:', err);
        }
    };

    // === Rekap Tahunan (2013 - 2027) & Detail Tahun ===
    const yearsListContainer = document.getElementById('years-list-container');
    const yearDetailTitle = document.getElementById('year-detail-title');
    const yearDetailStatusBadge = document.getElementById('year-detail-status-badge');
    const btnRetireYear = document.getElementById('btn-retire-year');
    const yearSekjendDisplay = document.getElementById('year-sekjend-display');
    const yearSek1Display = document.getElementById('year-sekretaris1-display');
    const inputYearSekjend = document.getElementById('input-year-sekjend');
    const inputYearSek1 = document.getElementById('input-year-sekretaris1');
    const yearLettersTbody = document.querySelector('#table-year-letters tbody');
    const emptyStateYear = document.getElementById('empty-state-year');
    const yearLettersCount = document.getElementById('year-letters-count');
    const yearTemplateContainer = document.getElementById('year-template-container');

    const getYearInfo = (yr) => {
        const key = String(yr);
        if (yearsData[key]) return yearsData[key];
        if (yr === 2026) return { year: 2026, status: 'active', sekjend: '-', sekretaris1: '-' };
        return { year: yr, status: 'locked', sekjend: '-', sekretaris1: '-' };
    };

    const renderYearsList = () => {
        if (!yearsListContainer) return;
        yearsListContainer.innerHTML = '';

        for (let yr = 2013; yr <= 2027; yr++) {
            const info = getYearInfo(yr);
            const isClickable = info.status === 'active' || info.status === 'retired';
            const card = document.createElement('div');
            card.className = `year-row-card${isClickable ? '' : ' year-row-locked'}`;

            let badgeHtml = '<span class="status-badge" style="background:#e5e7eb; color:#374151;">🔒 BELUM TERSEDIA</span>';
            if (info.status === 'active') {
                badgeHtml = '<span class="status-badge badge-approved">🟢 AKTIF</span>';
            } else if (info.status === 'retired') {
                badgeHtml = '<span class="status-badge badge-pending">📦 PENSIUN / ARSIP</span>';
            }

            const officersText = isClickable && (info.sekjend !== '-' || info.sekretaris1 !== '-')
                ? `Sekjend: ${escapeHtml(info.sekjend || '-')} • Sek 1: ${escapeHtml(info.sekretaris1 || '-')}`
                : (isClickable ? 'Klik untuk membuka rekapan tahun ini' : 'Belum diaktifkan');

            card.innerHTML = `
                <div class="year-row-left">
                    <span class="year-row-num">Tahun ${yr}</span>
                    ${badgeHtml}
                </div>
                <span style="font-size:0.88rem; font-weight:600;">${officersText}${isClickable ? ' →' : ''}</span>
            `;

            if (isClickable) {
                card.addEventListener('click', () => openYearDetail(yr));
            }
            yearsListContainer.appendChild(card);
        }
    };

    const openYearDetail = (yr) => {
        selectedDetailYear = yr;
        renderYearDetail();
        window.navigateToSection('rekap-tahun-detail');
    };

    const renderYearDetail = () => {
        const info = getYearInfo(selectedDetailYear);
        if (yearDetailTitle) yearDetailTitle.textContent = `📅 Rekap Tahun ${selectedDetailYear}`;
        if (yearDetailStatusBadge) {
            if (info.status === 'active') {
                yearDetailStatusBadge.className = 'status-badge badge-approved';
                yearDetailStatusBadge.textContent = '🟢 AKTIF';
            } else {
                yearDetailStatusBadge.className = 'status-badge badge-pending';
                yearDetailStatusBadge.textContent = '📦 PENSIUN / ARSIP';
            }
        }
        if (btnRetireYear) {
            if (info.status === 'active' && selectedDetailYear < 2027) {
                btnRetireYear.classList.remove('hidden');
                btnRetireYear.textContent = `🏁 Pensiunkan Tahun ${selectedDetailYear} & Mulai Tahun ${selectedDetailYear + 1}`;
            } else {
                btnRetireYear.classList.add('hidden');
            }
        }
        if (yearSekjendDisplay) yearSekjendDisplay.textContent = info.sekjend || '-';
        if (yearSek1Display) yearSek1Display.textContent = info.sekretaris1 || '-';
        if (inputYearSekjend) inputYearSekjend.value = info.sekjend && info.sekjend !== '-' ? info.sekjend : '';
        if (inputYearSek1) inputYearSek1.value = info.sekretaris1 && info.sekretaris1 !== '-' ? info.sekretaris1 : '';

        // Filter letters for this year
        const yearLetters = sortLettersDesc(
            allLetters.filter((l) => Number(l.year || 2026) === selectedDetailYear)
        );
        if (yearLettersCount) yearLettersCount.textContent = `${yearLetters.length} Surat`;

        if (yearLettersTbody) {
            yearLettersTbody.innerHTML = '';
            if (yearLetters.length === 0) {
                emptyStateYear?.classList.remove('hidden');
            } else {
                emptyStateYear?.classList.add('hidden');
                yearLetters.forEach((surat) => {
                    const kepDisplay = surat.isKepanitiaan ? (surat.namaKegiatan || '✓') : '-';
                    const stBadge = surat.status === 'pending'
                        ? '<span class="status-badge badge-pending">⏳ MENUNGGU</span>'
                        : surat.status === 'rejected'
                            ? '<span class="status-badge badge-rejected">❌ DITOLAK</span>'
                            : '<span class="status-badge badge-approved">✅ DISETUJUI</span>';
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td><strong>${escapeHtml(surat.nomor)}</strong></td>
                        <td>${escapeHtml(surat.tanggal)}</td>
                        <td>${escapeHtml(surat.jenis)}</td>
                        <td>${escapeHtml(kepDisplay)}</td>
                        <td>${escapeHtml(surat.tujuan)}</td>
                        <td>${escapeHtml(surat.perihal)}</td>
                        <td>${stBadge}</td>
                    `;
                    yearLettersTbody.appendChild(tr);
                });
            }
        }

        // Render templates inside Year Detail
        if (yearTemplateContainer) {
            yearTemplateContainer.innerHTML = '';
            templateData.forEach((tpl) => {
                const div = document.createElement('div');
                div.className = 'card neo-card bg-white template-card';
                const dlName = tpl.fileName || 'template';
                const icon = tpl.icon || '📁';
                const isExternal = tpl.url && tpl.url.startsWith('http') && !tpl.url.includes('firebasestorage');
                div.innerHTML = `
                    <div class="template-icon bg-yellow">${escapeHtml(icon)}</div>
                    <h3>${escapeHtml(tpl.nama)}</h3>
                    <p>${escapeHtml(tpl.desc)}</p>
                    <a href="${escapeHtml(tpl.url)}" ${isExternal ? 'target="_blank" rel="noopener"' : `download="${escapeHtml(dlName)}"`} class="btn btn-blue w-100" style="text-decoration: none;">${isExternal ? 'Buka / Unduh File' : 'Unduh File'}</a>
                `;
                yearTemplateContainer.appendChild(div);
            });
        }
    };

    document.getElementById('form-year-officers')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!db || currentRole !== 'admin') return;
        const sekjend = (inputYearSekjend?.value || '').trim() || '-';
        const sekretaris1 = (inputYearSek1?.value || '').trim() || '-';
        try {
            await setDoc(doc(db, 'years', String(selectedDetailYear)), {
                year: selectedDetailYear,
                status: getYearInfo(selectedDetailYear).status === 'retired' ? 'retired' : 'active',
                sekjend,
                sekretaris1
            }, { merge: true });
            alert(`✅ Data Sekjend & Sekretaris 1 Tahun ${selectedDetailYear} berhasil disimpan!`);
        } catch (err) {
            alert('Gagal menyimpan pengurus tahun: ' + err.message);
        }
    });

    btnRetireYear?.addEventListener('click', async () => {
        if (!db || currentRole !== 'admin') return;
        const nextYear = selectedDetailYear + 1;
        if (!confirm(`Pensiunkan rekapan Tahun ${selectedDetailYear} dan mulai penomoran baru (#001) di Tahun ${nextYear}?`)) return;
        try {
            const batch = writeBatch(db);
            batch.set(doc(db, 'years', String(selectedDetailYear)), {
                year: selectedDetailYear,
                status: 'retired'
            }, { merge: true });
            batch.set(doc(db, 'years', String(nextYear)), {
                year: nextYear,
                status: 'active',
                sekjend: '-',
                sekretaris1: '-'
            }, { merge: true });
            batch.set(doc(db, 'settings', 'general'), {
                active_year: nextYear,
                min_next_letter_number: 1
            }, { merge: true });
            await batch.commit();
            alert(`✅ Tahun ${selectedDetailYear} telah dipensiunkan! Penomoran surat kini dimulai dari #001 pada Tahun ${nextYear}.`);
            selectedDetailYear = nextYear;
            renderYearDetail();
        } catch (err) {
            alert('Gagal mempensiunkan tahun: ' + err.message);
        }
    });

    // === Surat Masuk Modal Logic ===
    const suratMasukModal = document.getElementById('surat-masuk-modal');
    const formSuratMasuk = document.getElementById('form-surat-masuk');

    window.openSuratMasukModal = () => {
        formSuratMasuk?.reset();
        suratMasukModal?.classList.remove('hidden');
    };
    document.getElementById('btn-open-surat-masuk')?.addEventListener('click', window.openSuratMasukModal);
    document.getElementById('btn-cancel-masuk')?.addEventListener('click', () => suratMasukModal?.classList.add('hidden'));
    document.getElementById('btn-cancel-masuk-x')?.addEventListener('click', () => suratMasukModal?.classList.add('hidden'));

    formSuratMasuk?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!db) return;
        const nomor = document.getElementById('masuk-nomor')?.value.trim() || '';
        const keperluan = document.getElementById('masuk-keperluan')?.value.trim() || '';
        const fileInput = document.getElementById('masuk-file');
        const extUrl = document.getElementById('masuk-file-url')?.value.trim() || '';
        const btn = document.getElementById('btn-save-surat-masuk');

        if (!fileInput?.files?.length && !extUrl) {
            alert('Harap upload file surat masuk atau masukkan Link File!');
            return;
        }
        if (btn) {
            btn.disabled = true;
            btn.textContent = '⏳ Menyimpan...';
        }
        try {
            let fileUrl = extUrl;
            let storagePath = '';
            let fileName = nomor;
            if (fileInput?.files?.length > 0) {
                const file = fileInput.files[0];
                fileName = file.name;
                const uploaded = await uploadTemplateAsset(file);
                fileUrl = uploaded.url;
                storagePath = uploaded.storagePath;
            }
            const today = new Date().toISOString().slice(0, 10);
            const status = currentRole === 'admin' ? 'approved' : 'pending';
            await addDoc(collection(db, 'incoming_letters'), {
                nomor,
                keperluan,
                fileUrl,
                storagePath,
                fileName,
                tanggal: today,
                status,
                createdAt: Date.now()
            });
            suratMasukModal?.classList.add('hidden');
            formSuratMasuk.reset();
            if (status === 'approved') {
                alert('✅ Surat masuk berhasil disimpan ke rekapan!');
            } else {
                alert('📨 Surat masuk terkirim! Menunggu persetujuan Admin sebelum masuk ke rekapan.');
            }
        } catch (err) {
            alert('Gagal menyimpan surat masuk: ' + err.message);
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.textContent = '💾 Simpan Surat Masuk';
            }
        }
    });

    // === Subscribe Firestore Collections or Demo Preview ===
    const startFirestoreListeners = () => {
        onSnapshot(collection(db, 'letters'), (snap) => {
            allLetters = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            syncDerivedLetterLists();
        });

        onSnapshot(collection(db, 'incoming_letters'), (snap) => {
            allIncoming = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            incomingApproved = allIncoming.filter((i) => i.status === 'approved');
            incomingPending = allIncoming.filter((i) => i.status === 'pending' || i.status === 'rejected');
            renderMasukTable();
            renderPendingTable();
            updatePendingBadge();
        });

        onSnapshot(collection(db, 'hero_slides'), (snap) => {
            const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            rows.sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
            heroSlides = rows;
            renderHeroCarousel();
            renderHeroAdminList();
        });

        onSnapshot(collection(db, 'templates'), (snap) => {
            const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            rows.sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
            templateData = rows.length ? rows : [...DEFAULT_TEMPLATES];
            renderTemplates();
        });

        onSnapshot(doc(db, 'settings', 'contacts'), (snap) => {
            if (snap.exists() && Array.isArray(snap.data().items)) {
                contactsData = snap.data().items;
            } else {
                contactsData = [...DEFAULT_CONTACTS];
            }
            renderContacts();
            renderPendingTable();
        });

        onSnapshot(doc(db, 'settings', 'general'), (snap) => {
            if (snap.exists()) {
                generalSettings = { ...generalSettings, ...snap.data() };
            }
            refreshNextNumberUI();
        });

        onSnapshot(collection(db, 'years'), (snap) => {
            const nextMap = {
                '2026': { year: 2026, status: 'active', sekjend: '-', sekretaris1: '-' }
            };
            snap.docs.forEach((d) => {
                nextMap[d.id] = d.data();
            });
            yearsData = nextMap;
            renderYearsList();
            const detailSection = document.getElementById('rekap-tahun-detail');
            if (detailSection && !detailSection.classList.contains('hidden')) {
                renderYearDetail();
            }
        });
    };

    if (IS_FIREBASE_CONFIGURED) {
        startFirestoreListeners();

        let adminListUnsub = null;
        onAuthStateChanged(auth, async (user) => {
            if (adminListUnsub) {
                adminListUnsub();
                adminListUnsub = null;
            }
            if (!user) {
                currentAdminEmail = '';
                window.setRole('viewer', false);
                return;
            }

            const emailLower = (user.email || '').toLowerCase();
            let allowed = Boolean(user.emailVerified && APP_CONFIG.PRIMARY_ADMIN_EMAILS.includes(emailLower));
            if (!allowed && user.emailVerified) {
                try {
                    const adminSnap = await getDoc(doc(db, 'admins', emailLower));
                    allowed = adminSnap.exists();
                } catch {
                    allowed = false;
                }
            }

            if (!allowed) {
                await signOut(auth).catch(() => {});
                currentAdminEmail = '';
                window.setRole('viewer', false);
                if (loginStatusEl) loginStatusEl.textContent = '';
                if (loginErrBox) {
                    loginErrBox.textContent = `Akun Google (${user.email}) belum memiliki akses Admin. Hubungi himameka.utmm@gmail.com untuk mendaftarkan akun Anda.`;
                    loginErrBox.classList.remove('hidden');
                }
                adminLoginModal?.classList.remove('hidden');
                explicitGoogleSignInPending = false;
                return;
            }

            currentAdminEmail = user.email || emailLower;
            if (loginStatusEl) loginStatusEl.textContent = '';
            closeLoginModal();
            const shouldNav = explicitGoogleSignInPending;
            explicitGoogleSignInPending = false;
            window.setRole('admin', shouldNav);

            await ensureDefaultDataSeeded();
            adminListUnsub = onSnapshot(collection(db, 'admins'), (snap) => {
                adminWhitelist = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
                renderAdminUsersList();
            });
        });
    } else {
        // Fallback demo preview when firebaseConfig hasn't been filled yet
        heroSlides = [...DEFAULT_HERO_SLIDES];
        templateData = [...DEFAULT_TEMPLATES];
        contactsData = [...DEFAULT_CONTACTS];
        renderHeroCarousel();
        renderTemplates();
        renderContacts();
        fetch('/data/initial-letters-180.json')
            .then((r) => (r.ok ? r.json() : []))
            .then((rows) => {
                allLetters = rows.map((r, i) => ({ id: `local-${i}`, ...r }));
                syncDerivedLetterLists();
            })
            .catch(() => syncDerivedLetterLists());
        window.setRole('viewer', false);
    }
});

