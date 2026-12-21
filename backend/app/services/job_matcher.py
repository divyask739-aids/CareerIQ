import re
from typing import Dict, List, Set


STOPWORDS = {
    "a","an","the","and","or","but","if","then","else","when","at","by","for","with","about","against","between",
    "into","through","during","before","after","above","below","to","from","up","down","in","out","on","off","over",
    "under","again","further","then","once","here","there","why","how","all","each","few","more","most","other",
    "some","such","no","nor","not","only","own","same","so","than","too","very","can","will","just","should","now",
    "is","am","are","was","were","be","been","being","have","has","had","do","does","did","of","as","we","you",
    "they","he","she","it","our","your","their","this","that","these","those","i","me","my","us","them","who",
    "what","which","job","role","work","working","candidate","looking","required","preferred","responsibilities",
    "requirements","qualification","qualifications","ability","strong","good","excellent","knowledge","experience",
    "years","year","plus","including","etc","within","across","per","using","use","new","well"
}

# Common multi-word skills/terms to detect
KNOWN_TERMS = [
    "machine learning","deep learning","data analysis","data science","project management","rest api","rest apis",
    "react","node.js","node","python","java","javascript","typescript","sql","postgresql","mysql","mongodb",
    "docker","kubernetes","aws","azure","gcp","git","linux","html","css","tailwind","fastapi","django","flask",
    "spring boot","c++","c#","ci/cd","agile","scrum","jira","figma","power bi","tableau","excel",
    "nlp","computer vision","tensorflow","pytorch","pandas","numpy","scikit-learn","spark","hadoop",
    "communication","leadership","problem solving","testing","unit testing","api development","microservices"
]


def match_job(resume_text: str, parsed: Dict, job_title: str, job_description: str) -> Dict:
    resume_lower = resume_text.lower()
    jd_lower = job_description.lower()

    jd_keywords = _extract_keywords(jd_lower)
    resume_keywords = _extract_keywords(resume_lower)

    resume_skills = set(s.lower().strip() for s in parsed.get("skills", []))
    # also add known terms found in resume
    for term in KNOWN_TERMS:
        if term in resume_lower:
            resume_skills.add(term)
    for term in KNOWN_TERMS:
        if term in resume_lower:
            resume_keywords.add(term)
    for term in KNOWN_TERMS:
        if term in jd_lower:
            jd_keywords.add(term)

    matching = sorted(jd_keywords & resume_keywords)
    missing = sorted(jd_keywords - resume_keywords)

    # Classify missing into "present but under-described" vs "not evidenced"
    # We only recommend better explanation for things that appear somewhere in resume.
    missing_but_present = [k for k in missing if k in resume_lower]
    truly_missing = [k for k in missing if k not in resume_lower]

    # Skills the user has that are relevant
    relevant_existing = sorted(resume_skills & jd_keywords)

    # Section-specific recommendations (only based on evidence)
    section_recs = _section_recommendations(parsed, jd_keywords, resume_lower, missing_but_present)

    # Match score (heuristic)
    if not jd_keywords:
        match_score = 0
    else:
        match_score = int(round(len(matching) / len(jd_keywords) * 100))
        match_score = max(0, min(100, match_score))

    return {
        "job_title": job_title,
        "match_score": match_score,
        "match_score_note": "Heuristic score = (matching keywords / job-description keywords) * 100. This is a keyword-overlap indicator, not a guarantee of ATS or recruiter outcomes.",
        "matching_keywords": matching[:60],
        "missing_keywords": missing[:60],
        "missing_but_present_in_resume": missing_but_present[:30],
        "not_evidenced_in_resume": truly_missing[:30],
        "relevant_existing_skills": relevant_existing[:40],
        "section_recommendations": section_recs,
        "important_note": "Recommendations focus on better highlighting skills and experience already present in your resume. Do not add skills you do not actually possess.",
    }


def _extract_keywords(text: str) -> Set[str]:
    # multi-word known terms
    found = set()
    for term in KNOWN_TERMS:
        if term in text:
            found.add(term)
    # single tokens
    tokens = re.findall(r"[a-zA-Z][a-zA-Z+#.]{1,}", text.lower())
    for t in tokens:
        t = t.strip(".+#")
        if len(t) < 3:
            continue
        if t in STOPWORDS:
            continue
        # skip pure numbers
        if t.isdigit():
            continue
        found.add(t)
    # filter overly generic
    generic = {"team","support","make","able","needs","must","nice","etc","day","end","part","high","low"}
    return {k for k in found if k not in generic}


def _section_recommendations(parsed: Dict, jd_keywords: Set[str], resume_lower: str, missing_but_present: List[str]) -> List[Dict]:
    recs = []
    summary = (parsed.get("summary") or "").lower()
    skills = set(s.lower() for s in parsed.get("skills", []))
    projects_text = " ".join(p.get("raw", "") for p in parsed.get("projects", [])).lower()
    exp_text = " ".join(e.get("raw", "") for e in parsed.get("experience", [])).lower()

    # Summary
    overlap_summary = [k for k in jd_keywords if k in summary]
    if len(overlap_summary) < 2 and jd_keywords:
        recs.append({
            "section": "summary",
            "recommendation": "Tailor your summary to reflect the role's focus using terms that genuinely match your background.",
            "reason": "Your summary currently shows little keyword overlap with this job description.",
            "example_action": "Mention your relevant role/title and 2-3 core competencies you actually have that are relevant to this job."
        })

    # Skills
    relevant_missing_from_skills = [k for k in missing_but_present if k not in skills and k in resume_lower]
    if relevant_missing_from_skills:
        recs.append({
            "section": "skills",
            "recommendation": f"Consider highlighting these terms in your Skills section if you truly have them (they appear elsewhere in your resume): {', '.join(relevant_missing_from_skills[:8])}.",
            "reason": "These keywords appear in the job description and are present in your resume text, but may not be listed clearly in Skills.",
            "example_action": "Add them to the Skills list only if they accurately represent your abilities."
        })

    # Projects
    if parsed.get("projects") and not any(k in projects_text for k in list(jd_keywords)[:20]):
        recs.append({
            "section": "projects",
            "recommendation": "Adjust project descriptions to emphasize the tools and outcomes that are relevant to this role (only where truthful).",
            "reason": "Project descriptions show limited overlap with the job's key terms.",
            "example_action": "Mention the specific technologies you used and the problem you solved."
        })
    elif missing_but_present:
        recs.append({
            "section": "projects",
            "recommendation": "Where accurate, make relevant project technologies and methods more explicit in project descriptions.",
            "reason": "Some job-relevant terms appear in your resume but could be clearer in project context.",
            "example_action": "Add a 'Technologies:' line or weave the tool names into the description."
        })

    # Experience
    if parsed.get("experience"):
        recs.append({
            "section": "experience",
            "recommendation": "Mirror the job's language for responsibilities you have actually performed (without copying the JD verbatim).",
            "reason": "Clear alignment between your real experience and role requirements improves readability.",
            "example_action": "Use similar terminology for matching duties you genuinely did."
        })

    if not recs:
        recs.append({
            "section": "general",
            "recommendation": "Your resume already shows some overlap. Focus on making matching experience more explicit and quantified where you have real numbers.",
            "reason": "No major section-level gaps detected by heuristic matching.",
            "example_action": "Review the missing keywords list and ignore any that don't reflect your real experience."
        })

    return recs[:6]
