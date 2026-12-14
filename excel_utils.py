import re
from datetime import date, datetime
from io import BytesIO
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

LINGKUP_CODES = [
    ("A", "Internal (Pengurus / Demisioner)"),
    ("B", "Eksternal (Ormawa FT)"),
    ("C", "Pimpinan Fakultas Teknik (Dekan / Wadek / TU FT)"),
    ("D", "Eksternal Fakultas / Universitas"),
]

JENIS_CODES = [
    ("SK", "Surat Keputusan"),
    ("SU", "Surat Undangan"),
    ("SPm", "Surat Permohonan"),
    ("SPb", "Surat Pemberitahuan"),
    ("SPj", "Surat Peminjaman"),
    ("SPn", "Surat Pernyataan"),
    ("SM", "Surat Mandat"),
    ("ST", "Surat Tugas"),
    ("SKet", "Surat Keterangan"),
    ("SR", "Surat Rekomendasi"),
    ("SB", "Surat Balasan"),
]

HEADERS = [
    "No_Urut",
    "Nomor_Surat",
    "Tanggal",
    "Lingkup",
    "Jenis",
    "Kepanitiaan",
    "Nama_Kegiatan",
    "Tujuan",
    "Perihal",
    "Status",
]


def extract_leading_number(nomor):
    """Extract leading integer prefix from a letter number like '180/A/SK/...'."""
    if not nomor:
        return 0
    m = re.match(r"^\s*(\d+)\s*/", str(nomor))
    return int(m.group(1)) if m else 0


