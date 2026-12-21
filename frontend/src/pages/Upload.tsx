import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { UploadCloud, FileText, CheckCircle2, AlertCircle, Loader2, Save, ScanLine, X } from 'lucide-react';
import api from '../lib/api';
import { setSelectedResumeId } from '../lib/resumeStore';
import { ResumeSection } from '../types';

export default function UploadPage() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [resume, setResume] = useState<any>(null);
  const [sections, setSections] = useState<ResumeSection[]>([]);
  const [saving, setSaving] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  const validateAndSet = (f: File) => {
    setError('');
    const ext = f.name.split('.').pop()?.toLowerCase();
    if (!ext || !['pdf', 'docx'].includes(ext)) {
      setError('Only PDF and DOCX files are supported.');
      return;
    }
    if (f.size > 8 * 1024 * 1024) {
      setError('File is too large. Maximum size is 8 MB.');
      return;
    }
    setFile(f);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) validateAndSet(f);
  };

  const upload = async () => {
    if (!file) return;
    setUploading(true);
    setError('');
    setSavedMsg('');
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('title', file.name.replace(/\.(pdf|docx)$/i, ''));
      const res = await api.post('/api/resumes/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      const r = res.data.resume;
      setResume(r);
      setSections(r.sections || []);
      setSelectedResumeId(r.id);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const updateSection = (idx: number, content: string) => {
    setSections(prev => prev.map((s, i) => i === idx ? { ...s, content } : s));
  };

  const saveCorrections = async () => {
    if (!resume) return;
    setSaving(true);
    setError('');
    try {
      const res = await api.put(`/api/resumes/${resume.id}`, {
        title: resume.title,
        sections: sections.map((s, i) => ({ key: s.key, label: s.label, content: s.content, order_index: i })),
      });
      setResume(res.data.resume);
      setSections(res.data.resume.sections || []);
      setSavedMsg('Corrections saved.');
      setTimeout(() => setSavedMsg(''), 2500);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Could not save corrections.');
    } finally {
      setSaving(false);
    }
  };

  const analyzeNow = async () => {
    if (!resume) return;
    setAnalyzing(true);
    setError('');
    try {
      // save first
      await api.put(`/api/resumes/${resume.id}`, {
        title: resume.title,
        sections: sections.map((s, i) => ({ key: s.key, label: s.label, content: s.content, order_index: i })),
      });
      await api.post(`/api/resumes/${resume.id}/analyze`);
      setSelectedResumeId(resume.id);
      navigate('/app/analysis');
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Upload Resume</h2>
        <p className="text-gray-400 mt-1">Upload a PDF or DOCX resume. We'll extract the text, identify sections, and let you correct anything.</p>
      </div>

      <div className="grid xl:grid-cols-2 gap-6">
        {/* Upload card */}
        <div className="card p-6">
          <h3 className="text-white font-semibold mb-4">1. Select your file</h3>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            className={`relative border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
              dragOver ? 'border-cyan-400 bg-cyan-500/10' : 'border-white/15 hover:border-cyan-400/40 hover:bg-white/[0.02]'
            }`}
          >
            <input ref={inputRef} type="file" accept=".pdf,.docx" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) validateAndSet(f); }} />
            <motion.div animate={dragOver ? { scale: 1.03 } : { scale: 1 }} className="flex flex-col items-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-600/30 to-cyan-500/20 border border-white/10 flex items-center justify-center text-cyan-300 mb-4">
                <UploadCloud size={28} />
              </div>
              <p className="text-white font-medium">Drag & drop your resume here</p>
              <p className="text-sm text-gray-400 mt-1">or click to browse. PDF or DOCX, up to 8 MB.</p>
            </motion.div>

            {/* Scanning animation overlay */}
            <AnimatePresence>
              {uploading && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 rounded-2xl bg-navy-900/80 backdrop-blur-sm flex flex-col items-center justify-center">
                  <div className="relative w-20 h-24 border border-cyan-400/40 rounded-lg bg-white/5 overflow-hidden mb-4">
                    <div className="p-2 space-y-1.5">
                      <div className="h-1.5 bg-white/20 rounded w-3/4" />
                      <div className="h-1.5 bg-white/10 rounded w-full" />
                      <div className="h-1.5 bg-white/10 rounded w-5/6" />
                      <div className="h-1.5 bg-white/10 rounded w-2/3" />
                      <div className="h-1.5 bg-white/10 rounded w-full" />
                    </div>
                    <motion.div
                      className="absolute left-0 right-0 h-0.5 bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.9)]"
                      animate={{ top: ['0%', '100%', '0%'] }}
                      transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }}
                    />
                  </div>
                  <p className="text-cyan-200 text-sm font-medium">Scanning document...</p>
                  <p className="text-gray-400 text-xs mt-1">Extracting text and sections</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {file && !uploading && (
            <div className="mt-4 flex items-center justify-between gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="flex items-center gap-3 min-w-0">
                <FileText size={20} className="text-cyan-300 flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm text-white truncate">{file.name}</p>
                  <p className="text-xs text-gray-500">{(file.size / 1024).toFixed(0)} KB</p>
                </div>
              </div>
              <button onClick={(e) => { e.stopPropagation(); setFile(null); }} className="text-gray-400 hover:text-white p-1"><X size={16} /></button>
            </div>
          )}

          {error && <div className="mt-4 text-sm text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl px-4 py-3 flex gap-2"><AlertCircle size={16} className="mt-0.5 flex-shrink-0" />{error}</div>}

          <div className="mt-5 flex gap-3">
            <button onClick={upload} disabled={!file || uploading} className="btn-primary">
              {uploading ? <Loader2 size={18} className="animate-spin" /> : <ScanLine size={18} />}
              {uploading ? 'Processing...' : 'Upload & Parse'}
            </button>
            {resume && (
              <span className="inline-flex items-center gap-2 text-sm text-emerald-300">
                <CheckCircle2 size={16} /> Parsed successfully
              </span>
            )}
          </div>
        </div>

        {/* Tips */}
        <div className="card p-6">
          <h3 className="text-white font-semibold mb-4">What happens next</h3>
          <div className="space-y-4">
            {[
              { title: 'Text extraction', desc: 'We extract text from your PDF or DOCX. For best results, use a text-based resume (not a scanned image).' },
              { title: 'Section detection', desc: 'We identify common sections like Education, Skills, Projects, and Experience. You can correct anything.' },
              { title: 'Explainable analysis', desc: 'Scores are calculated using transparent heuristics (completeness, clarity, keywords). We do not claim ATS guarantees.' },
              { title: 'You stay in control', desc: 'Suggestions never invent metrics or experience. You decide what to accept, edit, or reject.' },
            ].map((t, i) => (
              <div key={t.title} className="flex gap-4">
                <div className="w-7 h-7 rounded-full bg-cyan-500/10 border border-cyan-400/20 text-cyan-300 flex items-center justify-center text-xs font-semibold flex-shrink-0">{i+1}</div>
                <div>
                  <p className="text-sm text-white font-medium">{t.title}</p>
                  <p className="text-sm text-gray-400 mt-0.5">{t.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Parsed sections / manual correction */}
      {resume && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
            <div>
              <h3 className="text-white font-semibold text-lg">2. Review & correct extracted sections</h3>
              <p className="text-sm text-gray-400 mt-1">If something was parsed incorrectly, edit it below before running analysis.</p>
            </div>
            <div className="flex gap-3">
              <button onClick={saveCorrections} disabled={saving} className="btn-secondary">
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save corrections
              </button>
              <button onClick={analyzeNow} disabled={analyzing} className="btn-primary">
                {analyzing ? <Loader2 size={16} className="animate-spin" /> : <ScanLine size={16} />} {analyzing ? 'Analyzing...' : 'Analyze Now'}
              </button>
            </div>
          </div>
          {savedMsg && <div className="mb-4 text-sm text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-4 py-2">{savedMsg}</div>}
          <div className="grid md:grid-cols-2 gap-4">
            {sections.map((s, idx) => (
              <div key={s.key} className="bg-navy-900/60 border border-white/10 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium text-cyan-200">{s.label}</label>
                  <span className="text-[11px] text-gray-500">{s.content.trim() ? `${s.content.trim().split(/\s+/).length} words` : 'Empty'}</span>
                </div>
                <textarea
                  className="w-full bg-transparent border border-white/5 rounded-lg p-3 text-sm text-gray-200 placeholder:text-gray-600 focus:outline-none focus:ring-1 focus:ring-cyan-500/40 min-h-[120px] resize-y"
                  value={s.content}
                  onChange={(e) => updateSection(idx, e.target.value)}
                  placeholder={`Enter ${s.label.toLowerCase()}...`}
                />
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
}
