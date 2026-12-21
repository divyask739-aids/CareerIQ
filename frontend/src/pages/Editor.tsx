import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Save, Plus, Trash2, ArrowUp, ArrowDown, Loader2, FilePlus2, Eye } from 'lucide-react';
import api from '../lib/api';
import { getSelectedResumeId, setSelectedResumeId } from '../lib/resumeStore';

type Section = { key: string; label: string; content: string; order_index: number };

const TEMPLATE_STYLES: Record<string, { accent: string; font: string; heading: string }> = {
  classic: { accent: '#1f2937', font: 'font-serif', heading: 'text-gray-900' },
  modern:  { accent: '#0f766e', font: 'font-sans', heading: 'text-teal-800' },
  minimal: { accent: '#374151', font: 'font-serif', heading: 'text-gray-800' },
};

export default function EditorPage() {
  const [resumeId, setResumeId] = useState<number | null>(getSelectedResumeId());
  const [resumes, setResumes] = useState<any[]>([]);
  const [resume, setResume] = useState<any>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [template, setTemplate] = useState('classic');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [versionName, setVersionName] = useState('');

  useEffect(() => { api.get('/api/resumes').then(r => setResumes(r.data.resumes || [])).catch(() => {}); }, []);
  useEffect(() => {
    if (!resumeId) return;
    api.get(`/api/resumes/${resumeId}`).then(r => {
      setResume(r.data.resume);
      setSections((r.data.resume.sections || []).sort((a: any,b: any) => a.order_index - b.order_index));
    }).catch(() => {});
  }, [resumeId]);

  const update = (idx: number, patch: Partial<Section>) => {
    setSections(prev => prev.map((s, i) => i === idx ? { ...s, ...patch } : s));
  };

  const move = (idx: number, dir: -1 | 1) => {
    setSections(prev => {
      const next = [...prev];
      const j = idx + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[idx], next[j]] = [next[j], next[idx]];
      return next.map((s, i) => ({ ...s, order_index: i }));
    });
  };

  const addSection = () => {
    const key = `custom_${Date.now()}`;
    setSections(prev => [...prev, { key, label: 'New Section', content: '', order_index: prev.length }]);
  };

  const removeSection = (idx: number) => {
    setSections(prev => prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, order_index: i })));
  };

  const save = async () => {
    if (!resume) return;
    setSaving(true); setError(''); setMsg('');
    try {
      const r = await api.put(`/api/resumes/${resume.id}`, {
        title: resume.title,
        sections: sections.map((s, i) => ({ key: s.key, label: s.label, content: s.content, order_index: i })),
      });
      setResume(r.data.resume);
      setSections(r.data.resume.sections || []);
      setMsg('Resume saved.');
      setTimeout(() => setMsg(''), 2500);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const saveVersion = async () => {
    if (!resume) return;
    const name = versionName.trim() || `Version ${new Date().toLocaleString()}`;
    setError(''); setMsg('');
    try {
      await save();
      await api.post(`/api/resumes/${resume.id}/versions`, { version_name: name });
      setMsg(`Version "${name}" saved.`);
      setVersionName('');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Could not save version.');
    }
  };

  const t = TEMPLATE_STYLES[template] || TEMPLATE_STYLES.classic;
  const contact = sections.find(s => s.key === 'contact');
  const contactLines = (contact?.content || '').split('\n').map(l => l.trim()).filter(Boolean);
  const name = contactLines[0] || resume?.title || 'Your Name';
  const contactLine = contactLines.slice(1).join(' • ');

  return (
    <div className="space-y-6">
      <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Resume Editor</h2>
          <p className="text-gray-400 mt-1">Edit sections, reorder, choose a template, and preview your resume live.</p>
        </div>
        <div className="flex flex-wrap gap-3 items-center">
          <select className="input w-auto min-w-[200px]" value={resumeId ?? ''} onChange={(e) => { const v = Number(e.target.value); setResumeId(v); setSelectedResumeId(v); }}>
            <option value="" disabled>Select a resume</option>
            {resumes.map(r => <option key={r.id} value={r.id}>{r.title}</option>)}
          </select>
          <select className="input w-auto" value={template} onChange={(e) => setTemplate(e.target.value)}>
            <option value="classic">Classic template</option>
            <option value="modern">Modern template</option>
            <option value="minimal">Minimal template</option>
          </select>
          <button onClick={save} disabled={saving || !resume} className="btn-primary">
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save
          </button>
        </div>
      </div>

      {error && <div className="text-sm text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl px-4 py-3">{error}</div>}
      {msg && <div className="text-sm text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-4 py-3">{msg}</div>}

      <div className="grid xl:grid-cols-2 gap-6">
        {/* Editor */}
        <div className="space-y-4">
          <div className="card p-5 flex flex-col sm:flex-row gap-3 sm:items-end">
            <div className="flex-1">
              <label className="label">Save as version</label>
              <input className="input" value={versionName} onChange={(e) => setVersionName(e.target.value)} placeholder="e.g. After project updates" />
            </div>
            <button onClick={saveVersion} disabled={!resume} className="btn-secondary"><FilePlus2 size={16} /> Save Version</button>
            <button onClick={addSection} className="btn-secondary"><Plus size={16} /> Add Section</button>
          </div>

          {sections.map((s, idx) => (
            <motion.div key={s.key + idx} layout className="card p-4">
              <div className="flex items-center gap-3 mb-3">
                <input className="bg-transparent text-white font-medium border-b border-white/10 focus:border-cyan-400/50 outline-none px-1 py-1 flex-1" value={s.label} onChange={(e) => update(idx, { label: e.target.value })} />
                <div className="flex items-center gap-1">
                  <button onClick={() => move(idx, -1)} className="p-2 text-gray-400 hover:text-white hover:bg-white/5 rounded-lg" title="Move up"><ArrowUp size={16} /></button>
                  <button onClick={() => move(idx, 1)} className="p-2 text-gray-400 hover:text-white hover:bg-white/5 rounded-lg" title="Move down"><ArrowDown size={16} /></button>
                  <button onClick={() => removeSection(idx)} className="p-2 text-rose-300 hover:bg-rose-500/10 rounded-lg" title="Remove"><Trash2 size={16} /></button>
                </div>
              </div>
              <textarea className="w-full bg-navy-900/60 border border-white/10 rounded-xl p-3 text-sm text-gray-200 min-h-[140px] focus:outline-none focus:ring-1 focus:ring-cyan-500/40" value={s.content} onChange={(e) => update(idx, { content: e.target.value })} placeholder={`Write ${s.label.toLowerCase()} content...`} />
            </motion.div>
          ))}

          {!resume && <div className="card p-8 text-center text-gray-400">Select a resume to start editing.</div>}
        </div>

        {/* Live preview */}
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-white font-semibold flex items-center gap-2"><Eye size={18} className="text-cyan-400" /> Live Preview</h3>
            <span className="text-xs text-gray-500 capitalize">{template} template</span>
          </div>
          <div className={`bg-white text-gray-900 rounded-xl p-8 min-h-[700px] shadow-inner ${t.font}`}>
            <div className="text-center border-b pb-4 mb-4" style={{ borderColor: '#d1d5db' }}>
              <h1 className={`text-2xl font-bold ${t.heading}`}>{name}</h1>
              {contactLine && <p className="text-xs text-gray-600 mt-2">{contactLine}</p>}
            </div>
            {sections.filter(s => s.key !== 'contact' && s.content.trim()).map((s) => (
              <div key={s.key} className="mb-4">
                <h2 className="text-sm font-bold uppercase tracking-wide mb-1" style={{ color: t.accent }}>{s.label}</h2>
                <div className="h-px mb-2" style={{ backgroundColor: '#d1d5db' }} />
                <div className="text-[12px] leading-5 text-gray-800 whitespace-pre-wrap">
                  {s.content.split('\n').map((line, i) => {
                    const trimmed = line.trim();
                    if (!trimmed) return <div key={i} className="h-2" />;
                    if (trimmed.startsWith('-') || trimmed.startsWith('*') || trimmed.startsWith('•')) {
                      return <div key={i} className="flex gap-2 ml-2"><span>•</span><span>{trimmed.replace(/^[-*•]\s*/, '')}</span></div>;
                    }
                    return <p key={i} className="mb-1">{trimmed}</p>;
                  })}
                </div>
              </div>
            ))}
            {sections.filter(s => s.key !== 'contact' && s.content.trim()).length === 0 && (
              <p className="text-sm text-gray-500 text-center py-20">Your resume preview will appear here.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
