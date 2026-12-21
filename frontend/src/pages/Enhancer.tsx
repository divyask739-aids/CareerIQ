import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Loader2, Wand2, Check, X, Copy, ArrowRight } from 'lucide-react';
import api from '../lib/api';
import { getSelectedResumeId, setSelectedResumeId } from '../lib/resumeStore';

export default function EnhancerPage() {
  const [resumeId, setResumeId] = useState<number | null>(getSelectedResumeId());
  const [resumes, setResumes] = useState<any[]>([]);
  const [resume, setResume] = useState<any>(null);
  const [sectionKey, setSectionKey] = useState('summary');
  const [statements, setStatements] = useState<string[]>([]);
  const [selectedText, setSelectedText] = useState('');
  const [customText, setCustomText] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [appliedMsg, setAppliedMsg] = useState('');

  useEffect(() => { api.get('/api/resumes').then(r => setResumes(r.data.resumes || [])).catch(() => {}); }, []);
  useEffect(() => {
    if (!resumeId) return;
    api.get(`/api/resumes/${resumeId}`).then(r => { setResume(r.data.resume); }).catch(() => {});
  }, [resumeId]);

  useEffect(() => {
    if (!resume) return;
    const sec = (resume.sections || []).find((s: any) => s.key === sectionKey);
    const content = sec?.content || '';
    // split into statements/bullets
    const parts = content.split(/\n+/).map((l: string) => l.replace(/^[-*•\d.)\s]+/, '').trim()).filter((l: string) => l.length > 10);
    setStatements(parts);
    setSelectedText(parts[0] || '');
    setResult(null);
  }, [resume, sectionKey]);

  const enhance = async (text: string) => {
    if (!resumeId || !text.trim()) return;
    setLoading(true); setError(''); setResult(null); setAppliedMsg('');
    try {
      const r = await api.post(`/api/resumes/${resumeId}/enhance`, { text, section: sectionKey });
      setResult(r.data);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Enhancement failed.');
    } finally {
      setLoading(false);
    }
  };

  const applySuggestion = async (suggestionText: string) => {
    if (!resume || !selectedText) return;
    const sec = (resume.sections || []).find((s: any) => s.key === sectionKey);
    if (!sec) return;
    const newContent = sec.content.replace(selectedText, suggestionText);
    if (newContent === sec.content) {
      setAppliedMsg('Could not auto-apply (text not found exactly). You can copy and edit manually in the Editor.');
      return;
    }
    const newSections = resume.sections.map((s: any) => s.key === sectionKey ? { ...s, content: newContent } : s);
    try {
      const r = await api.put(`/api/resumes/${resume.id}`, {
        title: resume.title,
        sections: newSections.map((s: any, i: number) => ({ key: s.key, label: s.label, content: s.content, order_index: i })),
      });
      setResume(r.data.resume);
      setAppliedMsg('Applied to resume section. You can review it in the Resume Editor.');
      setSelectedText(suggestionText);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to apply.');
    }
  };

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setAppliedMsg('Copied to clipboard.');
    setTimeout(() => setAppliedMsg(''), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2"><Sparkles className="text-violet-400" /> AI Content Enhancer</h2>
          <p className="text-gray-400 mt-1">Improve wording and clarity. Suggestions never invent metrics, achievements, or experience.</p>
        </div>
        <select className="input w-auto min-w-[220px]" value={resumeId ?? ''} onChange={(e) => { const v = Number(e.target.value); setResumeId(v); setSelectedResumeId(v); }}>
          <option value="" disabled>Select a resume</option>
          {resumes.map(r => <option key={r.id} value={r.id}>{r.title}</option>)}
        </select>
      </div>

      {error && <div className="text-sm text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl px-4 py-3">{error}</div>}
      {appliedMsg && <div className="text-sm text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-4 py-3">{appliedMsg}</div>}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Left: source */}
        <div className="card p-6 space-y-4">
          <div>
            <label className="label">Section</label>
            <select className="input" value={sectionKey} onChange={(e) => setSectionKey(e.target.value)}>
              {(resume?.sections || []).map((s: any) => <option key={s.key} value={s.key}>{s.label}</option>)}
              {!resume && <option value="summary">Summary</option>}
            </select>
          </div>

          <div>
            <label className="label">Statements in this section (click to select)</label>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {statements.length === 0 && <p className="text-sm text-gray-500">No statements found in this section. Paste text manually below.</p>}
              {statements.map((st, i) => (
                <button key={i} onClick={() => { setSelectedText(st); setResult(null); }}
                  className={`w-full text-left p-3 rounded-xl border text-sm transition ${selectedText === st ? 'bg-violet-500/10 border-violet-400/30 text-white' : 'bg-white/[0.02] border-white/10 text-gray-300 hover:bg-white/5'}`}>
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label">Or edit/paste text to enhance</label>
            <textarea className="input min-h-[120px]" value={customText || selectedText} onChange={(e) => { setCustomText(e.target.value); setSelectedText(e.target.value); }} placeholder="Select a statement above or type your own..." />
          </div>

          <button onClick={() => enhance(customText || selectedText)} disabled={loading || !(customText || selectedText).trim()} className="btn-primary">
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Wand2 size={18} />}
            {loading ? 'Enhancing...' : 'Enhance Text'}
          </button>
        </div>

        {/* Right: suggestions */}
        <div className="card p-6">
          <h3 className="text-white font-semibold mb-4">Suggestions</h3>
          {!result && !loading && (
            <div className="text-center py-12 text-gray-400">
              <Sparkles size={28} className="mx-auto mb-3 text-violet-400/60" />
              <p>Select a statement and click Enhance to see suggestions.</p>
            </div>
          )}
          {loading && (
            <div className="space-y-3">
              {[1,2,3].map(i => <div key={i} className="h-28 rounded-xl bg-white/5 animate-pulse" />)}
            </div>
          )}
          {result && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-navy-900/60 border border-white/10">
                <div className="text-xs text-gray-500 uppercase tracking-wider mb-2">Original</div>
                <p className="text-sm text-gray-200">{result.original}</p>
              </div>

              {result.suggestions?.map((s: any, i: number) => (
                <motion.div key={s.id || i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                  className="p-4 rounded-xl bg-white/[0.03] border border-white/10">
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <span className="text-sm font-medium text-cyan-200">{s.label}</span>
                    <div className="flex gap-2">
                      <button onClick={() => copy(s.text)} className="text-xs px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 inline-flex items-center gap-1"><Copy size={12} /> Copy</button>
                      <button onClick={() => applySuggestion(s.text)} className="text-xs px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-400/20 inline-flex items-center gap-1"><Check size={12} /> Apply</button>
                    </div>
                  </div>
                  <p className="text-sm text-white">{s.text}</p>
                  <p className="text-xs text-gray-400 mt-2">{s.rationale}</p>
                </motion.div>
              ))}

              <p className="text-xs text-amber-200/80 bg-amber-500/10 border border-amber-500/20 rounded-lg p-3">
                {result.note}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
