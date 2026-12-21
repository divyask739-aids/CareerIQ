const KEY = 'careeriq_selected_resume';

export function getSelectedResumeId(): number | null {
  const v = localStorage.getItem(KEY);
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function setSelectedResumeId(id: number) {
  localStorage.setItem(KEY, String(id));
}
