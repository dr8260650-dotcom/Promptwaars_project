import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthPage } from './components/AuthPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { PublicPortfolioView } from './components/PublicPortfolioView';
import { ToastProvider } from './components/Toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CareerDataProvider } from './context/CareerDataContext';
import { ThemeProvider } from './context/ThemeContext';
import { AssistantPage } from './pages/AssistantPage';
import { CareerDiscoveryPage } from './pages/CareerDiscoveryPage';
import { DashboardPage } from './pages/DashboardPage';
import { JobsPage } from './pages/JobsPage';
import { LearningPage } from './pages/LearningPage';
import { PortfolioPage } from './pages/PortfolioPage';
import { SettingsPage } from './pages/SettingsPage';
import type { NavSection } from './types/career';

function AppRouter() {
  const { user, loading } = useAuth();
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedRoleForLearning, setSelectedRoleForLearning] = useState<string>('');
  const [publicPortfolioUid, setPublicPortfolioUid] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    return params.get('portfolio');
  });

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      setPublicPortfolioUid(params.get('portfolio'));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (publicPortfolioUid) {
    return (
      <PublicPortfolioView
        uid={publicPortfolioUid}
        onExit={() => {
          const url = new URL(window.location.href);
          url.searchParams.delete('portfolio');
          window.history.pushState({}, '', url.toString());
          setPublicPortfolioUid(null);
        }}
      />
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-600 dark:text-slate-300">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
          <span>Loading AI Career OS...</span>
        </div>
      </div>
    );
  }

  // Protected route gate: unauthenticated or unverified users stay on AuthPage
  if (!user || !user.emailVerified) {
    return <AuthPage />;
  }

  return (
    <Layout activeSection={activeSection} onNavigate={setActiveSection}>
      {activeSection === 'dashboard' && <DashboardPage onNavigate={setActiveSection} />}
      {activeSection === 'discovery' && (
        <CareerDiscoveryPage
          onNavigate={setActiveSection}
          onSelectRoleForLearning={(role) => setSelectedRoleForLearning(role)}
        />
      )}
      {activeSection === 'learning' && <LearningPage initialTargetRole={selectedRoleForLearning} />}
      {activeSection === 'portfolio' && (
        <PortfolioPage
          onOpenPublicPortfolio={(uid) => {
            const url = new URL(window.location.href);
            url.searchParams.set('portfolio', uid);
            window.history.pushState({}, '', url.toString());
            setPublicPortfolioUid(uid);
          }}
        />
      )}
      {activeSection === 'jobs' && <JobsPage />}
      {activeSection === 'assistant' && <AssistantPage />}
      {activeSection === 'settings' && <SettingsPage />}
    </Layout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <CareerDataProvider>
              <AppRouter />
            </CareerDataProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
