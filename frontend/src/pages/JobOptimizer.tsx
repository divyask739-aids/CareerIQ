import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Briefcase, Loader2, Target, CheckCircle2, AlertTriangle, Lightbulb } from 'lucide-react';
import api from '../lib/api';
import { getSelectedResumeId, setSelectedResumeId } from '../lib/resumeStore';

export default function JobOptimizerPage() {
  const [resumeId, setResumeId] = useState<number | null>(getSelectedResumeId());
  const [resumes, setResumes] = useState<any[]>([]);
  const [jobTitle, setJobTitle] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => { api.get('/api/resumes').then(r => setResumes(r.data.resumes || [])).catch(() => {}); }, []);

  const runMatch = async () => {
    if (!resumeId) { setError('Select a resume first.'); return; }
    if (jobDescription.trim().length < 30) { setError('Please paste a more detailed job description.'); return; }
    setLoading(true); setError(''); setResult(null);
    try {
      const r = await api.post(`/api/resumes/${resumeId}/job-match`, { job_title: jobTitle || 'Target Role', job_description: jobDescription });
      setResult(r.data.result);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Job match failed.');
    } finally {
      setLoading(false);
    }
  };

  const scoreColor = (s: number) => s >= 70 ? 'text-emerald-300' : s >= 45 ? 'text-amber-300' : 'text-rose-300';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white flex items-center gap-2"><Briefcase className="text-cyan-400" /> Job Description Optimizer</h2>
        <p className="text-gray-400 mt-1">Compare your resume against a job description. Recommendations only highlight skills you already have — never add skills you don't possess.</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card p-6 space-y-4">
          <div>
            <label className="label">Resume</label>
            <select className="input" value={resumeId ?? ''} onChange={(e) => { const v = Number(e.target.value); setResumeId(v); setSelectedResumeId(v); }}>
              <option value="" disabled>Select a resume</option>
              {resumes.map(r => <option key={r.id} value={r.id}>{r.title}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Job title (optional)</label>
            <input className="input" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder="e.g. Frontend Developer" />
          </div>
          <div>
            <label className="label">Job description</label>
            <textarea className="input min-h-[260px]" value={jobDescription} onChange={(e) => setJobDescription(e.target.value)} placeholder="Paste the job description here..." />
          </div>
          {error && <div className="text-sm text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl px-4 py-3">{error}</div>}
          <button onClick={runMatch} disabled={loading} className="btn-primary">
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Target size={18} />}
            {loading ? 'Analyzing match...' : 'Analyze Match'}
          </button>
        </div>

        <div className="card p-6">
          {!result && !loading && (
            <div className="h-full min-h-[300px] flex items-center justify-center text-center text-gray-400">
              <div>
                <Target size={30} className="mx-auto mb-3 text-cyan-400/60" />
                <p className="font-medium text-gray-300">No match report yet</p>
                <p className="text-sm mt-1">Paste a job description and run the analysis.</p>
              </div>
            </div>
          )}
          {loading && <div className="space-y-3">{[1,2,3,4].map(i => <div key={i} className="h-16 bg-white/5 rounded-xl animate-pulse" />)}</div>}
          {result && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
              <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-white/[0.03] border border-white/10">
                <div>
                  <p className="text-sm text-gray-400">Keyword Match Score</p>
                  <p className={`text-3xl font-bold ${scoreColor(result.match_score)}`}>{result.match_score}<span className="text-base text-gray-500">/100</span></p>
                </div>
                <div className="text-xs text-gray-500 max-w-xs text-right">{result.match_score_note}</div>
              </div>

              <div>
                <h4 className="text-sm font-medium text-emerald-300 mb-2 flex items-center gap-2"><CheckCircle2 size={16} /> Matching keywords ({result.matching_keywords?.length || 0})</h4>
                <div className="flex flex-wrap gap-2">
                  {(result.matching_keywords || []).slice(0, 30).map((k: string) => (
                    <span key={k} className="px-2.5 py-1 rounded-full text-xs bg-emerald-500/10 text-emerald-200 border border-emerald-400/20">{k}</span>
                  ))}
                  {(!result.matching_keywords || result.matching_keywords.length === 0) && <span className="text-sm text-gray-500">None detected.</span>}
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium text-amber-300 mb-2 flex items-center gap-2"><AlertTriangle size={16} /> Missing / under-represented keywords ({result.missing_keywords?.length || 0})</h4>
                <div className="flex flex-wrap gap-2">
                  {(result.missing_keywords || []).slice(0, 30).map((k: string) => (
                    <span key={k} className="px-2.5 py-1 rounded-full text-xs bg-amber-500/10 text-amber-200 border border-amber-400/20">{k}</span>
                  ))}
                </div>
                {result.missing_but_present_in_resume?.length > 0 && (
                  <p className="text-xs text-gray-400 mt-2">Present in your resume but could be highlighted better: <span className="text-gray-300">{result.missing_but_present_in_resume.slice(0,10).join(', ')}</span></p>
                )}
              </div>

              <div>
                <h4 className="text-sm font-medium text-cyan-300 mb-2">Relevant existing skills</h4>
                <div className="flex flex-wrap gap-2">
                  {(result.relevant_existing_skills || []).map((k: string) => (
                    <span key={k} className="px-2.5 py-1 rounded-full text-xs bg-cyan-500/10 text-cyan-200 border border-cyan-400/20">{k}</span>
                  ))}
                  {(!result.relevant_existing_skills || result.relevant_existing_skills.length === 0) && <span className="text-sm text-gray-500">No direct skill overlap detected.</span>}
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {result && (
        <div className="card p-6">
          <h3 className="text-white font-semibold mb-4 flex items-center gap-2"><Lightbulb size={18} className="text-amber-300" /> Section-specific Recommendations</h3>
          <div className="grid md:grid-cols-2 gap-4">
            {(result.section_recommendations || []).map((r: any, i: number) => (
              <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="p-4 rounded-xl bg-white/[0.03] border border-white/10">
                <div className="text-xs text-cyan-300 uppercase tracking-wider mb-2">{r.section}</div>
                <p className="text-sm text-white">{r.recommendation}</p>
                <p className="text-xs text-gray-400 mt-2">{r.reason}</p>
                <p className="text-xs text-gray-500 mt-1"><span className="text-gray-400">Action:</span> {r.example_action}</p>
              </motion.div>
            ))}
          </div>
          <p className="text-xs text-amber-200/80 mt-4 bg-amber-500/10 border border-amber-500/20 rounded-lg p-3">{result.important_note}</p>
        </div>
      )}
    </div>
  );
}
