import re
from typing import Dict, List, Tuple
from pypdf import PdfReader
from docx import Document


SECTION_PATTERNS = {
    "contact": r"\b(contact|personal details|email|phone)\b",
    "summary": r"\b(summary|professional summary|profile|objective|about me)\b",
    "education": r"\b(education|academic|qualification|university|college)\b",
    "skills": r"\b(skills|technical skills|technologies|tools|competencies)\b",
    "experience": r"\b(experience|work experience|employment|professional experience|internship)\b",
    "projects": r"\b(projects|personal projects|academic projects)\b",
    "certifications": r"\b(certifications|certificates|licenses)\b",
    "achievements": r"\b(achievements|awards|accomplishments|honors)\b",
}

SECTION_LABELS = {
    "contact": "Contact Information",
    "summary": "Professional Summary",
    "education": "Education",
    "skills": "Skills",
    "experience": "Work Experience",
    "projects": "Projects",
    "certifications": "Certifications",
    "achievements": "Achievements",
}


def extract_text(file_path: str, file_type: str) -> str:
    file_type = file_type.lower()
    if file_type == "pdf":
        return _extract_pdf(file_path)
    if file_type in ("docx", "doc"):
        return _extract_docx(file_path)
    raise ValueError("Unsupported file type")


def _extract_pdf(file_path: str) -> str:
    reader = PdfReader(file_path)
    parts = []
    for page in reader.pages:
        text = page.extract_text() or ""
        parts.append(text)
    return _normalize_text("\n".join(parts))


def _extract_docx(file_path: str) -> str:
    doc = Document(file_path)
    parts = [p.text for p in doc.paragraphs]
    # also include tables
    for table in doc.tables:
        for row in table.rows:
            row_text = " ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
            if row_text:
                parts.append(row_text)
    return _normalize_text("\n".join(parts))


