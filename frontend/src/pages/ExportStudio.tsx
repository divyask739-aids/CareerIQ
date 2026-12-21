import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, FileDown, Loader2, CheckCircle2, FileText } from 'lucide-react';
import api from '../lib/api';
import { getSelectedResumeId, setSelectedResumeId } from '../lib/resumeStore';

const templates = [
  { id: 'classic', name: 'Classic', desc: 'Traditional single-column layout. Clean and ATS-friendly.', accent: 'from-slate-500 to-slate-300' },
  { id: 'modern', name: 'Modern', desc: 'Subtle teal accents with professional typography.', accent: 'from-teal-500 to-cyan-300' },
  { id: 'minimal', name: 'Minimal', desc: 'Simple serif style with generous spacing.', accent: 'from-gray-500 to-gray-300' },
];

export default function ExportPage() {
  const [resumeId, setResumeId] = useState<number | null>(getSelectedResumeId());
  const [resumes, setResumes] = useState<any[]>([]);
  const [template, setTemplate] = useState('classic');
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [exportsList, setExportsList] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => { api.get('/api/resumes').then(r => setResumes(r.data.resumes || [])).catch(() => {}); }, []);
  useEffect(() => { if (resumeId) loadExports(); }, [resumeId]);

  const loadExports = async () => {
    if (!resumeId) return;
    try {
      const r = await api.get(`/api/resumes/${resumeId}/exports`);
      setExportsList(r.data.exports || []);
    } catch {}
  };

  const doExport = async () => {
    if (!resumeId) { setError('Select a resume first.'); return; }
    setExporting(true); setError(''); setSuccess(''); setProgress(0);
    // fake progress animation while request runs
    const timer = setInterval(() => setProgress(p => Math.min(p + Math.random() * 18, 90)), 200);
    try {
      const r = await api.post(`/api/resumes/${resumeId}/export`, { template });
      clearInterval(timer);
      setProgress(100);
      setSuccess('PDF generated successfully.');
      await loadExports();
      // auto download
      const exportId = r.data.export?.id;
      if (exportId) await download(exportId);
    } catch (err: any) {
      clearInterval(timer);
      setError(err?.response?.data?.detail || 'Export failed.');
    } finally {
      setTimeout(() => { setExporting(false); setProgress(0); }, 600);
    }
  };

  const download = async (exportId: number) => {
    try {
      const r = await api.get(`/api/resumes/exports/${exportId}/download`, { responseType: 'blob' });
      const blob = new Blob([r.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      // try to get filename from header
      const dispo = r.headers['content-disposition'] || '';
      const match = dispo.match(/filename="?([^";]+)"?/);
      a.download = match ? match[1] : 'resume.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setError('Download failed. Please try again.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white flex items-center gap-2"><Download className="text-cyan-400" /> Export Studio</h2>
        <p className="text-gray-400 mt-1">Generate a professional, ATS-friendly PDF resume. Choose a template and download.</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card p-6 space-y-5">
          <div>
            <label className="label">Resume</label>
            <select className="input" value={resumeId ?? ''} onChange={(e) => { const v = Number(e.target.value); setResumeId(v); setSelectedResumeId(v); }}>
              <option value="" disabled>Select a resume</option>
              {resumes.map(r => <option key={r.id} value={r.id}>{r.title}</option>)}
            </select>
          </div>

          <div>
            <label className="label">Template</label>
            <div className="space-y-3">
              {templates.map(t => (
                <button key={t.id} onClick={() => setTemplate(t.id)}
                  className={`w-full text-left p-4 rounded-xl border transition flex items-center gap-4 ${template === t.id ? 'bg-cyan-500/10 border-cyan-400/30' : 'bg-white/[0.02] border-white/10 hover:bg-white/5'}`}>
                  <div className={`w-10 h-12 rounded-lg bg-gradient-to-b ${t.accent} flex-shrink-0`} />
                  <div>
                    <div className="text-white font-medium">{t.name}</div>
                    <div className="text-xs text-gray-400 mt-0.5">{t.desc}</div>
                  </div>
                  {template === t.id && <CheckCircle2 size={18} className="text-cyan-300 ml-auto" />}
                </button>
              ))}
            </div>
          </div>

          {error && <div className="text-sm text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl px-4 py-3">{error}</div>}
          {success && <div className="text-sm text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-4 py-3">{success}</div>}

          <button onClick={doExport} disabled={exporting || !resumeId} className="btn-primary w-full justify-center">
            {exporting ? <Loader2 size={18} className="animate-spin" /> : <FileDown size={18} />}
            {exporting ? 'Generating PDF...' : 'Generate & Download PDF'}
          </button>

          <AnimatePresence>
            {exporting && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="space-y-2">
                <div className="flex justify-between text-xs text-gray-400"><span>Building document...</span><span>{Math.round(progress)}%</span></div>
                <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                  <motion.div className="h-full bg-gradient-to-r from-violet-500 to-cyan-400 rounded-full" style={{ width: `${progress}%` }} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="card p-6">
          <h3 className="text-white font-semibold mb-4">Export History</h3>
          {!resumeId ? (
            <p className="text-gray-400 text-sm">Select a resume to see its exports.</p>
          ) : exportsList.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <FileText size={28} className="mx-auto mb-3 opacity-50" />
              <p>No exports yet for this resume.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {exportsList.map((ex) => (
                <div key={ex.id} className="flex items-center justify-between gap-4 p-4 rounded-xl bg-white/[0.03] border border-white/10">
                  <div>
                    <p className="text-sm text-white font-medium capitalize">{ex.template} template</p>
                    <p className="text-xs text-gray-500 mt-0.5">{new Date(ex.created_at).toLocaleString()}</p>
                  </div>
                  <button onClick={() => download(ex.id)} className="btn-secondary py-2 px-3 text-sm">
                    <Download size={14} /> Download
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card p-5 border-cyan-400/10">
        <p className="text-sm text-gray-300"><span className="text-cyan-300 font-medium">ATS-friendly note:</span> Exported PDFs use simple single-column layouts, standard fonts, selectable text, and clear section headings to maximize parseability.</p>
      </div>
    </div>
  );
}
