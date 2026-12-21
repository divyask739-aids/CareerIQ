import re
from typing import Dict, List, Tuple

ACTION_VERBS = {
    "built","developed","designed","implemented","led","created","improved","optimized",
    "automated","analyzed","managed","delivered","launched","reduced","increased","deployed",
    "integrated","tested","collaborated","resolved","architected","streamlined","mentored"
}

VAGUE_PHRASES = [
    "responsible for", "worked on", "helped with", "involved in", "various", "many",
    "some", "things", "stuff", "good at", "hardworking", "team player"
]


def analyze_resume(parsed: Dict, raw_text: str) -> Dict:
    section_scores = {}
    explanations = {}

    # Contact (10%)
    contact = parsed.get("contact", {})
    contact_score, contact_exp = _score_contact(contact)
    section_scores["contact"] = contact_score
    explanations["contact"] = contact_exp

    # Summary (10%)
    summary = parsed.get("summary", "") or ""
    summary_score, summary_exp = _score_summary(summary)
    section_scores["summary"] = summary_score
    explanations["summary"] = summary_exp

    # Education (15%)
    education = parsed.get("education", [])
    edu_score, edu_exp = _score_education(education)
    section_scores["education"] = edu_score
    explanations["education"] = edu_exp

    # Skills (20%)
    skills = parsed.get("skills", [])
    skills_score, skills_exp = _score_skills(skills)
    section_scores["skills"] = skills_score
    explanations["skills"] = skills_exp

    # Experience (20%)
    experience = parsed.get("experience", [])
    exp_score, exp_exp = _score_experience(experience)
    section_scores["experience"] = exp_score
    explanations["experience"] = exp_exp

    # Projects (15%)
    projects = parsed.get("projects", [])
    proj_score, proj_exp = _score_projects(projects)
    section_scores["projects"] = proj_score
    explanations["projects"] = proj_exp

    # Certifications (5%)
    certs = parsed.get("certifications", [])
    cert_score, cert_exp = _score_simple_list(certs, "certifications", min_items=1)
    section_scores["certifications"] = cert_score
    explanations["certifications"] = cert_exp

    # Achievements (5%)
    ach = parsed.get("achievements", [])
    ach_score, ach_exp = _score_simple_list(ach, "achievements", min_items=1)
    section_scores["achievements"] = ach_score
    explanations["achievements"] = ach_exp

    weights = {
        "contact": 0.10,
        "summary": 0.10,
        "education": 0.15,
        "skills": 0.20,
        "experience": 0.20,
        "projects": 0.15,
        "certifications": 0.05,
        "achievements": 0.05,
    }
    overall = int(round(sum(section_scores[k] * weights[k] for k in weights)))
    overall = max(0, min(100, overall))

    explanations["overall"] = {
        "formula": "Overall = sum(section_score * weight). Weights: contact 10%, summary 10%, education 15%, skills 20%, experience 20%, projects 15%, certifications 5%, achievements 5%.",
        "note": "This is a heuristic quality score based on completeness, clarity, and resume best practices. It does NOT guarantee ATS selection or hiring outcomes."
    }

    strengths, weaknesses, recommendations = _build_insights(parsed, section_scores, raw_text)

    return {
        "overall_score": overall,
        "section_scores": section_scores,
        "strengths": strengths,
        "weaknesses": weaknesses,
        "recommendations": recommendations,
        "score_explanations": explanations,
    }


def _score_contact(contact: Dict) -> Tuple[int, Dict]:
    checks = {
        "name": bool(contact.get("name")),
        "email": bool(contact.get("email")),
        "phone": bool(contact.get("phone")),
        "linkedin": bool(contact.get("linkedin")),
        "github": bool(contact.get("github")),
    }
    # name/email/phone are core (80), links bonus (20)
    core = sum([checks["name"], checks["email"], checks["phone"]]) / 3
    bonus = sum([checks["linkedin"], checks["github"]]) / 2
    score = int(round(core * 80 + bonus * 20))
    missing = [k for k, v in checks.items() if not v]
    return score, {
        "score": score,
        "how_calculated": "Core items (name, email, phone) make up 80% of this score. Professional links (LinkedIn, GitHub) make up 20%.",
        "checks": checks,
        "missing": missing,
    }


