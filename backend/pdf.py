from io import BytesIO
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer

from storage.models import AttendanceRecord, AttendanceSession


def generate_attendance_pdf(session: AttendanceSession, records: list[AttendanceRecord]) -> bytes:
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=20 * mm, bottomMargin=20 * mm)
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("Title", parent=styles["Heading1"], fontSize=18, spaceAfter=6)
    heading_style = ParagraphStyle("Heading", parent=styles["Heading2"], fontSize=14, spaceAfter=4)
    roll_style = ParagraphStyle("Roll", parent=styles["Normal"], fontSize=14, fontName="Helvetica-Bold")
    normal = styles["Normal"]
    small = ParagraphStyle("Small", parent=styles["Normal"], fontSize=9, textColor=colors.grey)

    elements = []
    elements.append(Paragraph("AttendSync", title_style))
    elements.append(Paragraph("ATTENDANCE REPORT", heading_style))
    elements.append(Spacer(1, 6))

    date_str = session.started_at.strftime("%d %b %Y")
    start_time = session.started_at.strftime("%I:%M:%S %p")
    end_time = session.expires_at.strftime("%I:%M:%S %p")

    meta = [
        f"<b>Subject:</b> {session.subject_name}",
        f"<b>Teacher:</b> {session.teacher_name}",
        f"<b>Class:</b> {session.class_name}",
        f"<b>Division:</b> {session.division}",
        f"<b>Branch:</b> {session.branch}",
        f"<b>Semester:</b> {session.semester}",
        f"<b>Date:</b> {date_str}",
        f"<b>Session:</b> {start_time} – {end_time}",
        f"<b>Total Present:</b> {len(records)}",
    ]
    for line in meta:
        elements.append(Paragraph(line, normal))
    elements.append(Spacer(1, 12))

    if not records:
        elements.append(Paragraph("No attendance records.", normal))
    else:
        sorted_records = sorted(records, key=lambda r: r.roll_number)
        for rec in sorted_records:
            elements.append(Paragraph(rec.roll_number, roll_style))
            elements.append(Paragraph(f"Enrollment: {rec.enrollment_number}", normal))
            elements.append(Paragraph(rec.student_name, normal))
            elements.append(Paragraph(
                f"{rec.class_name} • {rec.division} • {rec.marked_at.strftime('%I:%M:%S %p')}",
                small,
            ))
            elements.append(Spacer(1, 8))

    doc.build(elements)
    return buffer.getvalue()
