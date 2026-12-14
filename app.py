import os
from datetime import datetime
from flask import Flask, render_template, request, jsonify, session, send_file
from werkzeug.utils import secure_filename
from werkzeug.security import check_password_hash
from database import query_db, init_db, get_setting, set_setting
from excel_utils import (
    build_recap_workbook,
    workbook_to_bytes,
    parse_recap_workbook,
    extract_leading_number,
)

# Initialize database automatically
init_db()

app = Flask(__name__)
app.secret_key = os.environ.get('SECRET_KEY', 'mekasur_super_secret_key_030405')

# Configure File Uploads
UPLOAD_FOLDER = os.path.join(app.root_path, 'static', 'uploads', 'templates')
HERO_UPLOAD_FOLDER = os.path.join(app.root_path, 'static', 'uploads', 'hero')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(HERO_UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['HERO_UPLOAD_FOLDER'] = HERO_UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16 MB max upload size
ALLOWED_EXTENSIONS = {'doc', 'docx', 'pdf', 'rtf', 'txt'}
ALLOWED_IMAGE_EXTENSIONS = {'png', 'jpg', 'jpeg', 'webp', 'gif'}

def allowed_file(filename, extensions=ALLOWED_EXTENSIONS):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in extensions

def _is_admin_session():
    return session.get('user_role') == 'admin'

def _remove_local_upload(url, prefix):
    if url and url.startswith(prefix):
        relative_path = url.lstrip('/')
        absolute_path = os.path.join(app.root_path, relative_path)
        if os.path.exists(absolute_path):
            try:
                os.remove(absolute_path)
            except Exception:
                pass

# ========================
# WEB ROUTING
# ========================
@app.route('/')
def index():
    return render_template('index.html')

# ========================
# AUTHENTICATION API
# ========================
@app.route('/api/login', methods=['POST'])
def api_login():
    data = request.get_json() or {}
    username = data.get('username')
    password = data.get('password')

    user = query_db("SELECT * FROM users WHERE username = ?", (username,), one=True)
    if user and check_password_hash(user['password'], password):
        session['user_role'] = 'admin'
        session['username'] = username
        return jsonify({"success": True, "role": "admin"})
    
    return jsonify({"success": False, "message": "Username atau Password salah!"}), 400

@app.route('/api/logout', methods=['POST'])
def api_logout():
    session.clear()
    return jsonify({"success": True})

@app.route('/api/session', methods=['GET'])
def api_session():
    return jsonify({
        "is_admin": _is_admin_session(),
        "username": session.get('username')
    })

# ========================
# HERO SLIDES API
# ========================
@app.route('/api/hero-slides', methods=['GET'])
def get_hero_slides():
    slides = query_db("SELECT * FROM hero_slides ORDER BY sort_order ASC, id ASC")
    return jsonify(slides)

@app.route('/api/hero-slides', methods=['POST'])
def create_hero_slide():
    if not _is_admin_session():
        return jsonify({"success": False, "message": "Akses ditolak! Silakan login sebagai Admin terlebih dahulu."}), 401

    eyebrow = (request.form.get('eyebrow') or '').strip()
    title = (request.form.get('title') or '').strip()
    highlight = (request.form.get('highlight') or '').strip()
    subtitle = (request.form.get('subtitle') or '').strip()
    image_file = request.files.get('image')
    image_url = (request.form.get('image_url') or '').strip()

    if not title:
        return jsonify({"success": False, "message": "Judul utama slide wajib diisi!"}), 400

    if image_file and image_file.filename:
        if not allowed_file(image_file.filename, ALLOWED_IMAGE_EXTENSIONS):
            return jsonify({"success": False, "message": "Format gambar harus PNG, JPG, JPEG, WEBP, atau GIF!"}), 400
        filename = secure_filename(image_file.filename)
        timestamp = datetime.now().strftime("%Y%m%d%H%M%S%f")
        unique_filename = f"{timestamp}_{filename}"
        file_path = os.path.join(app.config['HERO_UPLOAD_FOLDER'], unique_filename)
        image_file.save(file_path)
        image_url = f"/static/uploads/hero/{unique_filename}"
    elif not image_url:
        image_url = "/static/assets/hero/slide-1.jpg"

    max_row = query_db("SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM hero_slides", one=True)
    next_order = (max_row['max_order'] if max_row else 0) + 1

    new_id = query_db(
        "INSERT INTO hero_slides (eyebrow, title, highlight, subtitle, image_url, sort_order) VALUES (?, ?, ?, ?, ?, ?)",
        (eyebrow, title, highlight, subtitle, image_url, next_order),
        commit=True
    )
    return jsonify({"success": True, "id": new_id})

@app.route('/api/hero-slides/<int:slide_id>', methods=['PUT'])
def update_hero_slide(slide_id):
    if not _is_admin_session():
        return jsonify({"success": False, "message": "Akses ditolak! Silakan login sebagai Admin terlebih dahulu."}), 401

    existing = query_db("SELECT * FROM hero_slides WHERE id = ?", (slide_id,), one=True)
    if not existing:
        return jsonify({"success": False, "message": "Slide tidak ditemukan!"}), 404

    eyebrow = (request.form.get('eyebrow') or '').strip()
    title = (request.form.get('title') or '').strip()
    highlight = (request.form.get('highlight') or '').strip()
    subtitle = (request.form.get('subtitle') or '').strip()
    image_file = request.files.get('image')
    image_url_input = (request.form.get('image_url') or '').strip()

    if not title:
        return jsonify({"success": False, "message": "Judul utama slide wajib diisi!"}), 400

    new_image_url = existing['image_url']
    if image_file and image_file.filename:
        if not allowed_file(image_file.filename, ALLOWED_IMAGE_EXTENSIONS):
            return jsonify({"success": False, "message": "Format gambar harus PNG, JPG, JPEG, WEBP, atau GIF!"}), 400
        filename = secure_filename(image_file.filename)
        timestamp = datetime.now().strftime("%Y%m%d%H%M%S%f")
        unique_filename = f"{timestamp}_{filename}"
        file_path = os.path.join(app.config['HERO_UPLOAD_FOLDER'], unique_filename)
        image_file.save(file_path)
        new_image_url = f"/static/uploads/hero/{unique_filename}"
        _remove_local_upload(existing['image_url'], '/static/uploads/hero/')
    elif image_url_input:
        new_image_url = image_url_input

    query_db(
        "UPDATE hero_slides SET eyebrow = ?, title = ?, highlight = ?, subtitle = ?, image_url = ? WHERE id = ?",
        (eyebrow, title, highlight, subtitle, new_image_url, slide_id),
        commit=True
    )
    return jsonify({"success": True})

@app.route('/api/hero-slides/<int:slide_id>', methods=['DELETE'])
def delete_hero_slide(slide_id):
    if not _is_admin_session():
        return jsonify({"success": False, "message": "Akses ditolak! Silakan login sebagai Admin terlebih dahulu."}), 401

    existing = query_db("SELECT * FROM hero_slides WHERE id = ?", (slide_id,), one=True)
    if not existing:
        return jsonify({"success": False, "message": "Slide tidak ditemukan!"}), 404

    count_row = query_db("SELECT COUNT(id) AS total FROM hero_slides", one=True)
    if count_row and count_row['total'] <= 1:
        return jsonify({"success": False, "message": "Minimal harus ada 1 slide hero yang tampil!"}), 400

    _remove_local_upload(existing['image_url'], '/static/uploads/hero/')
    query_db("DELETE FROM hero_slides WHERE id = ?", (slide_id,), commit=True)
    return jsonify({"success": True})

@app.route('/api/hero-slides/reorder', methods=['POST'])
def reorder_hero_slides():
    if not _is_admin_session():
        return jsonify({"success": False, "message": "Akses ditolak! Silakan login sebagai Admin terlebih dahulu."}), 401

    data = request.get_json() or {}
    slide_ids = data.get('ids') or []
    for idx, sid in enumerate(slide_ids, start=1):
        query_db("UPDATE hero_slides SET sort_order = ? WHERE id = ?", (idx, sid), commit=True)
    return jsonify({"success": True})

# ========================
# LETTERS MANAGEMENT API
# ========================
@app.route('/api/letters', methods=['GET'])
def get_letters():
    letters = query_db("SELECT * FROM letters ORDER BY id DESC")
    return jsonify(letters)

def _compute_next_sequence_info():
    approved_rows = query_db(
        "SELECT nomor FROM letters WHERE status = 'approved' OR status IS NULL"
    )
    total_approved = len(approved_rows)
    max_prefix = max((extract_leading_number(r['nomor']) for r in approved_rows), default=0)
    try:
        min_setting = int(get_setting('min_next_letter_number', '1') or '1')
    except ValueError:
        min_setting = 1
    next_number = max(total_approved + 1, max_prefix + 1, min_setting)
    return {
        "next_number": next_number,
        "max_existing_number": max_prefix,
        "min_next_letter_number": min_setting,
        "total_approved": total_approved,
    }

def _build_next_letter_number(tanggal, lingkup, jenis, is_kepanitiaan, nama_kegiatan):
    """Generate the next unique official letter number in HIMAMEKA format."""
    count = _compute_next_sequence_info()["next_number"]

    date_obj = datetime.strptime(tanggal, "%Y-%m-%d")
    year = date_obj.year
    romawi_months = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"]
    romawi = romawi_months[date_obj.month - 1]

    panpel_part = ""
    if is_kepanitiaan and nama_kegiatan:
        cleaned_nama = "".join(nama_kegiatan.split())
        panpel_part = f"/Panpel{cleaned_nama}"

    while True:
        padded_count = str(count).zfill(3)
        nomor = f"{padded_count}/{lingkup}/{jenis}{panpel_part}/HIMAMEKA/KM-UTM/{romawi}/{year}"
        if not query_db("SELECT id FROM letters WHERE nomor = ?", (nomor,), one=True):
            return nomor
        count += 1

@app.route('/api/letters/next-number', methods=['GET'])
def get_next_letter_number_info():
    return jsonify(_compute_next_sequence_info())

@app.route('/api/letters/next-number', methods=['POST'])
def set_next_letter_number():
    if not _is_admin_session():
        return jsonify({"success": False, "message": "Akses ditolak! Silakan login sebagai Admin terlebih dahulu."}), 401
    data = request.get_json() or {}
    try:
        val = int(data.get('min_next_letter_number', 1))
    except (TypeError, ValueError):
        return jsonify({"success": False, "message": "Nomor urut awal harus berupa angka!"}), 400
    if val < 1:
        return jsonify({"success": False, "message": "Nomor urut awal minimal 1!"}), 400
    set_setting('min_next_letter_number', val)
    return jsonify({"success": True, **_compute_next_sequence_info()})

@app.route('/api/letters/export-excel', methods=['GET'])
def export_letters_excel():
    if not _is_admin_session():
        return jsonify({"success": False, "message": "Akses ditolak! Silakan login sebagai Admin terlebih dahulu."}), 401

    include_slots = request.args.get('template') == '1'
    letters = query_db("SELECT * FROM letters ORDER BY id ASC")
    wb = build_recap_workbook(
        existing_letters=letters,
        include_recovery_slots=include_slots,
        max_slot=225,
        recent_start=180,
    )
    buf = workbook_to_bytes(wb)
    filename = "rekap_surat_mekasur_001_225.xlsx" if include_slots else "rekap_surat_mekasur_export.xlsx"
    return send_file(
        buf,
        as_attachment=True,
        download_name=filename,
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )

@app.route('/api/letters/import-excel', methods=['POST'])
def import_letters_excel():
    if not _is_admin_session():
        return jsonify({"success": False, "message": "Akses ditolak! Silakan login sebagai Admin terlebih dahulu."}), 401

    file = request.files.get('file')
    if not file or not file.filename:
        return jsonify({"success": False, "message": "Pilih file Excel (.xlsx) terlebih dahulu!"}), 400
    if not file.filename.lower().endswith('.xlsx'):
        return jsonify({"success": False, "message": "Format file harus .xlsx!"}), 400

    try:
        parsed_rows, skipped = parse_recap_workbook(file.stream)
    except ValueError as ve:
        return jsonify({"success": False, "message": str(ve)}), 400
    except Exception as exc:
        return jsonify({"success": False, "message": f"Gagal membaca file Excel: {exc}"}), 400

    inserted = 0
    updated = 0
    for row in parsed_rows:
        existing = query_db("SELECT id FROM letters WHERE nomor = ?", (row["nomor"],), one=True)
        if existing:
            query_db(
                "UPDATE letters SET tanggal = ?, lingkup = ?, jenis = ?, isKepanitiaan = ?, namaKegiatan = ?, tujuan = ?, perihal = ?, status = ? WHERE id = ?",
                (
                    row["tanggal"],
                    row["lingkup"],
                    row["jenis"],
                    row["isKepanitiaan"],
                    row["namaKegiatan"],
                    row["tujuan"],
                    row["perihal"],
                    row["status"],
                    existing["id"],
                ),
                commit=True,
            )
            updated += 1
        else:
            query_db(
                "INSERT INTO letters (nomor, tanggal, lingkup, jenis, isKepanitiaan, namaKegiatan, tujuan, perihal, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    row["nomor"],
                    row["tanggal"],
                    row["lingkup"],
                    row["jenis"],
                    row["isKepanitiaan"],
                    row["namaKegiatan"],
                    row["tujuan"],
                    row["perihal"],
                    row["status"],
                ),
                commit=True,
            )
            inserted += 1

    return jsonify({
        "success": True,
        "inserted": inserted,
        "updated": updated,
        "skipped": skipped,
        **_compute_next_sequence_info(),
    })

