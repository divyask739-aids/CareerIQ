import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, Loader2, ArrowUpRight } from 'lucide-react';
import api from '../lib/api';
import { setSelectedResumeId } from '../lib/resumeStore';

export default function HistoryPage() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/api/history').then(r => setItems(r.data.history || [])).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const open = (resumeId: number) => {
    setSelectedResumeId(resumeId);
    navigate('/app/analysis');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white flex items-center gap-2"><Clock className="text-cyan-400" /> Analysis History</h2>
        <p className="text-gray-400 mt-1">A record of your resume analyses and scores over time.</p>
      </div>

      <div className="card p-6">
        {loading ? (
          <div className="flex items-center gap-3 text-gray-400 py-10 justify-center"><Loader2 className="animate-spin" /> Loading history...</div>
        ) : items.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <p className="text-gray-300 font-medium">No analysis history yet</p>
            <p className="text-sm mt-1">Run an analysis on a resume to see it here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-white/10">
                  <th className="py-3 pr-4 font-medium">Date</th>
                  <th className="py-3 pr-4 font-medium">Resume</th>
                  <th className="py-3 pr-4 font-medium">Overall Score</th>
                  <th className="py-3 pr-4 font-medium">ATS Score</th>
                  <th className="py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((h) => (
                  <tr key={h.report_id} className="border-b border-white/5 hover:bg-white/[0.02]">
                    <td className="py-3 pr-4 text-gray-400">{new Date(h.created_at).toLocaleString()}</td>
                    <td className="py-3 pr-4 text-white font-medium">{h.resume_title}</td>
                    <td className="py-3 pr-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${h.overall_score >= 75 ? 'bg-emerald-500/10 text-emerald-300' : h.overall_score >= 50 ? 'bg-amber-500/10 text-amber-300' : 'bg-rose-500/10 text-rose-300'}`}>
                        {h.overall_score}/100
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-gray-300">{h.ats_score != null ? `${h.ats_score}/100` : '—'}</td>
                    <td className="py-3">
                      <button onClick={() => open(h.resume_id)} className="text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1 font-medium">
                        Open <ArrowUpRight size={14} />
                      </button>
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
