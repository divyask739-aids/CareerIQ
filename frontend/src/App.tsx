import { Routes, Route, Navigate } from 'react-router-dom';
import type { ReactElement } from 'react';
import { isAuthed } from './lib/auth';
import Layout from './components/Layout';
import Landing from './pages/Landing';
import AuthPage from './pages/Auth';
import Dashboard from './pages/Dashboard';
import UploadPage from './pages/Upload';
import AnalysisPage from './pages/Analysis';
import HeatmapPage from './pages/Heatmap';
import EnhancerPage from './pages/Enhancer';
import JobOptimizerPage from './pages/JobOptimizer';
import EditorPage from './pages/Editor';
import ComparePage from './pages/Compare';
import ExportPage from './pages/ExportStudio';
import HistoryPage from './pages/History';

function Protected({ children }: { children: ReactElement }) {
  if (!isAuthed()) return <Navigate to="/login" replace />;
  return children;
}

function PublicOnly({ children }: { children: ReactElement }) {
  if (isAuthed()) return <Navigate to="/app/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<PublicOnly><AuthPage mode="login" /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><AuthPage mode="register" /></PublicOnly>} />

      <Route path="/app" element={<Protected><Layout /></Protected>}>
        <Route index element={<Navigate to="/app/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="upload" element={<UploadPage />} />
        <Route path="analysis" element={<AnalysisPage />} />
        <Route path="heatmap" element={<HeatmapPage />} />
        <Route path="enhancer" element={<EnhancerPage />} />
        <Route path="job-match" element={<JobOptimizerPage />} />
        <Route path="editor" element={<EditorPage />} />
        <Route path="compare" element={<ComparePage />} />
        <Route path="export" element={<ExportPage />} />
        <Route path="history" element={<HistoryPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

