import re
from typing import Dict, List

# Small built-in misspelling list (heuristic, not a full dictionary)
COMMON_MISSPELLINGS = {
    "recieve": "receive", "acheive": "achieve", "acheivement": "achievement", "teh": "the",
    "experiance": "experience", "managment": "management", "responsiblity": "responsibility",
    "enviroment": "environment", "developement": "development", "proffesional": "professional",
    "communcation": "communication", "collabration": "collaboration", "definately": "definitely",
    "seperated": "separated", "occured": "occurred", "sucessful": "successful", "sucessfully": "successfully",
}

VAGUE_PHRASES = [
    "responsible for", "worked on", "helped with", "involved in", "many things",
    "various tasks", "hardworking", "team player", "go-getter", "self-motivated"
]


def check_quality(raw_text: str, parsed: Dict) -> List[Dict]:
    issues: List[Dict] = []
    lower = raw_text.lower()

    # Spelling
    for wrong, right in COMMON_MISSPELLINGS.items():
        if re.search(rf"\b{re.escape(wrong)}\b", lower):
            issues.append({
                "type": "spelling",
                "severity": "medium",
                "message": f"Possible misspelling: '{wrong}'.",
                "suggestion": f"Consider using '{right}'.",
                "evidence": wrong,
            })

    # Repeated words
    for m in re.finditer(r"\b([A-Za-z]{3,})\s+\1\b", lower):
        issues.append({
            "type": "repetition",
            "severity": "low",
            "message": f"Repeated word detected: '{m.group(1)} {m.group(1)}'.",
            "suggestion": "Remove the duplicate word.",
            "evidence": m.group(0),
        })

    # Vague statements
    for phrase in VAGUE_PHRASES:
        if phrase in lower:
            issues.append({
                "type": "vague",
                "severity": "medium",
                "message": f"Vague phrase detected: '{phrase}'.",
                "suggestion": "Replace with a specific action and outcome (what you did, how, and result if known).",
                "evidence": phrase,
            })

    # Long lines / descriptions
    for line in raw_text.split("\n"):
        line = line.strip()
        if len(line) > 220:
            issues.append({
                "type": "length",
                "severity": "low",
                "message": "A description line is very long (over 220 characters).",
                "suggestion": "Break it into a shorter bullet with one clear point.",
                "evidence": line[:120] + "...",
            })
            if len([i for i in issues if i["type"] == "length"]) >= 3:
                break

    # Missing contact info
    contact = parsed.get("contact", {})
    if not contact.get("email"):
        issues.append({"type": "missing_contact", "severity": "high", "message": "Email address is missing.", "suggestion": "Add a professional email address.", "evidence": "contact.email"})
    if not contact.get("phone"):
        issues.append({"type": "missing_contact", "severity": "high", "message": "Phone number is missing.", "suggestion": "Add a reachable phone number.", "evidence": "contact.phone"})
    if not contact.get("name"):
        issues.append({"type": "missing_contact", "severity": "medium", "message": "Name was not confidently detected.", "suggestion": "Ensure your name appears clearly at the top of the resume.", "evidence": "contact.name"})

    # Inconsistent date formats (simple heuristic)
    years_dot = re.findall(r"\b\d{2}/\d{4}\b", raw_text)
    years_month = re.findall(r"\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}\b", raw_text, re.I)
    years_plain = re.findall(r"\b20\d{2}\b", raw_text)
    formats_used = sum([bool(years_dot), bool(years_month), bool(years_plain)])
    if formats_used >= 2:
        issues.append({
            "type": "formatting",
            "severity": "low",
            "message": "Multiple date formats appear to be used.",
            "suggestion": "Use a consistent date format throughout (e.g., 'Jun 2024 - Aug 2024' or '2024 - 2025').",
            "evidence": "dates",
        })

    # Punctuation spacing
    if re.search(r"[a-z]{2,}\.[A-Z]", raw_text):
        issues.append({
            "type": "grammar",
            "severity": "low",
            "message": "Missing space after a period was detected in at least one place.",
            "suggestion": "Add a space after periods to improve readability.",
            "evidence": "period spacing",
        })

    # First-person pronouns (common resume style issue)
    if re.search(r"\b(I|me|my|mine)\b", raw_text):
        issues.append({
            "type": "style",
            "severity": "low",
            "message": "First-person pronouns (I/me/my) detected.",
            "suggestion": "Resumes usually read stronger without first-person pronouns; use action-led bullets instead.",
            "evidence": "pronouns",
        })

    # Limit and dedupe
    seen = set()
    out = []
    for i in issues:
        k = (i["type"], i["message"], i["evidence"])
        if k in seen:
            continue
        seen.add(k)
        out.append(i)
    return out[:40]