@app.route('/api/letters', methods=['POST'])
def create_letter():
    data = request.get_json() or {}
    tanggal = data.get('tanggal')
    lingkup = data.get('lingkup')
    jenis = data.get('jenis')
    isKepanitiaan = bool(data.get('isKepanitiaan', False))
    namaKegiatan = (data.get('namaKegiatan') or '').strip()
    tujuan = (data.get('tujuan') or '').strip()
    perihal = (data.get('perihal') or '').strip()
    is_manual = bool(data.get('isManual', False))
    manual_nomor = (data.get('nomor') or '').strip()

    if not (tanggal and lingkup and jenis and tujuan and perihal):
        return jsonify({"success": False, "message": "Semua field wajib diisi!"}), 400

    # Admin menambahkan surat yang dibuat di luar sistem (langsung disetujui)
    if is_manual or manual_nomor:
        if not _is_admin_session():
            return jsonify({"success": False, "message": "Akses ditolak! Hanya Admin yang dapat menambahkan surat di luar sistem."}), 401
        if not manual_nomor:
            return jsonify({"success": False, "message": "Nomor surat wajib diisi!"}), 400
        if query_db("SELECT id FROM letters WHERE nomor = ?", (manual_nomor,), one=True):
            return jsonify({"success": False, "message": "Nomor surat tersebut sudah terdaftar di Rekap Surat!"}), 400

        query_db(
            "INSERT INTO letters (nomor, tanggal, lingkup, jenis, isKepanitiaan, namaKegiatan, tujuan, perihal, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (manual_nomor, tanggal, lingkup, jenis, 1 if isKepanitiaan else 0, namaKegiatan, tujuan, perihal, 'approved'),
            commit=True
        )
        return jsonify({"success": True, "status": "approved", "nomor": manual_nomor})

    # Pengajuan dari Viewer (menunggu persetujuan Admin)
    nomor = f"REQ-{datetime.now().strftime('%Y%m%d%H%M%S%f')}"
    query_db(
        "INSERT INTO letters (nomor, tanggal, lingkup, jenis, isKepanitiaan, namaKegiatan, tujuan, perihal, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (nomor, tanggal, lingkup, jenis, 1 if isKepanitiaan else 0, namaKegiatan, tujuan, perihal, 'pending'),
        commit=True
    )
    return jsonify({"success": True, "status": "pending", "nomor": nomor})

