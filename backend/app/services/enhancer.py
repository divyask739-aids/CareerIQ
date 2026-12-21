import re
from typing import Dict, List


REPLACEMENTS = [
    (r"\bResponsible for\b", "Managed"),
    (r"\bWorked on\b", "Contributed to"),
    (r"\bHelped with\b", "Supported"),
    (r"\bInvolved in\b", "Contributed to"),
    (r"\bI was tasked with\b", "Handled"),
    (r"\bDid\b", "Performed"),
    (r"\bMade\b", "Created"),
    (r"\bGot\b", "Achieved"),
    (r"\bvery good at\b", "proficient in"),
    (r"\bteam player\b", "collaborative contributor"),
    (r"\bhardworking\b", "dedicated"),
]

WEAK_STARTERS = {
    "worked": "Developed",
    "helped": "Supported",
    "did": "Executed",
    "made": "Built",
    "used": "Utilized",
    "was": "Served as",
}

ACTION_VERBS = ["Developed", "Implemented", "Designed", "Built", "Optimized", "Automated", "Analyzed", "Delivered", "Created", "Led"]


def enhance_text(text: str, section: str = "general") -> Dict:
    original = text.strip()
    if not original:
        return {
            "original": original,
            "suggestions": [],
            "note": "No text provided."
        }

    suggestions = []

    # Suggestion 1: action-verb / clarity rewrite
    improved = _rewrite_professional(original)
    if improved != original:
        suggestions.append({
            "id": "professional_rewrite",
            "label": "Professional rewrite",
            "text": improved,
            "rationale": "Uses clearer, more professional phrasing and stronger action-oriented language without adding new facts.",
        })

    # Suggestion 2: concise version
    concise = _make_concise(improved)
    if concise != improved and len(concise.split()) >= 4:
        suggestions.append({
            "id": "concise",
            "label": "Concise version",
            "text": concise,
            "rationale": "Removes filler words to make the point easier to scan.",
        })

    # Suggestion 3: achievement-oriented prompt (no invented metrics)
    achievement = _achievement_oriented(improved)
    if achievement != improved:
        suggestions.append({
            "id": "achievement_oriented",
            "label": "Achievement-oriented (add your real metric)",
            "text": achievement,
            "rationale": "Adds a placeholder for a real metric/outcome. Replace the placeholder with an actual number or result you can verify; do not invent metrics.",
        })

    # Grammar/cleanup suggestion
    cleaned = _grammar_cleanup(original)
    if cleaned != original and all(cleaned != s["text"] for s in suggestions):
        suggestions.append({
            "id": "grammar_cleanup",
            "label": "Grammar & cleanup",
            "text": cleaned,
            "rationale": "Fixes spacing/capitalization/punctuation issues detected by simple rules.",
        })

    # Ensure at least one suggestion
    if not suggestions:
        suggestions.append({
            "id": "polished",
            "label": "Polished version",
            "text": cleaned if cleaned else original,
            "rationale": "The sentence is already fairly clear. Review for any real metrics or specifics you can add.",
        })

    return {
        "original": original,
        "section": section,
        "suggestions": suggestions[:4],
        "note": "Suggestions are rule-based writing aids. They do not invent metrics, achievements, qualifications, or experience. Review and edit before accepting."
    }


def _rewrite_professional(text: str) -> str:
    s = text.strip()
    # Replace vague phrases
    for pattern, repl in REPLACEMENTS:
        s = re.sub(pattern, repl, s, flags=re.IGNORECASE)

    # Strengthen weak starter
    words = s.split()
    if words:
        first = re.sub(r"[^A-Za-z]", "", words[0]).lower()
        if first in WEAK_STARTERS:
            words[0] = WEAK_STARTERS[first]
            s = " ".join(words)

    # If starts with lowercase, capitalize
    if s and s[0].islower():
        s = s[0].upper() + s[1:]

    # Ensure ends with punctuation
    if s and s[-1] not in ".!?":
        s += "."

    # Remove double spaces
    s = re.sub(r"\s{2,}", " ", s)
    return s


def _make_concise(text: str) -> str:
    s = text
    fillers = [
        r"\bvery\b", r"\breally\b", r"\bbasically\b", r"\bactually\b", r"\bquite\b",
        r"\bin order to\b", r"\bfor the purpose of\b", r"\bdue to the fact that\b",
        r"\bat this point in time\b", r"\ba lot of\b",
    ]
    for f in fillers:
        s = re.sub(f, "", s, flags=re.IGNORECASE)
    s = re.sub(r"\s{2,}", " ", s).strip()
    s = re.sub(r"\s+([.,;:])", r"\1", s)
    # trim overly long
    words = s.split()
    if len(words) > 35:
        s = " ".join(words[:35]).rstrip(",;:") + "."
    return s


def _achievement_oriented(text: str) -> str:
    s = text.rstrip(".")
    # Only add placeholder if no number present
    if re.search(r"\d", s):
        return text
    # Avoid adding placeholder to very short fragments
    if len(s.split()) < 4:
        return text
    return s + " [add measurable result: e.g., X% improvement / N users / N hours saved]."


def _grammar_cleanup(text: str) -> str:
    s = text.strip()
    s = re.sub(r"\s{2,}", " ", s)
    s = re.sub(r"\s+([.,;:!?])", r"\1", s)
    s = re.sub(r"([.,;:!?])([A-Za-z])", r"\1 \2", s)
    # Capitalize first letter
    if s and s[0].islower():
        s = s[0].upper() + s[1:]
    # Fix repeated words
    s = re.sub(r"\b([A-Za-z]{2,})\s+\1\b", r"\1", s, flags=re.IGNORECASE)
    if s and s[-1] not in ".!?":
        # only add period if it looks like a sentence
        if len(s.split()) >= 4:
            s += "."
    return s
