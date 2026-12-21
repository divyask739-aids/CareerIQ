import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Loader2, AlertCircle, Flame, ShieldCheck, Bug, CheckCircle2 } from 'lucide-react';
import api from '../lib/api';
import { getSelectedResumeId, setSelectedResumeId } from '../lib/resumeStore';
import { AnalysisReport, HeatmapItem } from '../types';

const statusStyles: Record<string, { bg: string; border: string; text: string; label: string; bar: string }> = {
  strong: { bg: 'bg-emerald-500/10', border: 'border-emerald-400/30', text: 'text-emerald-300', label: 'Strong', bar: 'bg-emerald-400' },
  moderate: { bg: 'bg-amber-500/10', border: 'border-amber-400/30', text: 'text-amber-300', label: 'Moderate', bar: 'bg-amber-400' },
  weak: { bg: 'bg-rose-500/10', border: 'border-rose-400/30', text: 'text-rose-300', label: 'Weak', bar: 'bg-rose-400' },
  missing: { bg: 'bg-slate-500/10', border: 'border-slate-400/30', text: 'text-slate-300', label: 'Missing', bar: 'bg-slate-400' },
};

export default function HeatmapPage() {
  const [resumeId, setResumeId] = useState<number | null>(getSelectedResumeId());
  const [resumes, setResumes] = useState<any[]>([]);
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<HeatmapItem | null>(null);
  const [error, setError] = useState('');

  useEffect(() => { api.get('/api/resumes').then(r => setResumes(r.data.resumes || [])).catch(() => {}); }, []);

  useEffect(() => {
    if (!resumeId) return;
    setLoading(true); setError('');
    api.get(`/api/resumes/${resumeId}/analysis/latest`)
      .then(r => { setReport(r.data.report); setSelected(r.data.report.heatmap?.[0] || null); })
      .catch(() => { setReport(null); setError('No analysis found for this resume. Run analysis first.'); })
      .finally(() => setLoading(false));
  }, [resumeId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2"><Flame className="text-orange-400" /> Resume Heatmap</h2>
          <p className="text-gray-400 mt-1">Visualize strong and weak sections. Click a section to see details.</p>
        </div>
        <select className="input w-auto min-w-[220px]" value={resumeId ?? ''} onChange={(e) => { const v = Number(e.target.value); setResumeId(v); setSelectedResumeId(v); }}>
          <option value="" disabled>Select a resume</option>
          {resumes.map(r => <option key={r.id} value={r.id}>{r.title}</option>)}
        </select>
      </div>

      {error && <div className="text-sm text-amber-200 bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-3 flex gap-2"><AlertCircle size={16} className="mt-0.5" />{error}</div>}
      {loading && <div className="card p-10 flex items-center justify-center text-gray-400 gap-3"><Loader2 className="animate-spin" /> Loading heatmap...</div>}

      {report && !loading && (
        <div className="grid xl:grid-cols-5 gap-6">
          {/* Heatmap grid */}
          <div className="xl:col-span-3 card p-6">
            <h3 className="text-white font-semibold mb-4">Section Heatmap</h3>
            <div className="space-y-3">
              {(report.heatmap || []).map((item, i) => {
                const st = statusStyles[item.status] || statusStyles.weak;
                const isSel = selected?.section_key === item.section_key;
                return (
                  <motion.button
                    key={item.section_key}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.04 }}
                    onClick={() => setSelected(item)}
                    className={`w-full text-left p-4 rounded-xl border transition-all ${st.bg} ${isSel ? st.border + ' ring-1 ring-white/20' : 'border-white/5 hover:border-white/20'}`}
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <span className={`w-2.5 h-2.5 rounded-full ${st.bar}`} />
                        <span className="text-white font-medium">{item.label}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${st.bg} ${st.text} border ${st.border}`}>{st.label}</span>
                        <span className="text-sm text-gray-300 w-12 text-right">{item.score}/100</span>
                      </div>
                    </div>
                    <div className="mt-3 h-1.5 bg-white/5 rounded-full overflow-hidden">
                      <motion.div className={`h-full ${st.bar} rounded-full`} initial={{ width: 0 }} animate={{ width: `${item.score}%` }} transition={{ duration: 0.7, delay: 0.1 + i * 0.04 }} />
                    </div>
                  </motion.button>
                );
              })}
            </div>
            <div className="mt-5 flex flex-wrap gap-4 text-xs text-gray-400">
              {Object.entries(statusStyles).map(([k, v]) => (
                <span key={k} className="flex items-center gap-2"><span className={`w-2 h-2 rounded-full ${v.bar}`} />{v.label}</span>
              ))}
            </div>
          </div>

          {/* Detail panel */}
          <div className="xl:col-span-2 space-y-6">
            <div className="card p-6 min-h-[260px]">
              <h3 className="text-white font-semibold mb-4">Section Details</h3>
              {selected ? (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-lg text-white font-medium">{selected.label}</span>
                    <span className={`text-xs px-2 py-1 rounded-full ${statusStyles[selected.status].bg} ${statusStyles[selected.status].text} border ${statusStyles[selected.status].border}`}>
                      {statusStyles[selected.status].label} · {selected.score}/100
                    </span>
                  </div>
                  <p className="text-sm text-gray-400 mb-4">{selected.suggestion}</p>
                  {selected.preview && (
                    <div className="mb-4">
                      <div className="text-xs text-gray-500 mb-1 uppercase tracking-wider">Preview</div>
                      <div className="text-sm text-gray-300 bg-navy-900/60 border border-white/5 rounded-lg p-3 whitespace-pre-wrap">{selected.preview}</div>
                    </div>
                  )}
                  {selected.issues.length > 0 && (
                    <div>
                      <div className="text-xs text-gray-500 mb-2 uppercase tracking-wider">Issues</div>
                      <ul className="space-y-2">
                        {selected.issues.map((iss, idx) => (
                          <li key={idx} className="text-sm text-amber-200/90 flex gap-2"><AlertCircle size={14} className="mt-0.5 flex-shrink-0" />{iss}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {selected.issues.length === 0 && selected.status === 'strong' && (
                    <div className="text-sm text-emerald-300 flex gap-2"><CheckCircle2 size={16} className="mt-0.5" /> No major issues detected in this section.</div>
                  )}
                </div>
              ) : (
                <p className="text-gray-400 text-sm">Select a section to see details.</p>
              )}
            </div>

            {/* ATS summary */}
            <div className="card p-6">
              <h3 className="text-white font-semibold mb-3 flex items-center gap-2"><ShieldCheck size={18} className="text-cyan-400" /> ATS Compatibility</h3>
              <div className="flex items-center gap-4 mb-4">
                <div className="text-3xl font-bold text-white">{report.ats_report?.overall_ats_score ?? 0}<span className="text-base text-gray-500">/100</span></div>
                <p className="text-xs text-gray-400">Heuristic ATS compatibility (not a guarantee of ATS selection).</p>
              </div>
              <div className="space-y-2">
                {Object.entries(report.ats_report?.categories || {}).map(([k, v]: any) => (
                  <div key={k}>
                    <div className="flex justify-between text-xs text-gray-400 mb-1">
                      <span className="capitalize">{k.replace(/_/g, ' ')}</span><span>{v.score}</span>
                    </div>
                    <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                      <div className="h-full bg-cyan-400 rounded-full" style={{ width: `${v.score}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quality issues */}
      {report && !loading && (
        <div className="card p-6">
          <h3 className="text-white font-semibold mb-4 flex items-center gap-2"><Bug size={18} className="text-violet-400" /> Quality Checker</h3>
          <p className="text-sm text-gray-400 mb-4">Spelling, grammar/style, vague phrases, formatting, and missing information detected by heuristic rules.</p>
          {(!report.quality_issues || report.quality_issues.length === 0) ? (
            <div className="text-sm text-emerald-300 flex gap-2"><CheckCircle2 size={16} /> No major quality issues detected by the built-in checks.</div>
          ) : (
            <div className="grid md:grid-cols-2 gap-3">
              {report.quality_issues.map((q, i) => (
                <div key={i} className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`text-[10px] uppercase px-2 py-0.5 rounded-full border ${
                      q.severity === 'high' ? 'bg-rose-500/10 text-rose-300 border-rose-400/20' :
                      q.severity === 'medium' ? 'bg-amber-500/10 text-amber-300 border-amber-400/20' :
                      'bg-slate-500/10 text-slate-300 border-slate-400/20'
                    }`}>{q.severity}</span>
                    <span className="text-xs text-gray-500">{q.type}</span>
                  </div>
                  <p className="text-sm text-white">{q.message}</p>
                  <p className="text-xs text-gray-400 mt-1">{q.suggestion}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