@app.route('/api/letters/<int:letter_id>/approve', methods=['POST', 'PUT'])
def approve_letter(letter_id):
    if not _is_admin_session():
        return jsonify({"success": False, "message": "Akses ditolak! Silakan login sebagai Admin terlebih dahulu."}), 401

    letter = query_db("SELECT * FROM letters WHERE id = ?", (letter_id,), one=True)
    if not letter:
        return jsonify({"success": False, "message": "Surat tidak ditemukan"}), 404

    nomor = _build_next_letter_number(
        letter['tanggal'],
        letter['lingkup'],
        letter['jenis'],
        bool(letter['isKepanitiaan']),
        letter['namaKegiatan'] or ''
    )

    query_db(
        "UPDATE letters SET nomor = ?, status = 'approved' WHERE id = ?",
        (nomor, letter_id),
        commit=True
    )
    return jsonify({"success": True, "nomor": nomor})

@app.route('/api/letters/<int:letter_id>/reject', methods=['POST', 'PUT'])
def reject_letter(letter_id):
    if not _is_admin_session():
        return jsonify({"success": False, "message": "Akses ditolak! Silakan login sebagai Admin terlebih dahulu."}), 401
    query_db("UPDATE letters SET status = 'rejected' WHERE id = ?", (letter_id,), commit=True)
    return jsonify({"success": True})