def _score_summary(summary: str) -> Tuple[int, Dict]:
    words = len(summary.split())
    has_role = bool(re.search(r"\b(engineer|developer|designer|analyst|student|manager|specialist|scientist|professional)\b", summary, re.I))
    has_skills = bool(re.search(r"\b(skills?|experience|expertise|proficient|background|focus)\b", summary, re.I))
    has_goal = bool(re.search(r"\b(seeking|aim|goal|looking|passionate|interested|committed)\b", summary, re.I))
    length_score = 100 if 30 <= words <= 120 else (70 if 15 <= words < 30 or 120 < words <= 160 else (30 if words > 0 else 0))
    signal_score = (has_role + has_skills + has_goal) / 3 * 100
    score = int(round(length_score * 0.5 + signal_score * 0.5))
    return score, {
        "score": score,
        "how_calculated": "50% based on length (ideal 30-120 words) and 50% based on presence of role/context, skills/expertise, and career direction.",
        "word_count": words,
        "signals": {"mentions_role": has_role, "mentions_skills": has_skills, "mentions_goal": has_goal},
    }


def _score_education(education: List[Dict]) -> Tuple[int, Dict]:
    if not education:
        return 0, {"score": 0, "how_calculated": "Score is 0 when no education entries are detected.", "entries": 0}
    count_score = min(len(education), 2) / 2 * 40
    detail_score = 0
    for e in education:
        has_degree = bool(e.get("degree"))
        has_year = bool(e.get("year"))
        has_inst = bool(e.get("institution"))
        detail_score += (has_degree + has_year + has_inst) / 3
    detail_score = (detail_score / len(education)) * 60
    score = int(round(count_score + detail_score))
    return score, {
        "score": score,
        "how_calculated": "40% for having education entries (up to 2) and 60% for completeness of each entry (institution, degree, year).",
        "entries": len(education),
    }


def _score_skills(skills: List[str]) -> Tuple[int, Dict]:
    n = len(skills)
    if n == 0:
        return 0, {"score": 0, "how_calculated": "Score is 0 when no skills are detected.", "count": 0}
    count_score = min(n, 12) / 12 * 70  # up to 12 skills
    # bonus for categorization signals / diversity (rough: mix of short and multi-word)
    diversity = len(set(s.lower() for s in skills)) / max(n, 1)
    diversity_score = diversity * 30
    score = int(round(count_score + diversity_score))
    return score, {
        "score": score,
        "how_calculated": "70% based on number of skills listed (up to 12) and 30% based on uniqueness/no duplicates.",
        "count": n,
    }


def _score_experience(experience: List[Dict]) -> Tuple[int, Dict]:
    if not experience:
        return 15, {
            "score": 15,
            "how_calculated": "No work experience detected. A baseline of 15 is given (relevant for students/freshers) but adding internships, part-time roles, or volunteer work improves this section.",
            "entries": 0,
        }
    count_score = min(len(experience), 3) / 3 * 40
    quality = 0
    for e in experience:
        details = e.get("details", [])
        raw = e.get("raw", "")
        has_bullets = len(details) >= 2
        has_duration = bool(e.get("duration"))
        has_action = bool(re.search(r"\b(" + "|".join(ACTION_VERBS) + r")\b", raw, re.I))
        has_number = bool(re.search(r"\b\d+%?|\$|k\b", raw, re.I))
        quality += (has_bullets + has_duration + has_action + has_number) / 4
    quality_score = (quality / len(experience)) * 60
    score = int(round(count_score + quality_score))
    return score, {
        "score": score,
        "how_calculated": "40% for number of entries (up to 3) and 60% for quality signals per entry: bullet points, duration, action verbs, and measurable outcomes (numbers/percentages).",
        "entries": len(experience),
    }


def _score_projects(projects: List[Dict]) -> Tuple[int, Dict]:
    if not projects:
        return 0, {"score": 0, "how_calculated": "Score is 0 when no projects are detected.", "entries": 0}
    count_score = min(len(projects), 3) / 3 * 40
    quality = 0
    for p in projects:
        raw = p.get("raw", "") + " " + p.get("description", "")
        has_desc = len(p.get("description", "").split()) >= 8
        has_tech = len(p.get("technologies", [])) > 0 or bool(re.search(r"technolog|stack|built with|using", raw, re.I))
        has_action = bool(re.search(r"\b(" + "|".join(ACTION_VERBS) + r")\b", raw, re.I))
        has_outcome = bool(re.search(r"\b\d+%?|\busers?\b|\bperformance\b|\bfaster\b|\breduced\b", raw, re.I))
        quality += (has_desc + has_tech + has_action + has_outcome) / 4
    quality_score = (quality / len(projects)) * 60
    score = int(round(count_score + quality_score))
    return score, {
        "score": score,
        "how_calculated": "40% for number of projects (up to 3) and 60% for quality signals: clear description, technologies mentioned, action verbs, and outcomes/impact.",
        "entries": len(projects),
    }


def _score_simple_list(items: List[str], name: str, min_items: int = 1) -> Tuple[int, Dict]:
    n = len(items)
    if n == 0:
        return 20, {"score": 20, "how_calculated": f"No {name} detected. A small baseline score is given, but adding relevant {name} strengthens the resume.", "count": 0}
    score = min(100, 60 + n * 15)
    return score, {"score": score, "how_calculated": f"60 base points plus 15 per item (capped at 100).", "count": n}


