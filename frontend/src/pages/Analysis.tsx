import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Loader2, Play, AlertCircle, CheckCircle2, Info, TrendingUp } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts';
import api from '../lib/api';
import { getSelectedResumeId, setSelectedResumeId } from '../lib/resumeStore';
import ScoreRing from '../components/ScoreRing';
import { AnalysisReport } from '../types';

export default function AnalysisPage() {
  const [resumeId, setResumeId] = useState<number | null>(getSelectedResumeId());
  const [resumes, setResumes] = useState<any[]>([]);
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { api.get('/api/resumes').then(r => setResumes(r.data.resumes || [])).catch(() => {}); }, []);

  useEffect(() => {
    if (!resumeId) return;
    setLoading(true);
    setError('');
    api.get(`/api/resumes/${resumeId}/analysis/latest`)
      .then(r => setReport(r.data.report))
      .catch(() => setReport(null))
      .finally(() => setLoading(false));
  }, [resumeId]);

  const runAnalysis = async () => {
    if (!resumeId) return;
    setRunning(true);
    setError('');
    try {
      const r = await api.post(`/api/resumes/${resumeId}/analyze`);
      setReport(r.data.report);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Analysis failed.');
    } finally {
      setRunning(false);
    }
  };

  const sectionData = report ? Object.entries(report.section_scores).map(([k, v]) => ({
    name: k.charAt(0).toUpperCase() + k.slice(1),
    score: v as number,
    key: k,
  })) : [];

  const barColor = (score: number) => score >= 75 ? '#22d3ee' : score >= 50 ? '#a78bfa' : '#fb7185';

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Resume Analysis Report</h2>
          <p className="text-gray-400 mt-1">Explainable, heuristic-based scoring. This score does not guarantee ATS selection.</p>
        </div>
        <div className="flex gap-3 items-center">
          <select
            className="input w-auto min-w-[220px]"
            value={resumeId ?? ''}
            onChange={(e) => { const v = Number(e.target.value); setResumeId(v); setSelectedResumeId(v); }}
          >
            <option value="" disabled>Select a resume</option>
            {resumes.map(r => <option key={r.id} value={r.id}>{r.title}</option>)}
          </select>
          <button onClick={runAnalysis} disabled={!resumeId || running} className="btn-primary">
            {running ? <Loader2 size={18} className="animate-spin" /> : <Play size={18} />}
            {running ? 'Analyzing...' : 'Run Analysis'}
          </button>
        </div>
      </div>

      {error && <div className="text-sm text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl px-4 py-3 flex gap-2"><AlertCircle size={16} className="mt-0.5" />{error}</div>}

      {!resumeId && (
        <div className="card p-10 text-center">
          <p className="text-gray-300">Select a resume to view its analysis.</p>
        </div>
      )}

      {loading && <div className="card p-10 flex items-center justify-center text-gray-400 gap-3"><Loader2 className="animate-spin" /> Loading analysis...</div>}

      {report && !loading && (
        <>
          {/* Top summary */}
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="card p-6 flex flex-col items-center justify-center">
              <ScoreRing score={report.overall_score} size={170} label="Overall Resume Score" />
              <p className="text-xs text-gray-500 mt-4 text-center max-w-xs">
                Weighted heuristic score based on completeness, clarity, and best practices. Not an ATS guarantee.
              </p>
            </div>
            <div className="lg:col-span-2 card p-6">
              <h3 className="text-white font-semibold mb-4">Section Scores</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sectionData} layout="vertical" margin={{ left: 10, right: 20, top: 5, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
                    <XAxis type="number" domain={[0, 100]} stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis type="category" dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} width={90} />
                    <Tooltip contentStyle={{ background: '#121936', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', color: '#fff' }} />
                    <Bar dataKey="score" radius={[0, 6, 6, 0]} barSize={18}>
                      {sectionData.map((entry, index) => <Cell key={index} fill={barColor(entry.score)} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Strengths / Weaknesses */}
          <div className="grid md:grid-cols-2 gap-6">
            <div className="card p-6">
              <h3 className="text-white font-semibold mb-4 flex items-center gap-2"><CheckCircle2 size={18} className="text-emerald-400" /> Strengths</h3>
              <ul className="space-y-3">
                {report.strengths.map((s, i) => (
                  <motion.li key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="flex gap-3 text-sm text-gray-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-2 flex-shrink-0" />
                    {s}
                  </motion.li>
                ))}
              </ul>
            </div>
            <div className="card p-6">
              <h3 className="text-white font-semibold mb-4 flex items-center gap-2"><AlertCircle size={18} className="text-amber-400" /> Areas to Improve</h3>
              <ul className="space-y-3">
                {report.weaknesses.map((w, i) => (
                  <motion.li key={i} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="flex gap-3 text-sm text-gray-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-2 flex-shrink-0" />
                    {w}
                  </motion.li>
                ))}
              </ul>
            </div>
          </div>

          {/* Recommendations */}
          <div className="card p-6">
            <h3 className="text-white font-semibold mb-4 flex items-center gap-2"><TrendingUp size={18} className="text-cyan-400" /> Actionable Recommendations</h3>
            <div className="grid md:grid-cols-2 gap-4">
              {report.recommendations.map((r: any, i: number) => (
                <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                  className="p-4 rounded-xl bg-white/[0.03] border border-white/10">
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                      r.priority === 'high' ? 'bg-rose-500/10 text-rose-300 border-rose-400/20' :
                      r.priority === 'medium' ? 'bg-amber-500/10 text-amber-300 border-amber-400/20' :
                      'bg-slate-500/10 text-slate-300 border-slate-400/20'
                    }`}>{r.priority}</span>
                    <span className="text-xs text-gray-500">{r.section}</span>
                  </div>
                  <p className="text-sm text-white">{r.text}</p>
                  <p className="text-xs text-gray-400 mt-2">{r.reason}</p>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Score explanations */}
          <div className="card p-6">
            <h3 className="text-white font-semibold mb-2 flex items-center gap-2"><Info size={18} className="text-cyan-400" /> How Scores Are Calculated</h3>
            <p className="text-sm text-gray-400 mb-5">
              {report.score_explanations?.overall?.formula || 'Scores are based on weighted heuristics.'}
              <span className="block mt-1 text-amber-200/80">{report.score_explanations?.overall?.note}</span>
            </p>
            <div className="grid md:grid-cols-2 gap-4">
              {Object.entries(report.score_explanations || {}).filter(([k]) => k !== 'overall').map(([key, val]: any) => (
                <div key={key} className="p-4 rounded-xl bg-navy-900/60 border border-white/5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-white capitalize">{key}</span>
                    <span className="text-sm font-semibold text-cyan-300">{val?.score ?? report.section_scores?.[key] ?? 0}/100</span>
                  </div>
                  <p className="text-xs text-gray-400 leading-relaxed">{val?.how_calculated}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
