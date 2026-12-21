import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, Upload, FileSearch, Flame, Sparkles, Briefcase,
  PenSquare, GitCompareArrows, Download, History, LogOut, Brain, Menu, X
} from 'lucide-react';
import { clearAuth, getUser } from '../lib/auth';
import { useState } from 'react';

const navItems = [
  { to: '/app/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/app/upload', label: 'Upload Resume', icon: Upload },
  { to: '/app/analysis', label: 'Analysis Report', icon: FileSearch },
  { to: '/app/heatmap', label: 'Resume Heatmap', icon: Flame },
  { to: '/app/enhancer', label: 'Content Enhancer', icon: Sparkles },
  { to: '/app/job-match', label: 'Job Optimizer', icon: Briefcase },
  { to: '/app/editor', label: 'Resume Editor', icon: PenSquare },
  { to: '/app/compare', label: 'Version Compare', icon: GitCompareArrows },
  { to: '/app/export', label: 'Export Studio', icon: Download },
  { to: '/app/history', label: 'History', icon: History },
];

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getUser();
  const [mobileOpen, setMobileOpen] = useState(false);

  const logout = () => {
    clearAuth();
    navigate('/login');
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 py-6 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-electric-500 flex items-center justify-center shadow-glow">
            <Brain size={22} className="text-white" />
          </div>
          <div>
            <div className="text-white font-bold text-lg leading-tight">CareerIQ</div>
            <div className="text-[11px] text-cyan-200/70 tracking-wide">Resume Intelligence</div>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-200 ${
                  isActive
                    ? 'bg-gradient-to-r from-violet-600/30 to-cyan-500/10 text-white border border-cyan-400/20 shadow-glow'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`
              }
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10">
        <div className="px-3 py-2 mb-3 rounded-xl bg-white/5 border border-white/5">
          <div className="text-sm text-white font-medium truncate">{user?.name || 'User'}</div>
          <div className="text-xs text-gray-400 truncate">{user?.email}</div>
        </div>
        <button onClick={logout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-gray-400 hover:text-white hover:bg-white/5 transition">
          <LogOut size={18} />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-navy-950 text-gray-100 flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-72 bg-navy-900/80 border-r border-white/10 backdrop-blur-md sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="lg:hidden fixed inset-0 bg-black/50 z-40"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }}
              transition={{ type: 'tween', duration: 0.25 }}
              className="lg:hidden fixed left-0 top-0 bottom-0 w-72 bg-navy-900 border-r border-white/10 z-50"
            >
              <button onClick={() => setMobileOpen(false)} className="absolute top-4 right-4 text-gray-400 hover:text-white">
                <X size={20} />
              </button>
              <SidebarContent />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="flex-1 min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-navy-950/70 backdrop-blur-md border-b border-white/5 px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button className="lg:hidden text-gray-300 hover:text-white" onClick={() => setMobileOpen(true)}>
              <Menu size={22} />
            </button>
            <div>
              <h1 className="text-white font-semibold text-lg">
                {navItems.find(n => location.pathname.startsWith(n.to))?.label || 'CareerIQ'}
              </h1>
              <p className="text-xs text-gray-500 hidden sm:block">AI-powered resume intelligence</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-400/20 text-cyan-300 text-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
              Analysis engine ready
            </div>
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25 }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
