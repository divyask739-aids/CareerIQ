import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Brain, ArrowRight, FileSearch, Sparkles, Target, ShieldCheck, ScanLine, BarChart3 } from 'lucide-react';

const features = [
  { icon: FileSearch, title: 'Deep Resume Analysis', desc: 'Section-by-section scoring with transparent explanations of how each score is calculated.' },
  { icon: ScanLine, title: 'ATS Compatibility', desc: 'Heuristic checks for structure, headings, parseability, and formatting signals.' },
  { icon: Sparkles, title: 'AI Content Enhancer', desc: 'Improve wording and clarity without inventing metrics or fake experience.' },
  { icon: Target, title: 'Job Match Optimizer', desc: 'Compare your resume to a job description and surface real keyword gaps.' },
  { icon: BarChart3, title: 'Heatmap & Quality Checks', desc: 'Visualize strong and weak areas, grammar issues, and repeated phrases.' },
  { icon: ShieldCheck, title: 'Secure & Private', desc: 'Your resume data is isolated to your account and stored securely.' },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-navy-950 text-white overflow-x-hidden">
      <div className="absolute inset-0 bg-hero-radial pointer-events-none" />
      <div className="absolute top-20 left-1/4 w-72 h-72 bg-violet-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 right-1/4 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

      <header className="relative z-10 max-w-7xl mx-auto px-6 py-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-electric-500 flex items-center justify-center shadow-glow">
            <Brain size={22} />
          </div>
          <span className="text-xl font-bold">CareerIQ</span>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/login" className="text-sm text-gray-300 hover:text-white px-4 py-2">Sign in</Link>
          <Link to="/register" className="btn-primary text-sm py-2">Get Started <ArrowRight size={16} /></Link>
        </div>
      </header>

      <main className="relative z-10">
        <section className="max-w-7xl mx-auto px-6 pt-16 pb-20 lg:pt-24 lg:pb-28">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-400/20 text-cyan-300 text-xs mb-6">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                AI-powered resume intelligence
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-tight">
                Make your resume
                <span className="block bg-gradient-to-r from-violet-400 to-cyan-300 bg-clip-text text-transparent">impossible to ignore.</span>
              </h1>
              <p className="mt-6 text-lg text-gray-300 max-w-xl">
                CareerIQ analyzes your resume with transparent, explainable scoring. Find weak spots, improve wording,
                match job descriptions, and export a polished, ATS-friendly PDF.
              </p>
              <div className="mt-8 flex flex-wrap gap-4">
                <Link to="/register" className="btn-primary">
                  Analyze My Resume <ArrowRight size={18} />
                </Link>
                <a href="#features" className="btn-secondary">See Features</a>
              </div>
              <p className="mt-5 text-xs text-gray-500">
                Honest analysis. No fake metrics. No guaranteed ATS claims.
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, delay: 0.15 }}
              className="relative"
            >
              <div className="card p-6 lg:p-8 border-cyan-400/10">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <div className="text-sm text-gray-400">Resume Quality Score</div>
                    <div className="text-white font-semibold mt-1">Software_Engineer_Resume.pdf</div>
                  </div>
                  <div className="px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-300 text-xs border border-emerald-400/20">Analyzed</div>
                </div>
                <div className="flex items-end gap-6">
                  <div className="relative w-32 h-32">
                    <svg viewBox="0 0 120 120" className="transform -rotate-90">
                      <circle cx="60" cy="60" r="52" stroke="rgba(255,255,255,0.08)" strokeWidth="10" fill="none" />
                      <motion.circle cx="60" cy="60" r="52" stroke="#22d3ee" strokeWidth="10" fill="none" strokeLinecap="round"
                        strokeDasharray={2 * Math.PI * 52}
                        initial={{ strokeDashoffset: 2 * Math.PI * 52 }}
                        animate={{ strokeDashoffset: 2 * Math.PI * 52 * (1 - 0.82) }}
                        transition={{ duration: 1.4, ease: 'easeOut', delay: 0.4 }} />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-3xl font-bold">82</span>
                      <span className="text-[10px] text-gray-400">/100</span>
                    </div>
                  </div>
                  <div className="flex-1 space-y-3">
                    {[
                      { label: 'Skills', val: 90, color: 'bg-cyan-400' },
                      { label: 'Projects', val: 78, color: 'bg-violet-400' },
                      { label: 'Experience', val: 72, color: 'bg-indigo-400' },
                      { label: 'Summary', val: 65, color: 'bg-fuchsia-400' },
                    ].map((b, i) => (
                      <div key={b.label}>
                        <div className="flex justify-between text-xs text-gray-400 mb-1"><span>{b.label}</span><span>{b.val}</span></div>
                        <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                          <motion.div className={`h-full ${b.color} rounded-full`} initial={{ width: 0 }} animate={{ width: `${b.val}%` }} transition={{ duration: 0.8, delay: 0.5 + i * 0.1 }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/20">
                    <div className="text-xs text-emerald-300 font-medium">Strength</div>
                    <div className="text-xs text-gray-300 mt-1">Clear project descriptions with technologies.</div>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/20">
                    <div className="text-xs text-amber-300 font-medium">Improve</div>
                    <div className="text-xs text-gray-300 mt-1">Add measurable outcomes to experience bullets.</div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        <section id="features" className="max-w-7xl mx-auto px-6 pb-24">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold">Everything you need to refine your resume</h2>
            <p className="mt-4 text-gray-400 max-w-2xl mx-auto">Built for resume intelligence only — no distractions, just practical tools that help you present your real experience better.</p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((f, i) => {
              const Icon = f.icon;
              return (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.05 }}
                  className="card p-6 hover:border-cyan-400/20 transition-colors"
                >
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-violet-600/30 to-cyan-500/20 border border-white/10 flex items-center justify-center text-cyan-300 mb-4">
                    <Icon size={20} />
                  </div>
                  <h3 className="text-white font-semibold text-lg">{f.title}</h3>
                  <p className="mt-2 text-sm text-gray-400 leading-relaxed">{f.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </section>

        <section className="max-w-5xl mx-auto px-6 pb-24">
          <div className="card p-8 lg:p-12 text-center bg-gradient-to-r from-violet-900/30 to-cyan-900/20 border-cyan-400/10">
            <h2 className="text-3xl font-bold">Ready to see what your resume is really saying?</h2>
            <p className="mt-4 text-gray-300 max-w-2xl mx-auto">Upload your resume, get explainable feedback, and export a stronger version — all in one place.</p>
            <Link to="/register" className="btn-primary mt-8">Create Free Account <ArrowRight size={18} /></Link>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/10 py-8 px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-gray-500">
          <div className="flex items-center gap-2">
            <Brain size={16} className="text-cyan-400" />
            <span>CareerIQ</span>
          </div>
          <p>Resume intelligence platform. Scores are heuristic and explainable — not hiring guarantees.</p>
        </div>
      </footer>
    </div>
  );
}
