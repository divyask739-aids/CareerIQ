import re
from typing import Dict, List


REQUIRED_HEADINGS = ["education", "skills", "experience", "projects"]
OPTIONAL_HEADINGS = ["summary", "certifications", "achievements", "contact"]


def analyze_ats(parsed: Dict, raw_text: str) -> Dict:
    sections_found = [s.lower() for s in parsed.get("sections_found", [])]
    raw_lower = raw_text.lower()

    # Structure score
    found_required = [h for h in REQUIRED_HEADINGS if h in sections_found or h in raw_lower]
    structure_score = int(len(found_required) / len(REQUIRED_HEADINGS) * 100)

    # Heading clarity
    heading_score = 100 if len(sections_found) >= 4 else int(len(sections_found) / 4 * 100)

    # Contact parseability
    contact = parsed.get("contact", {})
    contact_bits = [bool(contact.get("email")), bool(contact.get("phone")), bool(contact.get("name"))]
    contact_score = int(sum(contact_bits) / 3 * 100)

    # Formatting consistency (heuristics)
    has_bullets = bool(re.search(r"(^|\n)\s*[-•*]\s+", raw_text))
    has_dates = bool(re.search(r"\b(20\d{2}|19\d{2})\b", raw_text))
    long_lines = [l for l in raw_text.split("\n") if len(l) > 180]
    formatting_score = 50
    formatting_score += 20 if has_bullets else 0
    formatting_score += 15 if has_dates else 0
    formatting_score -= min(20, len(long_lines) * 2)
    formatting_score = max(0, min(100, formatting_score))

    # Readability (based on average sentence/line length)
    lines = [l.strip() for l in raw_text.split("\n") if l.strip()]
    words = raw_text.split()
    avg_line_words = (len(words) / max(len(lines), 1))
    if 6 <= avg_line_words <= 22:
        readability_score = 90
    elif 3 <= avg_line_words < 6 or 22 < avg_line_words <= 30:
        readability_score = 70
    else:
        readability_score = 50

    # Keyword richness (simple: unique meaningful tokens)
    tokens = re.findall(r"[A-Za-z][A-Za-z+#.]{1,}", raw_text.lower())
    stop = {"and","the","for","with","from","that","this","have","was","were","are","you","your","our","inc","ltd"}
    meaningful = [t for t in tokens if t not in stop and len(t) > 2]
    unique_ratio = len(set(meaningful)) / max(len(meaningful), 1)
    keyword_score = int(min(100, 50 + unique_ratio * 50))

    overall = int(round(
        structure_score * 0.30 +
        contact_score * 0.15 +
        formatting_score * 0.20 +
        readability_score * 0.15 +
        heading_score * 0.10 +
        keyword_score * 0.10
    ))

    issues = []
    passes = []
    if structure_score == 100:
        passes.append("All key sections (Education, Skills, Experience, Projects) were detected.")
    else:
        missing = [h for h in REQUIRED_HEADINGS if h not in found_required]
        issues.append(f"Missing or not clearly labeled sections: {', '.join(missing)}.")
    if contact.get("email"):
        passes.append("Email address detected (machine-readable).")
    else:
        issues.append("No email address detected.")
    if contact.get("phone"):
        passes.append("Phone number detected.")
    else:
        issues.append("No phone number detected.")
    if has_bullets:
        passes.append("Bullet points detected, which helps readability and parsing.")
    else:
        issues.append("No bullet points detected; use bullets for responsibilities and achievements.")
    if long_lines:
        issues.append(f"{len(long_lines)} very long line(s) detected; break them into shorter bullets.")
    else:
        passes.append("Line lengths look reasonable.")

    return {
        "overall_ats_score": overall,
        "note": "This is a heuristic ATS-compatibility assessment based on structure, parseability, and formatting signals. It does not guarantee that any specific ATS will select this resume.",
        "categories": {
            "structure": {"score": structure_score, "detail": "Checks for presence of key sections."},
            "headings": {"score": heading_score, "detail": "Checks whether standard section headings were detected."},
            "contact_parseability": {"score": contact_score, "detail": "Checks whether name, email, and phone are detectable."},
            "formatting": {"score": formatting_score, "detail": "Checks bullets, dates, and overly long lines."},
            "readability": {"score": readability_score, "detail": "Checks average line length as a proxy for scannability."},
            "keyword_richness": {"score": keyword_score, "detail": "Checks diversity of meaningful terms (heuristic, not job-specific)."},
        },
        "passes": passes,
        "issues": issues,
        "recommendations": _ats_recommendations(issues, parsed),
    }


def _ats_recommendations(issues: List[str], parsed: Dict) -> List[str]:
    recs = []
    if any("Missing" in i for i in issues):
        recs.append("Use standard section headings: Summary, Education, Skills, Experience, Projects, Certifications.")
    if any("email" in i.lower() for i in issues):
        recs.append("Add a professional email address at the top of the resume.")
    if any("phone" in i.lower() for i in issues):
        recs.append("Add a phone number with country code.")
    if any("bullet" in i.lower() for i in issues):
        recs.append("Use simple bullet points ('-') for achievements and responsibilities.")
    if not recs:
        recs.append("Keep formatting simple: standard headings, consistent dates, and no complex tables/graphics.")
    recs.append("Avoid placing critical information inside images or multi-column layouts that some ATS parsers struggle with.")
    return recs[:6]