def _normalize_text(text: str) -> str:
    text = text.replace("\r", "\n")
    text = re.sub(r"\t", " ", text)
    text = re.sub(r"[ \u00a0]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def parse_resume(text: str) -> Dict:
    lines = [l.strip() for l in text.split("\n")]
    lines = [l for l in lines if l]
    sections = _split_sections(lines, text)
    contact = _extract_contact(text)
    skills = _extract_skills(sections.get("skills", ""))
    education = _extract_education(sections.get("education", ""))
    experience = _extract_experience(sections.get("experience", ""))
    projects = _extract_projects(sections.get("projects", ""))
    certifications = _extract_list_items(sections.get("certifications", ""))
    achievements = _extract_list_items(sections.get("achievements", ""))

    parsed = {
        "contact": contact,
        "summary": sections.get("summary", "").strip(),
        "education": education,
        "skills": skills,
        "experience": experience,
        "projects": projects,
        "certifications": certifications,
        "achievements": achievements,
        "sections_found": [k for k, v in sections.items() if v.strip()],
        "raw_section_text": sections,
    }
    return parsed


def _split_sections(lines: List[str], full_text: str) -> Dict[str, str]:
    # Find headings by matching known section patterns
    headings: List[Tuple[int, str]] = []
    for i, line in enumerate(lines):
        clean = line.strip().strip(":").lower()
        # Heuristic: short line that matches a section name
        if len(clean) <= 40:
            for key, pattern in SECTION_PATTERNS.items():
                if re.fullmatch(pattern, clean) or (re.search(pattern, clean) and len(clean.split()) <= 4):
                    headings.append((i, key))
                    break
    # Build sections
    sections: Dict[str, str] = {k: "" for k in SECTION_PATTERNS.keys()}
    if not headings:
        # Fallback: treat whole text as summary/other
        sections["summary"] = full_text
        return sections

    # content before first heading may contain contact
    preamble = "\n".join(lines[: headings[0][0]])
    sections["contact"] = preamble

    for idx, (line_idx, key) in enumerate(headings):
        start = line_idx + 1
        end = headings[idx + 1][0] if idx + 1 < len(headings) else len(lines)
        content = "\n".join(lines[start:end]).strip()
        if sections.get(key):
            sections[key] = sections[key] + "\n" + content
        else:
            sections[key] = content
    # If no explicit contact heading, keep preamble
    if not sections.get("contact"):
        sections["contact"] = preamble
    return sections


def _extract_contact(text: str) -> Dict:
    email = re.search(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", text)
    phone = re.search(r"(\+?\d[\d\s().-]{8,}\d)", text)
    linkedin = re.search(r"(linkedin\.com/in/[A-Za-z0-9_-]+)", text, re.I)
    github = re.search(r"(github\.com/[A-Za-z0-9_-]+)", text, re.I)
    # Name heuristic: first non-empty line that isn't an email/phone/url and is short
    name = ""
    for line in text.split("\n"):
        line = line.strip()
        if not line:
            continue
        if "@" in line or re.search(r"\d{5,}", line):
            continue
        if len(line.split()) <= 5 and len(line) <= 50 and not re.search(SECTION_PATTERNS["summary"], line.lower()):
            name = line
            break
    return {
        "name": name,
        "email": email.group(0) if email else "",
        "phone": phone.group(0).strip() if phone else "",
        "linkedin": linkedin.group(0) if linkedin else "",
        "github": github.group(0) if github else "",
    }


def _extract_skills(text: str) -> List[str]:
    if not text:
        return []
    # split by commas, bullets, pipes, newlines
    raw = re.split(r"[\n,|•·\-]+", text)
    skills = []
    for item in raw:
        item = item.strip(" :*-•\t")
        if not item:
            continue
        # skip long sentences
        if len(item.split()) > 6:
            # maybe "Languages: Python, Java"
            if ":" in item:
                item = item.split(":", 1)[1]
                for sub in re.split(r"[,|/]+", item):
                    sub = sub.strip()
                    if sub and len(sub.split()) <= 5:
                        skills.append(sub)
            continue
        skills.append(item)
    # dedupe preserve order
    seen = set()
    out = []
    for s in skills:
        k = s.lower()
        if k not in seen:
            seen.add(k)
            out.append(s)
    return out[:60]


def _extract_education(text: str) -> List[Dict]:
    if not text:
        return []
    entries = []
    # split by blank-ish lines or year patterns
    chunks = re.split(r"\n(?=[A-Z])", text)
    for chunk in chunks:
        chunk = chunk.strip()
        if len(chunk) < 4:
            continue
        year = re.search(r"(20\d{2}|19\d{2})(\s*[-–]\s*(20\d{2}|19\d{2}|Present|Current))?", chunk, re.I)
        degree = ""
        degree_match = re.search(r"\b(B\.?Tech|B\.?E\.?|M\.?Tech|M\.?S\.?|M\.?B\.?A|B\.?Sc|M\.?Sc|Bachelor|Master|Ph\.?D|Diploma|Associate)\b[^,\n]*", chunk, re.I)
        if degree_match:
            degree = degree_match.group(0).strip()
        entries.append({
            "institution": chunk.split("\n")[0][:120],
            "degree": degree,
            "year": year.group(0) if year else "",
            "details": chunk[:300],
        })
    return entries[:10]


def _extract_experience(text: str) -> List[Dict]:
    return _extract_timeline_entries(text)


def _extract_projects(text: str) -> List[Dict]:
    if not text:
        return []
    # split on blank lines or bullet-start project names
    blocks = re.split(r"\n\n+|\n(?=[A-Z][A-Za-z0-9 ]{2,40}\n)|\n(?=Project\s*:)", text)
    projects = []
    for block in blocks:
        block = block.strip()
        if len(block) < 5:
            continue
        lines = [l.strip(" -*•") for l in block.split("\n") if l.strip()]
        if not lines:
            continue
        name = lines[0][:100]
        desc = " ".join(lines[1:])[:500] if len(lines) > 1 else (lines[0][:500] if len(lines[0]) > 100 else "")
        tech = []
        tech_match = re.search(r"(?:Technologies|Tech Stack|Tools|Stack)\s*[:\-]\s*(.+)", block, re.I)
        if tech_match:
            tech = [t.strip() for t in re.split(r"[,|]", tech_match.group(1)) if t.strip()]
        projects.append({"name": name, "description": desc, "technologies": tech, "raw": block[:600]})
    return projects[:15]


def _extract_timeline_entries(text: str) -> List[Dict]:
    if not text:
        return []
    blocks = re.split(r"\n\n+", text)
    entries = []
    for block in blocks:
        block = block.strip()
        if len(block) < 5:
            continue
        lines = [l.strip() for l in block.split("\n") if l.strip()]
        year = re.search(r"(20\d{2}|19\d{2})(\s*[-–]\s*(20\d{2}|19\d{2}|Present|Current))?", block, re.I)
        entries.append({
            "title": lines[0][:120],
            "organization": lines[1][:120] if len(lines) > 1 else "",
            "duration": year.group(0) if year else "",
            "details": [l.strip(" -*•") for l in lines[1:]][:8],
            "raw": block[:600],
        })
    # if parsing produced one giant block, try line-based
    if len(entries) <= 1 and len(text) > 200:
        lines = [l.strip(" -*•") for l in text.split("\n") if l.strip()]
        entries = []
        current = None
        for line in lines:
            year = re.search(r"(20\d{2}|19\d{2})", line)
            if year and len(line) < 120:
                if current:
                    entries.append(current)
                current = {"title": line[:120], "organization": "", "duration": year.group(0), "details": [], "raw": line}
            elif current:
                current["details"].append(line[:200])
                current["raw"] += "\n" + line
            else:
                current = {"title": line[:120], "organization": "", "duration": "", "details": [], "raw": line}
        if current:
            entries.append(current)
    return entries[:15]


def _extract_list_items(text: str) -> List[str]:
    if not text:
        return []
    items = []
    for line in re.split(r"\n|•|·|\|", text):
        line = line.strip(" -*•\t")
        if line:
            items.append(line[:200])
    # dedupe
    seen = set()
    out = []
    for it in items:
        k = it.lower()
        if k not in seen:
            seen.add(k)
            out.append(it)
    return out[:20]


def build_sections_from_parsed(parsed: Dict) -> List[Dict]:
    """Convert parsed structure into editable section records."""
    sections = []
    order = 0
    def add(key, label, content):
        nonlocal order
        sections.append({"key": key, "label": label, "content": content.strip(), "order_index": order})
        order += 1

    c = parsed.get("contact", {})
    contact_lines = []
    if c.get("name"): contact_lines.append(c["name"])
    if c.get("email"): contact_lines.append(c["email"])
    if c.get("phone"): contact_lines.append(c["phone"])
    if c.get("linkedin"): contact_lines.append(c["linkedin"])
    if c.get("github"): contact_lines.append(c["github"])
    add("contact", "Contact Information", "\n".join(contact_lines))

    add("summary", "Professional Summary", parsed.get("summary", ""))
    # education
    edu_lines = []
    for e in parsed.get("education", []):
        edu_lines.append(e.get("details") or f"{e.get('degree','')} - {e.get('institution','')} {e.get('year','')}".strip())
    add("education", "Education", "\n".join(edu_lines))

    add("skills", "Skills", ", ".join(parsed.get("skills", [])))

    exp_lines = []
    for e in parsed.get("experience", []):
        block = e.get("title", "")
        if e.get("organization"):
            block += f" | {e['organization']}"
        if e.get("duration"):
            block += f" ({e['duration']})"
        for d in e.get("details", []):
            block += f"\n- {d}"
        exp_lines.append(block)
    add("experience", "Work Experience", "\n\n".join(exp_lines))

    proj_lines = []
    for p in parsed.get("projects", []):
        block = p.get("name", "Project")
        if p.get("description"):
            block += f"\n{p['description']}"
        if p.get("technologies"):
            block += f"\nTechnologies: {', '.join(p['technologies'])}"
        proj_lines.append(block)
    add("projects", "Projects", "\n\n".join(proj_lines))

    add("certifications", "Certifications", "\n".join(parsed.get("certifications", [])))
    add("achievements", "Achievements", "\n".join(parsed.get("achievements", [])))
    return sections