@app.route('/api/letters/<int:letter_id>', methods=['PUT'])
def update_letter(letter_id):
    data = request.get_json() or {}
    tanggal = data.get('tanggal')
    tujuan = data.get('tujuan')
    perihal = data.get('perihal')

    if not (tanggal and tujuan and perihal):
        return jsonify({"success": False, "message": "Semua field wajib diisi!"}), 400

    query_db(
        "UPDATE letters SET tanggal = ?, tujuan = ?, perihal = ? WHERE id = ?",
        (tanggal, tujuan, perihal, letter_id),
        commit=True
    )
    return jsonify({"success": True})

@app.route('/api/letters/<int:letter_id>', methods=['DELETE'])
def delete_letter(letter_id):
    query_db("DELETE FROM letters WHERE id = ?", (letter_id,), commit=True)
    return jsonify({"success": True})

# ========================
# TEMPLATES MANAGEMENT API
# ========================
@app.route('/api/templates', methods=['GET'])
def get_templates():
    templates = query_db("SELECT * FROM templates ORDER BY id DESC")
    return jsonify(templates)

@app.route('/api/templates', methods=['POST'])
def upload_template():
    nama = request.form.get('nama')
    desc = request.form.get('desc')
    file = request.files.get('file')

    if not (nama and desc and file):
        return jsonify({"success": False, "message": "Nama, Deskripsi, dan File wajib diisi!"}), 400

    if file and allowed_file(file.filename):
        filename = secure_filename(file.filename)
        # Add timestamp to avoid collisions
        timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
        unique_filename = f"{timestamp}_{filename}"
        
        file_path = os.path.join(app.config['UPLOAD_FOLDER'], unique_filename)
        file.save(file_path)

        url = f"/static/uploads/templates/{unique_filename}"
        query_db(
            "INSERT INTO templates (nama, `desc`, url, fileName, icon) VALUES (?, ?, ?, ?, ?)",
            (nama, desc, url, filename, "📁"),
            commit=True
        )
        return jsonify({"success": True})

    return jsonify({"success": False, "message": "Tipe file tidak diizinkan!"}), 400