def _build_insights(parsed: Dict, section_scores: Dict, raw_text: str) -> Tuple[List[str], List[str], List[Dict]]:
    strengths = []
    weaknesses = []
    recommendations = []

    contact = parsed.get("contact", {})
    if contact.get("email") and contact.get("phone"):
        strengths.append("Contact information includes email and phone number, making it easy for recruiters to reach you.")
    if not contact.get("linkedin"):
        weaknesses.append("LinkedIn profile is missing from contact details.")
        recommendations.append({"section": "contact", "priority": "medium", "text": "Add a LinkedIn profile URL to strengthen your professional presence.", "reason": "Recruiters often verify candidates on LinkedIn."})

    skills = parsed.get("skills", [])
    if len(skills) >= 8:
        strengths.append(f"Skills section lists {len(skills)} skills, showing a clear technical profile.")
    elif len(skills) > 0:
        weaknesses.append("Skills section is a bit thin; it may not capture your full capability.")
        recommendations.append({"section": "skills", "priority": "high", "text": "Add more relevant technical and tool-based skills that you actually use.", "reason": "A well-populated skills section improves clarity and keyword coverage."})
    else:
        weaknesses.append("No skills were detected.")
        recommendations.append({"section": "skills", "priority": "high", "text": "Add a dedicated Skills section listing your real technical skills, tools, and technologies.", "reason": "Skills are a primary signal for both recruiters and ATS parsing."})

    summary = parsed.get("summary", "")
    if 30 <= len(summary.split()) <= 120:
        strengths.append("Professional summary has a good length and provides context.")
    elif not summary.strip():
        weaknesses.append("Professional summary is missing.")
        recommendations.append({"section": "summary", "priority": "high", "text": "Write a 2-4 sentence professional summary describing your role, key strengths, and career focus.", "reason": "A summary helps recruiters quickly understand your profile."})
    else:
        recommendations.append({"section": "summary", "priority": "medium", "text": "Refine the summary to be 30-120 words and include your role, core skills, and direction.", "reason": "Summaries that are too short or too long lose impact."})

    projects = parsed.get("projects", [])
    if projects:
        strengths.append(f"{len(projects)} project(s) detected, which demonstrates practical experience.")
        # check for descriptions
        weak_proj = [p for p in projects if len(p.get("description", "").split()) < 8]
        if weak_proj:
            weaknesses.append("Some projects lack clear descriptions of what was built and the impact.")
            recommendations.append({"section": "projects", "priority": "high", "text": "For each project, explain what you built, your role, the technologies used, and the outcome.", "reason": "Specific project descriptions show real capability."})
    else:
        weaknesses.append("No projects section detected.")
        recommendations.append({"section": "projects", "priority": "high", "text": "Add 2-3 relevant projects with descriptions, technologies, and outcomes.", "reason": "Projects are strong evidence of hands-on skills, especially for early-career candidates."})

    experience = parsed.get("experience", [])
    if experience:
        has_action = any(re.search(r"\b(" + "|".join(ACTION_VERBS) + r")\b", e.get("raw", ""), re.I) for e in experience)
        if has_action:
            strengths.append("Experience entries use action-oriented language.")
        else:
            weaknesses.append("Experience descriptions may be missing strong action verbs.")
            recommendations.append({"section": "experience", "priority": "medium", "text": "Start experience bullets with action verbs like Developed, Implemented, Designed, or Optimized.", "reason": "Action verbs make contributions clear and professional."})
    else:
        recommendations.append({"section": "experience", "priority": "medium", "text": "If you have internships, volunteer work, or freelance roles, add them under Work Experience.", "reason": "Even non-traditional experience demonstrates workplace skills."})

    # vague phrases
    vague_found = [p for p in VAGUE_PHRASES if p in raw_text.lower()]
    if vague_found:
        weaknesses.append(f"Some vague phrases were detected (e.g., \"{vague_found[0]}\").")
        recommendations.append({"section": "general", "priority": "medium", "text": "Replace vague phrases with specific actions and outcomes.", "reason": "Specific language is more credible and informative."})

    if not parsed.get("certifications"):
        recommendations.append({"section": "certifications", "priority": "low", "text": "Add relevant certifications if you have them.", "reason": "Certifications can support your skills, but only include real ones."})

    # ensure we have at least some items
    if not strengths:
        strengths.append("Resume was successfully parsed and structured for analysis.")
    if not weaknesses:
        weaknesses.append("No major structural weaknesses detected by the heuristic checks.")
    return strengths[:8], weaknesses[:8], recommendations[:12]
