from reportlab.lib import colors
import os
import re
from typing import Dict, List


TEMPLATES = {
    "classic": {
        "font": "Helvetica",
        "font_bold": "Helvetica-Bold",
        "accent": colors.HexColor("#1f2937"),
        "heading_color": colors.HexColor("#111827"),
        "body_size": 9.5,
        "heading_size": 11,
        "name_size": 18,
    },
    "modern": {
        "font": "Helvetica",
        "font_bold": "Helvetica-Bold",
        "accent": colors.HexColor("#0f766e"),
        "heading_color": colors.HexColor("#0f766e"),
        "body_size": 9.5,
        "heading_size": 11,
        "name_size": 18,
    },
    "minimal": {
        "font": "Times-Roman",
        "font_bold": "Times-Bold",
        "accent": colors.HexColor("#374151"),
        "heading_color": colors.HexColor("#111827"),
        "body_size": 10,
        "heading_size": 11,
        "name_size": 17,
    },
}


def generate_resume_pdf(sections: List[Dict], output_path: str, template: str = "classic", title: str = "Resume") -> str:
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.enums import TA_CENTER
    from reportlab.lib import colors
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, ListFlowable, ListItem
    from reportlab.lib.units import inch

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    t = TEMPLATES.get(template, TEMPLATES["classic"])

    doc = SimpleDocTemplate(
        output_path,
        pagesize=A4,
        leftMargin=0.6 * inch,
        rightMargin=0.6 * inch,
        topMargin=0.55 * inch,
        bottomMargin=0.5 * inch,
        title=title,
    )

    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(name="Name", fontName=t["font_bold"], fontSize=t["name_size"], leading=22, alignment=TA_CENTER, spaceAfter=6, textColor=t["heading_color"]))
    styles.add(ParagraphStyle(name="ContactLine", fontName=t["font"], fontSize=9, leading=12, alignment=TA_CENTER, spaceAfter=10, textColor=colors.HexColor("#374151")))
    styles.add(ParagraphStyle(name="SectionHead", fontName=t["font_bold"], fontSize=t["heading_size"], leading=14, spaceBefore=6, spaceAfter=4, textColor=t["heading_color"], textTransform="uppercase"))
    styles.add(ParagraphStyle(name="BodySmall", fontName=t["font"], fontSize=t["body_size"], leading=13, spaceAfter=3, textColor=colors.HexColor("#1f2937")))
    styles.add(ParagraphStyle(name="BulletItem", fontName=t["font"], fontSize=t["body_size"], leading=13, textColor=colors.HexColor("#1f2937")))

    story = []

    # Extract contact/name
    contact_section = next((s for s in sections if s.get("key") == "contact"), None)
    name = title
    contact_line = ""
    if contact_section:
        lines = [l.strip() for l in (contact_section.get("content") or "").split("\n") if l.strip()]
        if lines:
            name = lines[0]
            contact_line = " | ".join(lines[1:]) if len(lines) > 1 else ""

    story.append(Paragraph(_esc(name), styles["Name"]))
    if contact_line:
        story.append(Paragraph(_esc(contact_line), styles["ContactLine"]))
    else:
        story.append(Spacer(1, 0.05 * inch))

    # divider line
    story.append(Paragraph("<para backColor='#d1d5db' spaceBefore='0' spaceAfter='6'><font size='1'>&nbsp;</font></para>", styles["BodySmall"]))

    for section in sections:
        key = section.get("key")
        if key == "contact":
            continue
        content = (section.get("content") or "").strip()
        if not content:
            continue
        label = section.get("label") or key.title()
        story.append(Paragraph(_esc(label.upper()), styles["SectionHead"]))
        story.append(_section_rule())

        # Render bullets or paragraphs
        lines = [l.rstrip() for l in content.split("\n")]
        # group into bullets and paragraphs
        bullets = []
        para_buf = []
        def flush_para():
            nonlocal para_buf
            if para_buf:
                text = " ".join(p.strip() for p in para_buf if p.strip()).strip()
                if text:
                    story.append(Paragraph(_esc(text), styles["BodySmall"]))
                para_buf = []
        def flush_bullets():
            nonlocal bullets
            if bullets:
                items = [ListItem(Paragraph(_esc(b), styles["BulletItem"]), leftIndent=10) for b in bullets]
                story.append(ListFlowable(items, bulletType='bullet', leftIndent=6, bulletFontSize=6, spaceBefore=0, spaceAfter=4))
                bullets = []

        for line in lines:
            stripped = line.strip()
            if not stripped:
                flush_bullets()
                flush_para()
                continue
            if stripped.startswith(("-", "*", "•")):
                flush_para()
                bullets.append(stripped.lstrip("-*• ").strip())
            elif re_match_bullet_number(stripped):
                flush_para()
                bullets.append(re_match_bullet_number(stripped))
            else:
                flush_bullets()
                # if short line looks like a subheading (e.g. role title)
                if len(stripped) < 90 and (":" in stripped or " - " in stripped or re.search(r"\b(19|20)\d{2}\b", stripped)):
                    flush_para()
                    story.append(Paragraph(f"<b>{_esc(stripped)}</b>", styles["BodySmall"]))
                else:
                    para_buf.append(stripped)
        flush_bullets()
        flush_para()
        story.append(Spacer(1, 0.04 * inch))

    doc.build(story)
    return output_path


def _esc(text: str) -> str:
    return (text
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;"))


def re_match_bullet_number(line: str):
    import re
    m = re.match(r"^\d+[\).]\s+(.*)", line)
    return m.group(1).strip() if m else None


def _section_rule():
    from reportlab.platypus import Table, TableStyle
    t = Table([[""]], colWidths=[6.9 * inch])
    t.setStyle(TableStyle([
        ("LINEBELOW", (0,0), (-1,-1), 0.6, colors.HexColor("#d1d5db")),
        ("TOPPADDING", (0,0), (-1,-1), 0),
        ("BOTTOMPADDING", (0,0), (-1,-1), 2),
    ]))
    return t
