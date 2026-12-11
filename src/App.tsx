import React, { useEffect, useState } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Sidebar } from './components/layout/Sidebar';
import { Dashboard } from './pages/Dashboard';
import { NewAdmission } from './pages/NewAdmission';
import { StudentList } from './pages/StudentList';
import { StudentDetail } from './pages/StudentDetail';
import { Courses } from './pages/Courses';
import { Batches } from './pages/Batches';
import { Payments } from './pages/Payments';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';
import { ExamsPage } from './features/exams/pages/ExamsPage';
import { Login } from './pages/Login';
import { supabase } from './lib/supabaseClient';
import { Session } from '@supabase/supabase-js';
import { NotificationProvider } from './context/NotificationContext';

export const App: React.FC = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    // 2. Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center text-on-surface">
        <div className="flex flex-col items-center gap-3">
          <span className="material-symbols-outlined animate-spin text-[32px] text-primary">
            progress_activity
          </span>
          <p className="font-body-md text-body-md text-secondary">Initializing application...</p>
        </div>
      </div>
    );
  }

  // If unauthenticated, display Login page
  if (!session) {
    return <Login onLoginSuccess={() => setLoading(false)} />;
  }

  return (
    <NotificationProvider>
      <HashRouter>
        <div className="flex min-h-screen bg-surface-bright text-on-surface font-sans antialiased selection:bg-primary-container selection:text-on-primary-container">
          {/* Shared Sidebar */}
          <Sidebar />

          {/* Main Content View Container */}
          <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/admissions/new" element={<NewAdmission />} />
              <Route path="/students" element={<StudentList />} />
              <Route path="/students/:id" element={<StudentDetail />} />
              <Route path="/courses" element={<Courses />} />
              <Route path="/batches" element={<Batches />} />
              <Route path="/payments" element={<Payments />} />
              <Route path="/exams" element={<ExamsPage />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </div>
      </HashRouter>
    </NotificationProvider>
  );
};


export default App;
