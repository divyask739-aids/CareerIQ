import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Upload, FileSearch, Sparkles, Briefcase, ArrowRight, FileText, TrendingUp, Clock } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import api from '../lib/api';
import { getUser } from '../lib/auth';
import { setSelectedResumeId } from '../lib/resumeStore';

export default function Dashboard() {
  const user = getUser();
  const navigate = useNavigate();
  const [resumes, setResumes] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [rRes, hRes] = await Promise.all([
          api.get('/api/resumes'),
          api.get('/api/history'),
        ]);
        setResumes(rRes.data.resumes || []);
        setHistory(hRes.data.history || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const avgScore = resumes.filter(r => r.latest_score != null).length
    ? Math.round(resumes.filter(r => r.latest_score != null).reduce((a, r) => a + r.latest_score, 0) / resumes.filter(r => r.latest_score != null).length)
    : null;

  const chartData = [...history].reverse().slice(-10).map((h, i) => ({
    name: `#${i + 1}`,
    score: h.overall_score,
    label: h.resume_title?.slice(0, 12) || 'Resume',
  }));

  const openResume = (id: number) => {
    setSelectedResumeId(id);
    navigate('/app/analysis');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold text-white">Welcome back, {user?.name?.split(' ')[0] || 'there'} 👋</h2>
          <p className="text-gray-400 mt-1">Track your resume quality, run analysis, and optimize for your target roles.</p>
        </div>
        <Link to="/app/upload" className="btn-primary w-fit">
          <Upload size={18} /> Upload Resume
        </Link>
      </div>

      {/* Stats */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          { label: 'Total Resumes', value: resumes.length, icon: FileText, color: 'text-cyan-300', bg: 'bg-cyan-500/10' },
          { label: 'Average Score', value: avgScore != null ? `${avgScore}/100` : '—', icon: TrendingUp, color: 'text-violet-300', bg: 'bg-violet-500/10' },
          { label: 'Analyses Run', value: history.length, icon: FileSearch, color: 'text-emerald-300', bg: 'bg-emerald-500/10' },
          { label: 'Last Activity', value: history[0] ? new Date(history[0].created_at).toLocaleDateString() : '—', icon: Clock, color: 'text-amber-300', bg: 'bg-amber-500/10' },
        ].map((s, i) => {
          const Icon = s.icon;
          return (
            <motion.div key={s.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="card p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-400">{s.label}</p>
                  <p className="text-2xl font-bold text-white mt-2">{loading ? '...' : s.value}</p>
                </div>
                <div className={`w-11 h-11 rounded-xl ${s.bg} ${s.color} flex items-center justify-center`}>
                  <Icon size={20} />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="grid xl:grid-cols-3 gap-6">
        {/* Chart */}
        <div className="xl:col-span-2 card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-white font-semibold">Score Trend</h3>
              <p className="text-xs text-gray-500 mt-1">Recent analysis scores across your resumes</p>
            </div>
          </div>
          {chartData.length > 0 ? (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} domain={[0, 100]} />
                  <Tooltip contentStyle={{ background: '#121936', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', color: '#fff' }} />
                  <Area type="monotone" dataKey="score" stroke="#22d3ee" strokeWidth={2.5} fill="url(#scoreGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-72 flex items-center justify-center text-center">
              <div>
                <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-4 text-gray-400">
                  <TrendingUp size={24} />
                </div>
                <p className="text-gray-300 font-medium">No analysis data yet</p>
                <p className="text-sm text-gray-500 mt-1">Upload a resume and run analysis to see your score trend.</p>
              </div>
            </div>
          )}
        </div>

        {/* Quick actions */}
        <div className="card p-6">
          <h3 className="text-white font-semibold mb-4">Quick Actions</h3>
          <div className="space-y-3">
            {[
              { to: '/app/upload', icon: Upload, label: 'Upload a new resume', desc: 'PDF or DOCX', color: 'text-cyan-300' },
              { to: '/app/enhancer', icon: Sparkles, label: 'Enhance content', desc: 'Improve wording', color: 'text-violet-300' },
              { to: '/app/job-match', icon: Briefcase, label: 'Match a job description', desc: 'Find keyword gaps', color: 'text-emerald-300' },
              { to: '/app/compare', icon: FileSearch, label: 'Compare versions', desc: 'Track improvements', color: 'text-amber-300' },
            ].map((a) => {
              const Icon = a.icon;
              return (
                <Link key={a.to} to={a.to} className="flex items-center gap-4 p-3 rounded-xl hover:bg-white/5 border border-transparent hover:border-white/10 transition group">
                  <div className={`w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center ${a.color}`}>
                    <Icon size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-white font-medium">{a.label}</div>
                    <div className="text-xs text-gray-500">{a.desc}</div>
                  </div>
                  <ArrowRight size={16} className="text-gray-600 group-hover:text-gray-300 transition" />
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent resumes */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-white font-semibold">Your Resumes</h3>
          <Link to="/app/upload" className="text-sm text-cyan-300 hover:text-cyan-200">Upload new</Link>
        </div>
        {loading ? (
          <div className="space-y-3">
            {[1,2,3].map(i => <div key={i} className="h-16 rounded-xl bg-white/5 animate-pulse" />)}
          </div>
        ) : resumes.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-gray-300 font-medium">No resumes yet</p>
            <p className="text-sm text-gray-500 mt-1">Upload your first resume to get started.</p>
            <Link to="/app/upload" className="btn-primary mt-5 inline-flex"><Upload size={16} /> Upload Resume</Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-white/10">
                  <th className="py-3 pr-4 font-medium">Title</th>
                  <th className="py-3 pr-4 font-medium">File</th>
                  <th className="py-3 pr-4 font-medium">Score</th>
                  <th className="py-3 pr-4 font-medium">Updated</th>
                  <th className="py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {resumes.map((r) => (
                  <tr key={r.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                    <td className="py-3 pr-4 text-white font-medium">{r.title}</td>
                    <td className="py-3 pr-4 text-gray-400">{r.original_filename}</td>
                    <td className="py-3 pr-4">
                      {r.latest_score != null ? (
                        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${r.latest_score >= 75 ? 'bg-emerald-500/10 text-emerald-300' : r.latest_score >= 50 ? 'bg-amber-500/10 text-amber-300' : 'bg-rose-500/10 text-rose-300'}`}>
                          {r.latest_score}/100
                        </span>
                      ) : <span className="text-gray-500">Not analyzed</span>}
                    </td>
                    <td className="py-3 pr-4 text-gray-400">{new Date(r.updated_at).toLocaleDateString()}</td>
                    <td className="py-3">
                      <button onClick={() => openResume(r.id)} className="text-cyan-300 hover:text-cyan-200 font-medium">Open</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