def _normalize_date_value(val):
    if val is None or val == "":
        return ""
    if isinstance(val, datetime):
        return val.strftime("%Y-%m-%d")
    if isinstance(val, date):
        return val.strftime("%Y-%m-%d")
    s = str(val).strip()
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%Y/%m/%d"):
        try:
            return datetime.strptime(s, fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return s


def _style_sheet_common(ws, col_widths):
    thin = Side(style="thin", color="000000")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    for col_idx, width in enumerate(col_widths, start=1):
        ws.column_dimensions[get_column_letter(col_idx)].width = width
    return border


def build_recap_workbook(existing_letters=None, include_recovery_slots=False, max_slot=225, recent_start=180):
    """Build an openpyxl Workbook for MEKASUR letter recap or recovery list."""
    wb = Workbook()
    ws = wb.active
    ws.title = "Rekap_Surat"

    header_fill = PatternFill("solid", fgColor="00539C")
    header_font = Font(bold=True, color="FFFFFF", size=11)
    old_fill = PatternFill("solid", fgColor="FFF8DB")
    recent_fill = PatternFill("solid", fgColor="E8F3FF")
    white_fill = PatternFill("solid", fgColor="FFFFFF")
    thin = Side(style="thin", color="333333")
    cell_border = Border(left=thin, right=thin, top=thin, bottom=thin)

    # Header row
    ws.append(HEADERS)
    for col_idx in range(1, len(HEADERS) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = cell_border
    ws.row_dimensions[1].height = 26
    ws.freeze_panes = "A2"

    existing_letters = existing_letters or []

    if include_recovery_slots:
        by_seq = {}
        unnumbered = []
        for ltr in existing_letters:
            seq = extract_leading_number(ltr.get("nomor"))
            if 1 <= seq <= max_slot and seq not in by_seq:
                by_seq[seq] = ltr
            else:
                unnumbered.append(ltr)

        for seq in range(1, max_slot + 1):
            ltr = by_seq.get(seq)
            if ltr:
                row_vals = [
                    str(seq).zfill(3),
                    ltr.get("nomor", ""),
                    ltr.get("tanggal", ""),
                    ltr.get("lingkup", ""),
                    ltr.get("jenis", ""),
                    "Ya" if ltr.get("isKepanitiaan") else "Tidak",
                    ltr.get("namaKegiatan") or "",
                    ltr.get("tujuan", ""),
                    ltr.get("perihal", ""),
                    ltr.get("status") or "approved",
                ]
            else:
                row_vals = [
                    str(seq).zfill(3),
                    "",
                    "",
                    "",
                    "",
                    "Tidak",
                    "",
                    "",
                    "",
                    "approved",
                ]
            ws.append(row_vals)
            r_idx = ws.max_row
            row_fill = recent_fill if seq >= recent_start else old_fill
            for c_idx in range(1, len(HEADERS) + 1):
                c = ws.cell(row=r_idx, column=c_idx)
                c.fill = row_fill
                c.border = cell_border
                c.alignment = Alignment(
                    horizontal="center" if c_idx in (1, 3, 4, 5, 6, 10) else "left",
                    vertical="center",
                )

        for ltr in unnumbered:
            seq = extract_leading_number(ltr.get("nomor"))
            ws.append([
                str(seq).zfill(3) if seq else "-",
                ltr.get("nomor", ""),
                ltr.get("tanggal", ""),
                ltr.get("lingkup", ""),
                ltr.get("jenis", ""),
                "Ya" if ltr.get("isKepanitiaan") else "Tidak",
                ltr.get("namaKegiatan") or "",
                ltr.get("tujuan", ""),
                ltr.get("perihal", ""),
                ltr.get("status") or "approved",
            ])
            r_idx = ws.max_row
            for c_idx in range(1, len(HEADERS) + 1):
                c = ws.cell(row=r_idx, column=c_idx)
                c.fill = white_fill
                c.border = cell_border
    else:
        for idx, ltr in enumerate(existing_letters, start=1):
            seq = extract_leading_number(ltr.get("nomor"))
            ws.append([
                str(seq).zfill(3) if seq else str(idx).zfill(3),
                ltr.get("nomor", ""),
                ltr.get("tanggal", ""),
                ltr.get("lingkup", ""),
                ltr.get("jenis", ""),
                "Ya" if ltr.get("isKepanitiaan") else "Tidak",
                ltr.get("namaKegiatan") or "",
                ltr.get("tujuan", ""),
                ltr.get("perihal", ""),
                ltr.get("status") or "approved",
            ])
            r_idx = ws.max_row
            for c_idx in range(1, len(HEADERS) + 1):
                c = ws.cell(row=r_idx, column=c_idx)
                c.fill = white_fill
                c.border = cell_border
                c.alignment = Alignment(
                    horizontal="center" if c_idx in (1, 3, 4, 5, 6, 10) else "left",
                    vertical="center",
                )

    _style_sheet_common(ws, [10, 38, 14, 10, 10, 14, 24, 28, 36, 12])

    # Dropdown validations for easy editing in Excel
    max_val_row = max(ws.max_row + 50, 300)
    dv_lingkup = DataValidation(type="list", formula1='"A,B,C,D"', allow_blank=True)
    dv_jenis = DataValidation(
        type="list",
        formula1='"{}"'.format(",".join(code for code, _ in JENIS_CODES)),
        allow_blank=True,
    )
    dv_panitia = DataValidation(type="list", formula1='"Ya,Tidak"', allow_blank=True)
    dv_status = DataValidation(type="list", formula1='"approved,pending,rejected"', allow_blank=True)
    ws.add_data_validation(dv_lingkup)
    ws.add_data_validation(dv_jenis)
    ws.add_data_validation(dv_panitia)
    ws.add_data_validation(dv_status)
    dv_lingkup.add(f"D2:D{max_val_row}")
    dv_jenis.add(f"E2:E{max_val_row}")
    dv_panitia.add(f"F2:F{max_val_row}")
    dv_status.add(f"J2:J{max_val_row}")

    # Guide Sheet
    guide = wb.create_sheet("Panduan_Kode")
    guide.append(["PANDUAN PENGISIAN REKAP SURAT MEKASUR"])
    guide["A1"].font = Font(bold=True, size=13, color="00539C")
    guide.append([])
    guide.append(["Warna Baris di Sheet Rekap_Surat:"])
    guide.append(["Kuning Muda (001 - 179)", "Slot arsip lama — isi jika file surat lama masih ditemukan. Baris kosong otomatis dilewati saat import."])
    guide.append(["Biru Muda (180 - 225)", "Slot surat terbaru — silakan isi data surat Anda dari nomor 180 ke atas, lalu Import Excel di menu Admin."])
    guide.append([])
    guide.append(["Format Nomor Baku:", "XXX/[Lingkup]/[Jenis]/[PanpelNamaKegiatan]/HIMAMEKA/KM-UTM/[BulanRomawi]/[Tahun]"])
    guide.append(["Contoh:", "180/A/SU/PanpelLombaRobotik/HIMAMEKA/KM-UTM/XI/2026"])
    guide.append(["Format Tanggal:", "YYYY-MM-DD (misal: 2026-11-15)"])
    guide.append([])
    guide.append(["Kode Lingkup", "Keterangan"])
    for code, desc in LINGKUP_CODES:
        guide.append([code, desc])
    guide.append([])
    guide.append(["Kode Jenis", "Keterangan"])
    for code, desc in JENIS_CODES:
        guide.append([code, desc])
    _style_sheet_common(guide, [26, 72])

    return wb


def workbook_to_bytes(wb):
    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)
    return buf


def parse_recap_workbook(file_stream):
    """Parse uploaded Excel file into normalized letter dicts; skips incomplete rows."""
    if not hasattr(file_stream, "seekable"):
        file_stream = BytesIO(file_stream.read())
    wb = load_workbook(file_stream, data_only=True)
    ws = wb["Rekap_Surat"] if "Rekap_Surat" in wb.sheetnames else wb.active

    rows = list(ws.iter_rows(values_only=True))
    if not rows:
        return [], 0

    raw_headers = [str(h or "").strip().lower() for h in rows[0]]
    col_map = {}
    aliases = {
        "nomor": {"nomor_surat", "nomor surat", "no. surat", "no surat", "nomor"},
        "tanggal": {"tanggal", "tanggal surat", "tgl"},
        "lingkup": {"lingkup", "lingkup surat"},
        "jenis": {"jenis", "jenis surat"},
        "kepanitiaan": {"kepanitiaan", "is_kepanitiaan", "iskepanitiaan"},
        "namaKegiatan": {"nama_kegiatan", "nama kegiatan", "namakegiatan", "kegiatan"},
        "tujuan": {"tujuan", "tujuan surat"},
        "perihal": {"perihal"},
        "status": {"status"},
    }
    for key, names in aliases.items():
        for idx, hdr in enumerate(raw_headers):
            if hdr in names:
                col_map[key] = idx
                break

    if "nomor" not in col_map or "tujuan" not in col_map or "perihal" not in col_map:
        raise ValueError("Format kolom Excel tidak sesuai! Pastikan header minimal memiliki Nomor_Surat, Tanggal, Tujuan, dan Perihal.")

    parsed = []
    skipped = 0

    for row in rows[1:]:
        def get_col(k, default=""):
            idx = col_map.get(k)
            if idx is None or idx >= len(row):
                return default
            val = row[idx]
            return "" if val is None else val

        nomor = str(get_col("nomor")).strip()
        tanggal = _normalize_date_value(get_col("tanggal"))
        lingkup = str(get_col("lingkup")).strip() or "A"
        jenis = str(get_col("jenis")).strip() or "SK"
        kep_raw = str(get_col("kepanitiaan")).strip().lower()
        is_kepanitiaan = 1 if kep_raw in ("ya", "yes", "1", "true", "✓") else 0
        nama_kegiatan = str(get_col("namaKegiatan")).strip()
        tujuan = str(get_col("tujuan")).strip()
        perihal = str(get_col("perihal")).strip()
        status = str(get_col("status")).strip().lower() or "approved"
        if status not in ("approved", "pending", "rejected"):
            status = "approved"

        # Skip blank template/placeholder rows
        if not (nomor and tanggal and tujuan and perihal):
            skipped += 1
            continue

        parsed.append({
            "nomor": nomor,
            "tanggal": tanggal,
            "lingkup": lingkup,
            "jenis": jenis,
            "isKepanitiaan": is_kepanitiaan,
            "namaKegiatan": nama_kegiatan,
            "tujuan": tujuan,
            "perihal": perihal,
            "status": status,
        })

    return parsed, skipped
