// Role Management globally accessible
let currentRole = localStorage.getItem('userRole') || 'viewer';

let updateViewerNoticeGlobal = () => {};
let updatePendingBadgeGlobal = () => {};
let renderPendingTableGlobal = () => {};
let filterTableGlobal = () => {};
let openHeroManagerModalGlobal = () => {};
let openManualLetterModalGlobal = () => {};

const escapeHtml = (str = '') => String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

window.navigateToSection = (targetId) => {
    const effectiveTarget = (targetId === 'ambil-nomor' && currentRole === 'admin') ? 'rekap-surat' : targetId;
    const btn = document.querySelector(`.nav-btn[data-target="${effectiveTarget}"]`);
    if (btn) btn.click();
};

window.openHeroManagerModal = () => {
    openHeroManagerModalGlobal();
};

window.openManualLetterModal = () => {
    openManualLetterModalGlobal();
};

window.setRole = (role, shouldNavigate = true) => {
    currentRole = role;
    localStorage.setItem('userRole', role);
    document.body.className = `role-${role}`;
    const display = document.getElementById('current-role-display');
    if(display) display.textContent = `Anda masuk sebagai: ${role.toUpperCase()}`;
    
    updateViewerNoticeGlobal();
    filterTableGlobal();
    renderPendingTableGlobal();
    updatePendingBadgeGlobal();

    const ambilSection = document.getElementById('ambil-nomor');
    if (shouldNavigate) {
        const target = role === 'admin' ? 'rekap-surat' : 'ambil-nomor';
        const btnTarget = document.querySelector(`.nav-btn[data-target="${target}"]`);
        if (btnTarget) btnTarget.click();
    } else if (role === 'admin' && ambilSection && !ambilSection.classList.contains('hidden')) {
        const btnHome = document.querySelector('.nav-btn[data-target="homescreen"]');
        if (btnHome) btnHome.click();
    }
};

window.showAdminLogin = () => {
    const modal = document.getElementById('admin-login-modal');
    if (modal) modal.classList.remove('hidden');
};