@app.route('/api/templates/<int:template_id>', methods=['DELETE'])
def delete_template(template_id):
    tpl = query_db("SELECT * FROM templates WHERE id = ?", (template_id,), one=True)
    if not tpl:
        return jsonify({"success": False, "message": "Template tidak ditemukan!"}), 404

    # Remove physical file if it was custom uploaded
    if tpl['url'].startswith('/static/uploads/templates/'):
        relative_path = tpl['url'].lstrip('/')
        absolute_path = os.path.join(app.root_path, relative_path)
        if os.path.exists(absolute_path):
            try:
                os.remove(absolute_path)
            except Exception:
                pass # Fail silently if file is locked or missing

    query_db("DELETE FROM templates WHERE id = ?", (template_id,), commit=True)
    return jsonify({"success": True})

# ========================
# CONTACTS API
# ========================
@app.route('/api/contacts', methods=['GET'])
def get_contacts():
    contacts = query_db("SELECT * FROM contacts ORDER BY id ASC")
    return jsonify(contacts)

@app.route('/api/contacts', methods=['POST'])
def save_contacts():
    data = request.get_json() or []
    if len(data) < 2:
        return jsonify({"success": False, "message": "Harus mengisi minimal 2 kontak!"}), 400

    query_db("DELETE FROM contacts", commit=True)
    for c in data:
        name = c.get('name')
        phone = c.get('phone')
        query_db("INSERT INTO contacts (name, phone) VALUES (?, ?)", (name, phone), commit=True)

    return jsonify({"success": True})

if __name__ == '__main__':
    # Local Development server
    app.run(debug=True, port=5000)
