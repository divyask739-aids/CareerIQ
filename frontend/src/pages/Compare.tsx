import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { GitCompareArrows, Loader2, ArrowRight } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import api from '../lib/api';
import { getSelectedResumeId } from '../lib/resumeStore';

export default function ComparePage() {
  const [resumes, setResumes] = useState<any[]>([]);
  const [leftId, setLeftId] = useState<number | ''>('');
  const [rightId, setRightId] = useState<number | ''>('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/api/resumes').then(r => {
      const list = r.data.resumes || [];
      setResumes(list);
      const sel = getSelectedResumeId();
      if (sel && list.find((x: any) => x.id === sel)) setLeftId(sel);
      if (list.length > 1) setRightId(list[0].id === sel ? list[1].id : list[0].id);
    }).catch(() => {});
  }, []);

  const compare = async () => {
    if (!leftId || !rightId) { setError('Select two resumes to compare.'); return; }
    if (leftId === rightId) { setError('Please select two different resumes.'); return; }
    setLoading(true); setError(''); setResult(null);
    try {
      const r = await api.post('/api/resumes/compare', { left_resume_id: leftId, right_resume_id: rightId });
      setResult(r.data);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Comparison failed.');
    } finally {
      setLoading(false);
    }
  };

  const chartData = result?.section_comparison?.map((s: any) => ({
    section: s.section.charAt(0).toUpperCase() + s.section.slice(1),
    "Version A": s.left_score,
    "Version B": s.right_score,
  })) || [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white flex items-center gap-2"><GitCompareArrows className="text-violet-400" /> Version Comparison</h2>
        <p className="text-gray-400 mt-1">Compare two resume versions to see content changes and score improvements.</p>
      </div>

      <div className="card p-6">
        <div className="grid md:grid-cols-[1fr_auto_1fr_auto] gap-4 items-end">
          <div>
            <label className="label">Version A (baseline)</label>
            <select className="input" value={leftId} onChange={(e) => setLeftId(Number(e.target.value))}>
              <option value="" disabled>Select resume</option>
              {resumes.map(r => <option key={r.id} value={r.id}>{r.title}</option>)}
            </select>
          </div>
          <div className="hidden md:flex items-center justify-center pb-3 text-gray-500"><ArrowRight size={20} /></div>
          <div>
            <label className="label">Version B (comparison)</label>
            <select className="input" value={rightId} onChange={(e) => setRightId(Number(e.target.value))}>
              <option value="" disabled>Select resume</option>
              {resumes.map(r => <option key={r.id} value={r.id}>{r.title}</option>)}
            </select>
          </div>
          <button onClick={compare} disabled={loading} className="btn-primary h-[48px]">
            {loading ? <Loader2 size={18} className="animate-spin" /> : <GitCompareArrows size={18} />} Compare
          </button>
        </div>
        {error && <div className="mt-4 text-sm text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl px-4 py-3">{error}</div>}
      </div>

      {result && (
        <>
          <div className="grid md:grid-cols-3 gap-4">
            <div className="card p-5">
              <p className="text-sm text-gray-400">Version A Score</p>
              <p className="text-3xl font-bold text-white mt-1">{result.left.overall_score}<span className="text-base text-gray-500">/100</span></p>
              <p className="text-xs text-gray-500 mt-1">{result.left.title}</p>
            </div>
            <div className="card p-5">
              <p className="text-sm text-gray-400">Version B Score</p>
              <p className="text-3xl font-bold text-white mt-1">{result.right.overall_score}<span className="text-base text-gray-500">/100</span></p>
              <p className="text-xs text-gray-500 mt-1">{result.right.title}</p>
            </div>
            <div className="card p-5">
              <p className="text-sm text-gray-400">Overall Change</p>
              <p className={`text-3xl font-bold mt-1 ${result.overall_delta > 0 ? 'text-emerald-300' : result.overall_delta < 0 ? 'text-rose-300' : 'text-gray-300'}`}>
                {result.overall_delta > 0 ? '+' : ''}{result.overall_delta}
              </p>
              <p className="text-xs text-gray-500 mt-1">{result.overall_delta > 0 ? 'Improvement detected' : result.overall_delta < 0 ? 'Score decreased' : 'No change'}</p>
            </div>
          </div>

          <div className="card p-6">
            <h3 className="text-white font-semibold mb-4">Section Score Comparison</h3>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="section" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} domain={[0, 100]} />
                  <Tooltip contentStyle={{ background: '#121936', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', color: '#fff' }} />
                  <Legend />
                  <Bar dataKey="Version A" fill="#8b5cf6" radius={[4,4,0,0]} />
                  <Bar dataKey="Version B" fill="#22d3ee" radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card p-6">
            <h3 className="text-white font-semibold mb-4">Content Changes</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-500 border-b border-white/10">
                    <th className="py-3 pr-4 font-medium">Section</th>
                    <th className="py-3 pr-4 font-medium">Status</th>
                    <th className="py-3 pr-4 font-medium">A words</th>
                    <th className="py-3 pr-4 font-medium">B words</th>
                    <th className="py-3 font-medium">Score delta</th>
                  </tr>
                </thead>
                <tbody>
                  {result.content_changes.map((c: any) => {
                    const delta = result.section_comparison.find((s: any) => s.section === c.section)?.delta ?? 0;
                    return (
                      <tr key={c.section} className="border-b border-white/5">
                        <td className="py-3 pr-4 text-white capitalize">{c.section}</td>
                        <td className="py-3 pr-4">
                          <span className={`px-2 py-0.5 rounded-full text-xs border ${
                            c.status === 'unchanged' ? 'bg-slate-500/10 text-slate-300 border-slate-400/20' :
                            c.status === 'modified' ? 'bg-amber-500/10 text-amber-300 border-amber-400/20' :
                            c.status === 'added' ? 'bg-emerald-500/10 text-emerald-300 border-emerald-400/20' :
                            'bg-rose-500/10 text-rose-300 border-rose-400/20'
                          }`}>{c.status}</span>
                        </td>
                        <td className="py-3 pr-4 text-gray-400">{c.left_word_count}</td>
                        <td className="py-3 pr-4 text-gray-400">{c.right_word_count}</td>
                        <td className={`py-3 font-medium ${delta > 0 ? 'text-emerald-300' : delta < 0 ? 'text-rose-300' : 'text-gray-400'}`}>{delta > 0 ? '+' : ''}{delta}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