document.addEventListener('DOMContentLoaded', () => {
    // Apply initial role class
    document.body.className = `role-${currentRole}`;
    const display = document.getElementById('current-role-display');
    if(display) display.textContent = `Anda masuk sebagai: ${currentRole.toUpperCase()}`;

    // === Helper: Viewer Notice & Button Text ===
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
    updateViewerNoticeGlobal = updateViewerNotice;

    // === Navigation Logic ===
    const navBtns = document.querySelectorAll('.nav-btn');
    const sections = document.querySelectorAll('.section');

    navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            navBtns.forEach(b => b.classList.remove('active'));
            sections.forEach(s => s.classList.add('hidden'));

            btn.classList.add('active');
            const targetId = btn.getAttribute('data-target');
            const targetEl = document.getElementById(targetId);
            if (targetEl) targetEl.classList.remove('hidden');

            if (targetId === 'rekap-surat') {
                filterTable();
                renderPendingTable();
                updatePendingBadge();
            }
            if (targetId === 'ambil-nomor') {
                updateViewerNotice();
            }
            if (targetId === 'template-surat') {
                showKopWarningModal();
            }
        });
    });

    // === Modal: Peringatan Format KOP Surat (Window Tengah) ===
    const DEFAULT_KOP_WARNING = 'Sesuaikan KOP suratnya jangan Lupa (apabila surat dari panitia pelaksana maka beri keterangan PANITIA PELAKSANA "APA", jika bukan maka hapus tulisan "PANITIA PELAKSANA" pada KOP nya.';

    const getKopWarningText = () => {
        return localStorage.getItem('kop_reminder_text') || DEFAULT_KOP_WARNING;
    };

    const showKopWarningModal = () => {
        const modal = document.getElementById('kop-warning-modal');
        const textEl = document.getElementById('kop-warning-text');
        const inputEl = document.getElementById('kop-warning-input');
        const currentText = getKopWarningText();

        if (textEl) textEl.textContent = currentText;
        if (inputEl) inputEl.value = currentText;
        if (modal) modal.classList.remove('hidden');
    };

    const btnCloseKopWarning = document.getElementById('btn-close-kop-warning');
    const btnCloseKopWarningX = document.getElementById('btn-close-kop-warning-x');
    const btnOpenKopWarning = document.getElementById('btn-open-kop-warning');
    const btnSaveKopWarning = document.getElementById('btn-save-kop-warning');

    if (btnCloseKopWarning) {
        btnCloseKopWarning.addEventListener('click', () => {
            const modal = document.getElementById('kop-warning-modal');
            if (modal) modal.classList.add('hidden');
        });
    }
    if (btnCloseKopWarningX) {
        btnCloseKopWarningX.addEventListener('click', () => {
            const modal = document.getElementById('kop-warning-modal');
            if (modal) modal.classList.add('hidden');
        });
    }
    if (btnOpenKopWarning) {
        btnOpenKopWarning.addEventListener('click', () => {
            showKopWarningModal();
        });
    }
    if (btnSaveKopWarning) {
        btnSaveKopWarning.addEventListener('click', () => {
            const inputEl = document.getElementById('kop-warning-input');
            const textEl = document.getElementById('kop-warning-text');
            if (inputEl && inputEl.value.trim()) {
                const newText = inputEl.value.trim();
                localStorage.setItem('kop_reminder_text', newText);
                if (textEl) textEl.textContent = newText;
                btnSaveKopWarning.textContent = '✅ Perubahan Tersimpan!';
                setTimeout(() => {
                    btnSaveKopWarning.textContent = '💾 Simpan Perubahan Teks';
                }, 2000);
            }
        });
    }

    // =========================================
    // TAB SWITCHER: REKAP SURAT
    // =========================================
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetTab = btn.getAttribute('data-tab');
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(tc => tc.classList.add('hidden'));

            btn.classList.add('active');
            const targetEl = document.getElementById(targetTab);
            if (targetEl) targetEl.classList.remove('hidden');

            if (targetTab === 'tab-pending') renderPendingTable();
            if (targetTab === 'tab-semua') filterTable();
        });
    });

    // =========================================
    // DATA & TABLES
    // =========================================
    let suratData = [];
    let pendingData = [];

    const tableBody = document.querySelector('#table-rekap tbody');
    const emptyState = document.getElementById('empty-state');
    const searchInput = document.getElementById('search-input');
    const filterJenis = document.getElementById('filter-jenis');

    const pendingTableBody = document.querySelector('#table-pending tbody');
    const emptyStatePending = document.getElementById('empty-state-pending');

    const updatePendingBadge = () => {
        const count = pendingData.filter(p => p.status === 'pending').length;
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
    updatePendingBadgeGlobal = updatePendingBadge;

    const loadNextNumberInfo = async () => {
        try {
            const res = await fetch('/api/letters/next-number');
            const info = await res.json();
            const previewEl = document.getElementById('next-number-preview');
            const minInput = document.getElementById('min-next-number-input');
            if (previewEl && info.next_number) {
                previewEl.textContent = `#${String(info.next_number).padStart(3, '0')}`;
            }
            if (minInput && info.min_next_letter_number) {
                minInput.value = info.min_next_letter_number;
            }
        } catch (err) {
            console.error('Gagal memuat info nomor urut berikutnya:', err);
        }
    };

    // Load Letters from Server
    const loadLetters = async () => {
        try {
            const res = await fetch('/api/letters');
            const allLetters = await res.json();
            // Separate approved vs pending/rejected
            suratData = allLetters.filter(l => l.status === 'approved' || (!l.status && l.nomor && !l.nomor.startsWith('REQ-')));
            pendingData = allLetters.filter(l => l.status === 'pending' || l.status === 'rejected' || (l.nomor && l.nomor.startsWith('REQ-')));
            filterTable();
            renderPendingTable();
            updatePendingBadge();
            loadNextNumberInfo();
        } catch (err) {
            console.error("Gagal memuat data surat dari server:", err);
        }
    };

    // Render Table: Semua Surat (Approved)
    const renderTable = (dataToRender = suratData) => {
        if (!tableBody) return;
        tableBody.innerHTML = '';
        if (dataToRender.length === 0) {
            if (emptyState) emptyState.classList.remove('hidden');
        } else {
            if (emptyState) emptyState.classList.add('hidden');
            dataToRender.forEach((surat) => {
                const kepanitiaanDisplay = surat.isKepanitiaan ? (surat.namaKegiatan || '✓') : '-';
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td><strong>${surat.nomor}</strong></td>
                    <td>${surat.tanggal}</td>
                    <td>${surat.jenis}</td>
                    <td>${kepanitiaanDisplay}</td>
                    <td>${surat.tujuan}</td>
                    <td>${surat.perihal}</td>
                    <td><span class="status-badge badge-approved" style="background:#d4edda; color:#155724; border:2px solid #155724; padding:3px 8px; font-weight:700; font-size:0.75rem; border-radius:3px;">✅ DISETUJUI</span></td>
                    <td class="admin-only">
                        <div style="display: flex; gap: 5px;">
                            <button class="btn btn-blue" style="padding: 5px 10px; font-size: 0.8rem;" onclick="editSurat(${surat.id})">Edit</button>
                            <button class="btn btn-yellow" style="padding: 5px 10px; font-size: 0.8rem;" onclick="hapusSurat(${surat.id})">Hapus</button>
                        </div>
                    </td>
                `;
                tableBody.appendChild(tr);
            });
        }
    };

    // Filter and Search Logic
    const filterTable = () => {
        const searchTerm = searchInput ? searchInput.value.toLowerCase() : '';
        const filterVal = filterJenis ? filterJenis.value : '';

        const filteredData = suratData.filter(surat => {
            const matchSearch = (surat.perihal || '').toLowerCase().includes(searchTerm) || (surat.tujuan || '').toLowerCase().includes(searchTerm);
            const matchFilter = filterVal === "" || surat.jenis === filterVal;
            return matchSearch && matchFilter;
        });

        renderTable(filteredData);
    };
    filterTableGlobal = filterTable;

    if (searchInput) searchInput.addEventListener('input', filterTable);
    if (filterJenis) filterJenis.addEventListener('change', filterTable);

    // Render Table: Menunggu Persetujuan
    const renderPendingTable = () => {
        if (!pendingTableBody) return;
        pendingTableBody.innerHTML = '';

        if (pendingData.length === 0) {
            if (emptyStatePending) emptyStatePending.classList.remove('hidden');
            updatePendingBadge();
            return;
        }

        if (emptyStatePending) emptyStatePending.classList.add('hidden');

        pendingData.forEach((surat) => {
            const kepanitiaanDisplay = surat.isKepanitiaan ? (surat.namaKegiatan || '✓') : '-';

            let statusBadge = '';
            let followUpBtn = '';
            if (surat.status === 'pending') {
                statusBadge = '<span class="status-badge badge-pending" style="background:#fff3cd; color:#856404; border:2px solid #856404; padding:3px 8px; font-weight:700; font-size:0.75rem; border-radius:3px;">⏳ MENUNGGU</span>';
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
                statusBadge = `<span class="status-badge badge-approved" style="background:#d4edda; color:#155724; border:2px solid #155724; padding:3px 8px; font-weight:700; font-size:0.75rem; border-radius:3px;">✅ DISETUJUI: <strong>${surat.nomor}</strong></span>`;
            } else if (surat.status === 'rejected') {
                statusBadge = '<span class="status-badge badge-rejected" style="background:#f8d7da; color:#721c24; border:2px solid #721c24; padding:3px 8px; font-weight:700; font-size:0.75rem; border-radius:3px;">❌ DITOLAK</span>';
            }

            let actionCell = '<span style="font-size:0.8rem; color:#777;">Selesai</span>';
            if (surat.status === 'pending') {
                actionCell = `
                    <div style="display:flex; gap:5px; flex-wrap:wrap;">
                        <button class="btn btn-blue" style="padding:5px 10px; font-size:0.8rem;" onclick="approveSurat(${surat.id})">✅ Setujui</button>
                        <button class="btn btn-yellow" style="padding:5px 10px; font-size:0.8rem;" onclick="rejectSurat(${surat.id})">❌ Tolak</button>
                    </div>
                `;
            }

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${surat.tanggal}</td>
                <td>${surat.lingkup || '-'}</td>
                <td>${surat.jenis}</td>
                <td>${kepanitiaanDisplay}</td>
                <td>${surat.tujuan}</td>
                <td>${surat.perihal}</td>
                <td>
                    ${statusBadge}
                    ${followUpBtn ? `<div>${followUpBtn}</div>` : ''}
                </td>
                <td class="admin-only">${actionCell}</td>
            `;
            pendingTableBody.appendChild(tr);
        });

        updatePendingBadge();
    };
    renderPendingTableGlobal = renderPendingTable;

    // === Approve & Reject Surat ===
    window.approveSurat = async (id) => {
        if (currentRole !== 'admin') return;
        try {
            const res = await fetch(`/api/letters/${id}/approve`, { method: 'POST' });
            const result = await res.json();
            if (result.success) {
                alert(`✅ Permintaan nomor surat berhasil disetujui!\n\nNomor: ${result.nomor}`);
                await loadLetters();
            } else {
                alert(result.message || 'Gagal menyetujui surat!');
            }
        } catch (err) {
            console.error('Gagal approve surat:', err);
            alert('Terjadi kesalahan jaringan!');
        }
    };

    window.rejectSurat = async (id) => {
        if (currentRole !== 'admin') return;
        if (!confirm('Apakah Anda yakin ingin MENOLAK permintaan nomor surat ini?')) return;
        try {
            const res = await fetch(`/api/letters/${id}/reject`, { method: 'POST' });
            const result = await res.json();
            if (result.success) {
                alert('Permintaan nomor surat telah ditolak.');
                await loadLetters();
            } else {
                alert(result.message || 'Gagal menolak surat!');
            }
        } catch (err) {
            console.error('Gagal reject surat:', err);
            alert('Terjadi kesalahan jaringan!');
        }
    };

    // Handle Delete Surat
    window.hapusSurat = async (id) => {
        if(confirm("Apakah Anda yakin ingin menghapus data surat ini?")) {
            try {
                const res = await fetch(`/api/letters/${id}`, { method: 'DELETE' });
                const result = await res.json();
                if (result.success) {
                    await loadLetters();
                } else {
                    alert("Gagal menghapus surat!");
                }
            } catch (err) {
                console.error("Gagal menghapus surat:", err);
            }
        }
    };

    // Handle Edit Surat Modal Popup
    const editModal = document.getElementById('edit-modal');
    const formEditSurat = document.getElementById('form-edit-surat');
    const btnCancelEdit = document.getElementById('btn-cancel-edit');

    window.editSurat = (id) => {
        const surat = suratData.find(s => s.id === id);
        if (!surat) return;
        
        document.getElementById('edit-index').value = surat.id;
        document.getElementById('edit-nomor').value = surat.nomor;
        document.getElementById('edit-tanggal').value = surat.tanggal;
        document.getElementById('edit-tujuan').value = surat.tujuan;
        document.getElementById('edit-perihal').value = surat.perihal;
        
        if(editModal) editModal.classList.remove('hidden');
    };

    if (btnCancelEdit) {
        btnCancelEdit.addEventListener('click', () => {
            if (editModal) editModal.classList.add('hidden');
        });
    }

    if (formEditSurat) {
        formEditSurat.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('edit-index').value;
            const tanggal = document.getElementById('edit-tanggal').value;
            const tujuan = document.getElementById('edit-tujuan').value;
            const perihal = document.getElementById('edit-perihal').value;

            try {
                const res = await fetch(`/api/letters/${id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ tanggal, tujuan, perihal })
                });
                const result = await res.json();
                if (result.success) {
                    if (editModal) editModal.classList.add('hidden');
                    await loadLetters();
                } else {
                    alert("Gagal mengupdate data!");
                }
            } catch (err) {
                console.error("Gagal mengupdate data:", err);
            }
        });
    }

    // === Form & Ambil Nomor Surat Logic ===
    const formSurat = document.getElementById('form-surat');
    const resultModal = document.getElementById('result-modal');
    const generatedNumberEl = document.getElementById('generated-number');
    const btnCloseResult = document.getElementById('btn-close-result');
    const isKepanitiaanCb = document.getElementById('is-kepanitiaan');
    const kegiatanGroup = document.getElementById('kegiatan-group');
    const namaKegiatanInput = document.getElementById('nama-kegiatan');

    if (isKepanitiaanCb) {
        isKepanitiaanCb.addEventListener('change', (e) => {
            if (e.target.checked) {
                kegiatanGroup.classList.remove('hidden');
                namaKegiatanInput.setAttribute('required', 'true');
            } else {
                kegiatanGroup.classList.add('hidden');
                namaKegiatanInput.removeAttribute('required');
                namaKegiatanInput.value = '';
            }
        });
    }

    if (formSurat) {
        formSurat.addEventListener('submit', async (e) => {
            e.preventDefault();

            const tanggal = document.getElementById('tanggal').value;
            const lingkup = document.getElementById('lingkup').value;
            const jenis = document.getElementById('jenis').value;
            const tujuan = document.getElementById('tujuan').value;
            const perihal = document.getElementById('perihal').value;
            
            const isKepanitiaan = isKepanitiaanCb ? isKepanitiaanCb.checked : false;
            const namaKegiatan = namaKegiatanInput ? namaKegiatanInput.value : '';
            const status = (currentRole === 'admin') ? 'approved' : 'pending';

            try {
                const res = await fetch('/api/letters', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        tanggal, lingkup, jenis, isKepanitiaan, namaKegiatan, tujuan, perihal, status
                    })
                });
                const result = await res.json();
                if (result.success) {
                    formSurat.reset();
                    if(isKepanitiaanCb) {
                        kegiatanGroup.classList.add('hidden');
                        namaKegiatanInput.removeAttribute('required');
                    }

                    if (currentRole === 'admin') {
                        // Admin: langsung tampilkan nomor resmi
                        if (generatedNumberEl) generatedNumberEl.textContent = result.nomor;
                        if (resultModal) resultModal.classList.remove('hidden');
                    } else {
                        // Viewer: tampilkan modal toast permintaan terkirim
                        const toastDetail = document.getElementById('toast-detail');
                        if (toastDetail) {
                            toastDetail.innerHTML = `
                                <div><strong>Jenis:</strong> ${jenis}</div>
                                <div><strong>Tujuan:</strong> ${tujuan}</div>
                                <div><strong>Perihal:</strong> ${perihal}</div>
                                <div><strong>Tanggal:</strong> ${tanggal}</div>
                            `;
                        }
                        const toast = document.getElementById('submit-toast');
                        if (toast) toast.classList.remove('hidden');
                    }

                    await loadLetters();
                } else {
                    alert(result.message || "Gagal membuat nomor surat!");
                }
            } catch (err) {
                console.error("Gagal membuat nomor surat:", err);
                alert("Terjadi kesalahan jaringan!");
            }
        });
    }

    if (btnCloseResult) {
        btnCloseResult.addEventListener('click', () => {
            if (resultModal) resultModal.classList.add('hidden');
        });
    }

    const btnCopyResult = document.getElementById('btn-copy-result');
    if (btnCopyResult) {
        btnCopyResult.addEventListener('click', () => {
            const num = generatedNumberEl.textContent;
            navigator.clipboard.writeText(num).then(() => {
                const originalText = btnCopyResult.textContent;
                btnCopyResult.textContent = 'Tersalin!';
                setTimeout(() => {
                    btnCopyResult.textContent = originalText;
                }, 2000);
            });
        });
    }

    // Toast helper
    window.closeToast = (e) => {
        if (!e || e.target.id === 'submit-toast' || e.target.id === 'btn-close-toast') {
            const toast = document.getElementById('submit-toast');
            if (toast) toast.classList.add('hidden');
        }
    };
    const btnCloseToast = document.getElementById('btn-close-toast');
    if (btnCloseToast) {
        btnCloseToast.addEventListener('click', () => {
            const toast = document.getElementById('submit-toast');
            if (toast) toast.classList.add('hidden');
        });
    }

    // === Template Logic (from Backend API /api/templates) ===
    const templateContainer = document.getElementById('template-container');
    const btnTambahTemplate = document.getElementById('btn-tambah-template');
    const templateModal = document.getElementById('template-modal');
    const formTambahTemplate = document.getElementById('form-tambah-template');
    const btnCancelTemplate = document.getElementById('btn-cancel-template');

    let templateData = [];

    const loadTemplates = async () => {
        try {
            const res = await fetch('/api/templates');
            templateData = await res.json();
            renderTemplates();
        } catch (err) {
            console.error("Gagal memuat template dari server:", err);
        }
    };

    const renderTemplates = () => {
        if (!templateContainer) return;
        templateContainer.innerHTML = '';

        templateData.forEach((tpl) => {
            const div = document.createElement('div');
            div.className = 'card neo-card bg-white template-card custom-template';
            div.style.position = 'relative';
            
            const dlName = tpl.fileName || 'template';
            const icon = tpl.icon || '📁';

            div.innerHTML = `
                <button class="admin-only" style="position: absolute; top: 10px; right: 10px; background: #ff4d4d; color: white; border: 2px solid black; border-radius: 50%; width: 30px; height: 30px; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 0.8rem; box-shadow: 2px 2px 0px black;" onclick="hapusTemplate(${tpl.id})" title="Hapus Template">✕</button>
                <div class="template-icon bg-yellow">${icon}</div>
                <h3>${tpl.nama}</h3>
                <p>${tpl.desc}</p>
                <a href="${tpl.url}" download="${dlName}" class="btn btn-blue w-100" style="text-decoration: none;">Unduh File</a>
            `;
            templateContainer.appendChild(div);
        });
    };

    window.hapusTemplate = async (id) => {
        if(confirm("Apakah Anda yakin ingin menghapus template ini?")) {
            try {
                const res = await fetch(`/api/templates/${id}`, { method: 'DELETE' });
                const result = await res.json();
                if (result.success) {
                    await loadTemplates();
                } else {
                    alert("Gagal menghapus template!");
                }
            } catch (err) {
                console.error("Gagal menghapus template:", err);
            }
        }
    };

    if (btnTambahTemplate) {
        btnTambahTemplate.addEventListener('click', () => {
            if (templateModal) templateModal.classList.remove('hidden');
        });
    }

    if (btnCancelTemplate) {
        btnCancelTemplate.addEventListener('click', () => {
            if (templateModal) templateModal.classList.add('hidden');
        });
    }

    if (formTambahTemplate) {
        formTambahTemplate.addEventListener('submit', async (e) => {
            e.preventDefault();
            const nama = document.getElementById('template-nama').value;
            const desc = document.getElementById('template-desc').value;
            const fileInput = document.getElementById('template-file');

            if (fileInput.files.length > 0) {
                const file = fileInput.files[0];
                const formData = new FormData();
                formData.append('nama', nama);
                formData.append('desc', desc);
                formData.append('file', file);

                try {
                    const res = await fetch('/api/templates', {
                        method: 'POST',
                        body: formData
                    });
                    const result = await res.json();
                    if (result.success) {
                        formTambahTemplate.reset();
                        if (templateModal) templateModal.classList.add('hidden');
                        await loadTemplates();
                    } else {
                        alert(result.message || "Gagal mengunggah template!");
                    }
                } catch (err) {
                    console.error("Gagal mengunggah file template:", err);
                    alert("Terjadi kesalahan koneksi saat mengupload!");
                }
            }
        });
    }

    // === Admin Login Logic ===
    const adminLoginForm = document.getElementById('form-admin-login');
    const btnCancelLogin = document.getElementById('btn-cancel-login');
    const adminLoginModal = document.getElementById('admin-login-modal');

    if (btnCancelLogin) {
        btnCancelLogin.addEventListener('click', () => {
            if (adminLoginModal) adminLoginModal.classList.add('hidden');
        });
    }

    if (adminLoginForm) {
        adminLoginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = document.getElementById('admin-username').value;
            const password = document.getElementById('admin-password').value;

            try {
                const res = await fetch('/api/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, password })
                });
                const result = await res.json();
                if (result.success) {
                    setRole('admin');
                    if (adminLoginModal) adminLoginModal.classList.add('hidden');
                    adminLoginForm.reset();
                } else {
                    alert(result.message || 'Username atau Password salah!');
                }
            } catch (err) {
                console.error("Gagal login:", err);
                alert('Gagal menghubungkan ke server login!');
            }
        });
    }

    // === Contact Settings Logic ===
    const helpContactsContainer = document.getElementById('help-contacts-container');
    const btnEditContacts = document.getElementById('btn-edit-contacts');
    const contactSettingsModal = document.getElementById('contact-settings-modal');
    const btnCancelContact = document.getElementById('btn-cancel-contact');
    const formContactSettings = document.getElementById('form-contact-settings');

    let contactsData = [];

    const loadContacts = async () => {
        try {
            const res = await fetch('/api/contacts');
            contactsData = await res.json();
            renderContacts();
        } catch (err) {
            console.error("Gagal memuat kontak dari server:", err);
        }
    };

    const renderContacts = () => {
        if (!helpContactsContainer) return;
        helpContactsContainer.innerHTML = '';
        contactsData.forEach((contact, index) => {
            let waNumber = contact.phone.replace(/^0/, '62');
            
            const link = document.createElement('a');
            link.href = `https://wa.me/${waNumber}`;
            link.target = '_blank';
            link.className = 'footer-avatar-link wa-logo-dynamic';
            
            const img = document.createElement('img');
            img.src = `/static/assets/${index+1}.png`; 
            img.alt = `WA ${contact.name}`;
            
            const span = document.createElement('span');
            span.textContent = contact.name;
            
            link.appendChild(img);
            link.appendChild(span);
            helpContactsContainer.appendChild(link);
        });
    };

    if (btnEditContacts) {
        btnEditContacts.addEventListener('click', () => {
            document.getElementById('contact1-name').value = contactsData[0]?.name || '';
            document.getElementById('contact1-phone').value = contactsData[0]?.phone || '';
            document.getElementById('contact2-name').value = contactsData[1]?.name || '';
            document.getElementById('contact2-phone').value = contactsData[1]?.phone || '';
            if (contactSettingsModal) contactSettingsModal.classList.remove('hidden');
        });
    }

    if (btnCancelContact) {
        btnCancelContact.addEventListener('click', () => {
            if (contactSettingsModal) contactSettingsModal.classList.add('hidden');
        });
    }

    if (formContactSettings) {
        formContactSettings.addEventListener('submit', async (e) => {
            e.preventDefault();
            const c1Name = document.getElementById('contact1-name').value;
            const c1Phone = document.getElementById('contact1-phone').value;
            const c2Name = document.getElementById('contact2-name').value;
            const c2Phone = document.getElementById('contact2-phone').value;

            const newContacts = [
                { name: c1Name, phone: c1Phone },
                { name: c2Name, phone: c2Phone }
            ];
            
            try {
                const res = await fetch('/api/contacts', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(newContacts)
                });
                const result = await res.json();
                if (result.success) {
                    if (contactSettingsModal) contactSettingsModal.classList.add('hidden');
                    await loadContacts();
                } else {
                    alert("Gagal menyimpan kontak!");
                }
            } catch (err) {
                console.error("Gagal menyimpan kontak:", err);
            }
        });
    }

    // === Logout Logic ===
    const btnLogout = document.getElementById('btn-logout');
    if (btnLogout) {
        btnLogout.addEventListener('click', () => {
            if (confirm('Apakah Anda yakin ingin logout dari akun Admin?')) {
                setRole('viewer', false);
                fetch('/api/logout', { method: 'POST' }).catch(() => {});
            }
        });
    }

    // =========================================
    // ADMIN: TAMBAH SURAT DI LUAR SISTEM
    // =========================================
    const manualLetterModal = document.getElementById('manual-letter-modal');
    const btnOpenManualLetter = document.getElementById('btn-open-manual-letter');
    const btnCancelManualLetter = document.getElementById('btn-cancel-manual-letter');
    const btnCancelManualX = document.getElementById('btn-cancel-manual-x');
    const formManualLetter = document.getElementById('form-manual-letter');
    const manualIsKepanitiaanCb = document.getElementById('manual-is-kepanitiaan');
    const manualKegiatanGroup = document.getElementById('manual-kegiatan-group');
    const manualNamaKegiatanInput = document.getElementById('manual-nama-kegiatan');
    const btnSaveManualLetter = document.getElementById('btn-save-manual-letter');

    const closeManualModal = () => {
        if (manualLetterModal) manualLetterModal.classList.add('hidden');
    };

    const openManualModalLocal = () => {
        if (currentRole !== 'admin') {
            showAdminLogin();
            return;
        }
        if (formManualLetter) formManualLetter.reset();
        if (manualKegiatanGroup) manualKegiatanGroup.classList.add('hidden');
        if (manualNamaKegiatanInput) manualNamaKegiatanInput.removeAttribute('required');
        if (manualLetterModal) manualLetterModal.classList.remove('hidden');
    };
    openManualLetterModalGlobal = openManualModalLocal;

    if (btnOpenManualLetter) {
        btnOpenManualLetter.addEventListener('click', openManualModalLocal);
    }
    if (btnCancelManualLetter) {
        btnCancelManualLetter.addEventListener('click', closeManualModal);
    }
    if (btnCancelManualX) {
        btnCancelManualX.addEventListener('click', closeManualModal);
    }
    if (manualIsKepanitiaanCb) {
        manualIsKepanitiaanCb.addEventListener('change', (e) => {
            if (e.target.checked) {
                if (manualKegiatanGroup) manualKegiatanGroup.classList.remove('hidden');
                if (manualNamaKegiatanInput) manualNamaKegiatanInput.setAttribute('required', 'true');
            } else {
                if (manualKegiatanGroup) manualKegiatanGroup.classList.add('hidden');
                if (manualNamaKegiatanInput) {
                    manualNamaKegiatanInput.removeAttribute('required');
                    manualNamaKegiatanInput.value = '';
                }
            }
        });
    }
    if (formManualLetter) {
        formManualLetter.addEventListener('submit', async (e) => {
            e.preventDefault();
            const nomor = document.getElementById('manual-nomor')?.value.trim() || '';
            const tanggal = document.getElementById('manual-tanggal')?.value || '';
            const lingkup = document.getElementById('manual-lingkup')?.value || '';
            const jenis = document.getElementById('manual-jenis')?.value || '';
            const isKepanitiaan = manualIsKepanitiaanCb ? manualIsKepanitiaanCb.checked : false;
            const namaKegiatan = manualNamaKegiatanInput ? manualNamaKegiatanInput.value.trim() : '';
            const tujuan = document.getElementById('manual-tujuan')?.value.trim() || '';
            const perihal = document.getElementById('manual-perihal')?.value.trim() || '';

            if (btnSaveManualLetter) {
                btnSaveManualLetter.disabled = true;
                btnSaveManualLetter.textContent = '⏳ Menyimpan...';
            }

            try {
                const res = await fetch('/api/letters', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        isManual: true,
                        nomor,
                        tanggal,
                        lingkup,
                        jenis,
                        isKepanitiaan,
                        namaKegiatan,
                        tujuan,
                        perihal
                    })
                });
                const result = await res.json();
                if (res.status === 401) {
                    alert(result.message || 'Sesi Admin berakhir. Silakan login ulang.');
                    setRole('viewer', false);
                    closeManualModal();
                    showAdminLogin();
                    return;
                }
                if (result.success) {
                    closeManualModal();
                    formManualLetter.reset();
                    await loadLetters();
                    navigateToSection('rekap-surat');
                    const tabSemuaBtn = document.querySelector('.tab-btn[data-tab="tab-semua"]');
                    if (tabSemuaBtn) tabSemuaBtn.click();
                    alert(`✅ Surat di luar sistem berhasil dicatat!\n\nNomor: ${result.nomor}`);
                } else {
                    alert(result.message || 'Gagal menyimpan surat!');
                }
            } catch (err) {
                console.error('Gagal mencatat surat luar sistem:', err);
                alert('Terjadi kesalahan jaringan!');
            } finally {
                if (btnSaveManualLetter) {
                    btnSaveManualLetter.disabled = false;
                    btnSaveManualLetter.textContent = '💾 Simpan ke Rekap Surat';
                }
            }
        });
    }

    // =========================================
    // ADMIN: IMPORT EXCEL & ATUR NOMOR URUT
    // =========================================
    const btnImportExcel = document.getElementById('btn-import-excel');
    const importExcelInput = document.getElementById('import-excel-file');
    const formNextNumber = document.getElementById('form-next-number');

    if (btnImportExcel && importExcelInput) {
        btnImportExcel.addEventListener('click', () => {
            if (currentRole !== 'admin') {
                showAdminLogin();
                return;
            }
            importExcelInput.value = '';
            importExcelInput.click();
        });

        importExcelInput.addEventListener('change', async () => {
            const file = importExcelInput.files && importExcelInput.files[0];
            if (!file) return;

            const formData = new FormData();
            formData.append('file', file);
            btnImportExcel.disabled = true;
            btnImportExcel.textContent = '⏳ Mengimport...';

            try {
                const res = await fetch('/api/letters/import-excel', {
                    method: 'POST',
                    body: formData
                });
                const result = await res.json();
                if (res.status === 401) {
                    alert(result.message || 'Sesi Admin berakhir. Silakan login ulang.');
                    setRole('viewer', false);
                    showAdminLogin();
                    return;
                }
                if (result.success) {
                    await loadLetters();
                    alert(
                        `✅ Import Excel selesai!\n\n` +
                        `• Ditambahkan: ${result.inserted} surat\n` +
                        `• Diperbarui: ${result.updated} surat\n` +
                        `• Baris kosong dilewati: ${result.skipped}\n` +
                        `• Nomor urut berikutnya: #${String(result.next_number).padStart(3, '0')}`
                    );
                } else {
                    alert(result.message || 'Gagal mengimport file Excel!');
                }
            } catch (err) {
                console.error('Gagal import Excel:', err);
                alert('Terjadi kesalahan jaringan saat import Excel!');
            } finally {
                btnImportExcel.disabled = false;
                btnImportExcel.textContent = '⬆️ Import Excel';
                importExcelInput.value = '';
            }
        });
    }

    if (formNextNumber) {
        formNextNumber.addEventListener('submit', async (e) => {
            e.preventDefault();
            const val = document.getElementById('min-next-number-input')?.value;
            try {
                const res = await fetch('/api/letters/next-number', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ min_next_letter_number: Number(val) })
                });
                const result = await res.json();
                if (res.status === 401) {
                    alert(result.message || 'Sesi Admin berakhir. Silakan login ulang.');
                    setRole('viewer', false);
                    showAdminLogin();
                    return;
                }
                if (result.success) {
                    await loadNextNumberInfo();
                    alert(`✅ Nomor urut otomatis berikutnya diset ke #${String(result.next_number).padStart(3, '0')}`);
                } else {
                    alert(result.message || 'Gagal menyimpan pengaturan nomor!');
                }
            } catch (err) {
                console.error('Gagal menyimpan nomor urut awal:', err);
                alert('Terjadi kesalahan jaringan!');
            }
        });
    }

    // =========================================
    // HERO CAROUSEL & ADMIN HERO MANAGER
    // =========================================
    const heroCarousel = document.getElementById('hero-carousel');
    const heroTrack = document.getElementById('hero-track');
    const heroIndicators = document.getElementById('hero-indicators');
    const heroSlideCopy = document.getElementById('hero-slide-copy');
    const heroEyebrowText = document.getElementById('hero-eyebrow-text');
    const heroTitleText = document.getElementById('hero-title-text');
    const heroSubtitleText = document.getElementById('hero-subtitle-text');
    const heroCounter = document.getElementById('hero-counter');
    const heroPrevBtn = document.getElementById('hero-prev-btn');
    const heroNextBtn = document.getElementById('hero-next-btn');

    const heroManagerModal = document.getElementById('hero-manager-modal');
    const btnManageHero = document.getElementById('btn-manage-hero');
    const btnCloseHeroModal = document.getElementById('btn-close-hero-modal');
    const btnNewHeroSlide = document.getElementById('btn-new-hero-slide');
    const btnCancelHeroEdit = document.getElementById('btn-cancel-hero-edit');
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
    const btnSaveHeroSlide = document.getElementById('btn-save-hero-slide');

    let heroSlides = [];
    let currentHeroIndex = 0;
    let heroAutoTimer = null;
    let heroPaused = false;

    const updateHeroCopy = (slide, animate = true) => {
        if (!slide) return;
        const applyText = () => {
            if (heroEyebrowText) {
                heroEyebrowText.textContent = slide.eyebrow || 'HIMPUNAN MAHASISWA MEKATRONIKA UTM';
            }
            if (heroTitleText) {
                const titlePart = escapeHtml(slide.title || 'Sistem Administrasi');
                const highlightPart = slide.highlight ? ` <span class="hero-highlight">${escapeHtml(slide.highlight)}</span>` : '';
                heroTitleText.innerHTML = `${titlePart}${highlightPart}`;
            }
            if (heroSubtitleText) {
                heroSubtitleText.textContent = slide.subtitle || '';
            }
            if (heroCounter) {
                heroCounter.textContent = `${currentHeroIndex + 1} / ${heroSlides.length}`;
            }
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
        if (!heroSlides.length) return;
        currentHeroIndex = (index + heroSlides.length) % heroSlides.length;

        if (heroTrack) {
            heroTrack.style.transform = `translateX(-${currentHeroIndex * 100}%)`;
        }
        if (heroIndicators) {
            heroIndicators.querySelectorAll('.hero-indicator').forEach((dot, idx) => {
                dot.classList.toggle('active', idx === currentHeroIndex);
                dot.setAttribute('aria-selected', idx === currentHeroIndex ? 'true' : 'false');
            });
        }
        updateHeroCopy(heroSlides[currentHeroIndex], animateCopy);
    };

    const startHeroAutoSlide = () => {
        if (heroAutoTimer) clearInterval(heroAutoTimer);
        heroAutoTimer = setInterval(() => {
            if (!heroPaused && heroSlides.length > 1) {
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
        heroTrack.innerHTML = '';
        heroIndicators.innerHTML = '';

        if (!heroSlides.length) {
            heroSlides = [{
                id: 0,
                eyebrow: 'HIMPUNAN MAHASISWA MEKATRONIKA UTM',
                title: 'Sistem Administrasi',
                highlight: 'Himpunan Terpusat.',
                subtitle: 'Kelola persuratan organisasi dengan lebih mudah, cepat, dan terpusat.',
                image_url: '/static/assets/hero/slide-1.jpg'
            }];
        }

        if (currentHeroIndex >= heroSlides.length) {
            currentHeroIndex = 0;
        }

        heroSlides.forEach((slide, idx) => {
            const slideEl = document.createElement('div');
            slideEl.className = 'hero-slide';
            slideEl.innerHTML = `<img src="${escapeHtml(slide.image_url)}" alt="${escapeHtml(slide.title)}" onerror="this.src='/static/assets/hero/slide-1.jpg'">`;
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
        if (!formHeroSlide) return;
        formHeroSlide.reset();
        if (heroEditIdInput) heroEditIdInput.value = '';
        if (heroFormTitle) heroFormTitle.textContent = '➕ Tambah Slide Baru';
        if (btnCancelHeroEdit) btnCancelHeroEdit.classList.add('hidden');
        if (heroPreviewWrap) heroPreviewWrap.classList.add('hidden');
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
        if (btnCancelHeroEdit) btnCancelHeroEdit.classList.remove('hidden');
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
                <img class="hero-admin-thumb" src="${escapeHtml(slide.image_url)}" alt="${escapeHtml(slide.title)}" onerror="this.src='/static/assets/hero/slide-1.jpg'">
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

            item.querySelector('[data-action="up"]').addEventListener('click', () => moveHeroSlide(idx, -1));
            item.querySelector('[data-action="down"]').addEventListener('click', () => moveHeroSlide(idx, 1));
            item.querySelector('[data-action="edit"]').addEventListener('click', () => populateHeroEditForm(slide));
            item.querySelector('[data-action="delete"]').addEventListener('click', () => deleteHeroSlide(slide.id));

            heroAdminList.appendChild(item);
        });
    };

    const loadHeroSlides = async () => {
        try {
            const res = await fetch('/api/hero-slides');
            heroSlides = await res.json();
            renderHeroCarousel();
            renderHeroAdminList();
        } catch (err) {
            console.error('Gagal memuat slide hero:', err);
        }
    };

    const handleHeroApiUnauthorized = (res, result) => {
        if (res.status === 401) {
            alert(result?.message || 'Sesi Admin berakhir. Silakan login ulang.');
            setRole('viewer', false);
            if (heroManagerModal) heroManagerModal.classList.add('hidden');
            showAdminLogin();
            return true;
        }
        return false;
    };

    const moveHeroSlide = async (idx, delta) => {
        const targetIdx = idx + delta;
        if (targetIdx < 0 || targetIdx >= heroSlides.length) return;
        const ids = heroSlides.map(s => s.id);
        const [moved] = ids.splice(idx, 1);
        ids.splice(targetIdx, 0, moved);

        try {
            const res = await fetch('/api/hero-slides/reorder', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids })
            });
            const result = await res.json();
            if (handleHeroApiUnauthorized(res, result)) return;
            if (result.success) {
                currentHeroIndex = targetIdx;
                await loadHeroSlides();
            }
        } catch (err) {
            console.error('Gagal mengubah urutan slide:', err);
        }
    };

    const deleteHeroSlide = async (slideId) => {
        if (!confirm('Apakah Anda yakin ingin menghapus slide hero ini?')) return;
        try {
            const res = await fetch(`/api/hero-slides/${slideId}`, { method: 'DELETE' });
            const result = await res.json();
            if (handleHeroApiUnauthorized(res, result)) return;
            if (result.success) {
                if (heroEditIdInput && Number(heroEditIdInput.value) === slideId) {
                    resetHeroForm();
                }
                await loadHeroSlides();
            } else {
                alert(result.message || 'Gagal menghapus slide!');
            }
        } catch (err) {
            console.error('Gagal menghapus slide:', err);
        }
    };

    const openHeroManagerModalLocal = () => {
        if (currentRole !== 'admin') {
            showAdminLogin();
            return;
        }
        resetHeroForm();
        renderHeroAdminList();
        if (heroManagerModal) heroManagerModal.classList.remove('hidden');
    };
    openHeroManagerModalGlobal = openHeroManagerModalLocal;

    if (btnManageHero) {
        btnManageHero.addEventListener('click', (e) => {
            e.stopPropagation();
            openHeroManagerModalLocal();
        });
    }
    if (btnCloseHeroModal) {
        btnCloseHeroModal.addEventListener('click', () => {
            if (heroManagerModal) heroManagerModal.classList.add('hidden');
        });
    }
    if (btnNewHeroSlide) {
        btnNewHeroSlide.addEventListener('click', () => {
            resetHeroForm();
            if (heroTitleInput) heroTitleInput.focus();
        });
    }
    if (btnCancelHeroEdit) {
        btnCancelHeroEdit.addEventListener('click', resetHeroForm);
    }

    if (heroImageInput) {
        heroImageInput.addEventListener('change', (e) => {
            const file = e.target.files && e.target.files[0];
            if (file && heroPreviewImg && heroPreviewWrap) {
                heroPreviewImg.src = URL.createObjectURL(file);
                heroPreviewWrap.classList.remove('hidden');
            }
        });
    }

    if (formHeroSlide) {
        formHeroSlide.addEventListener('submit', async (e) => {
            e.preventDefault();
            const editId = heroEditIdInput ? heroEditIdInput.value : '';
            const formData = new FormData();
            formData.append('eyebrow', heroEyebrowInput ? heroEyebrowInput.value : '');
            formData.append('title', heroTitleInput ? heroTitleInput.value : '');
            formData.append('highlight', heroHighlightInput ? heroHighlightInput.value : '');
            formData.append('subtitle', heroSubtitleInput ? heroSubtitleInput.value : '');
            if (heroImageInput && heroImageInput.files.length > 0) {
                formData.append('image', heroImageInput.files[0]);
            }

            const url = editId ? `/api/hero-slides/${editId}` : '/api/hero-slides';
            const method = editId ? 'PUT' : 'POST';

            if (btnSaveHeroSlide) {
                btnSaveHeroSlide.disabled = true;
                btnSaveHeroSlide.textContent = '⏳ Menyimpan...';
            }

            try {
                const res = await fetch(url, { method, body: formData });
                const result = await res.json();
                if (handleHeroApiUnauthorized(res, result)) return;
                if (result.success) {
                    resetHeroForm();
                    await loadHeroSlides();
                } else {
                    alert(result.message || 'Gagal menyimpan slide!');
                }
            } catch (err) {
                console.error('Gagal menyimpan slide hero:', err);
                alert('Terjadi kesalahan koneksi saat menyimpan slide!');
            } finally {
                if (btnSaveHeroSlide) {
                    btnSaveHeroSlide.disabled = false;
                    btnSaveHeroSlide.textContent = '💾 Simpan Slide';
                }
            }
        });
    }

    // Hero Carousel Click, Arrow, Touch Swipe, Keyboard, Hover Pause
    if (heroPrevBtn) {
        heroPrevBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            goToHeroSlide(currentHeroIndex - 1);
            startHeroAutoSlide();
        });
    }
    if (heroNextBtn) {
        heroNextBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            goToHeroSlide(currentHeroIndex + 1);
            startHeroAutoSlide();
        });
    }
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
                if (diffX < 0) goToHeroSlide(currentHeroIndex + 1);
                else goToHeroSlide(currentHeroIndex - 1);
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

    // Sync Admin session on load
    const syncSessionRole = async () => {
        try {
            const res = await fetch('/api/session');
            const data = await res.json();
            if (currentRole === 'admin' && !data.is_admin) {
                setRole('viewer', false);
            } else if (data.is_admin && currentRole !== 'admin') {
                setRole('admin', false);
            }
        } catch (err) {
            console.error('Gagal memeriksa sesi:', err);
        }
    };

    // Initial load from Backend APIs
    syncSessionRole();
    loadHeroSlides();
    loadLetters();
    loadTemplates();
    loadContacts();
    updateViewerNotice();
});
