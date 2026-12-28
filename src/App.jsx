import React, { useCallback, useEffect, useState } from 'react';
import InstallGate, { isStandaloneMode } from './components/InstallGate.jsx';
import LoginScreen from './components/LoginScreen.jsx';
import BottomNav from './components/BottomNav.jsx';
import InteractiveTour from './components/InteractiveTour.jsx';
import DashboardView from './components/DashboardView.jsx';
import AppealWizardView from './components/AppealWizardView.jsx';
import AppealsListView from './components/AppealsListView.jsx';
import GuideView from './components/GuideView.jsx';
import ProfileView from './components/ProfileView.jsx';
import AdminView from './components/AdminView.jsx';
import { apiRequest } from './utils/api.js';

const EMPTY_STATS = {
  total: 0,
  rascunho: 0,
  pronto: 0,
  protocolado: 0,
  deferido: 0,
  indeferido: 0,
  total_points: 0,
  urgent_deadlines: 0,
  has_ppd_alert: false,
};

export default function App() {
  const [installed, setInstalled] = useState(() => isStandaloneMode());
  const [bootLoading, setBootLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [pushEnabled, setPushEnabled] = useState(false);

  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'appeals' | 'new' | 'guide' | 'profile' | 'admin'
  const [appeals, setAppeals] = useState([]);
  const [stats, setStats] = useState(EMPTY_STATS);
  const [wizardContext, setWizardContext] = useState({
    appeal: null,
    initialType: 'defesa_previa',
    initialCategory: 'erro_dados',
  });
  const [tourOpen, setTourOpen] = useState(false);

  const clearAccountState = useCallback(() => {
    setUser(null);
    setAppeals([]);
    setStats(EMPTY_STATS);
    setPushEnabled(false);
    setTourOpen(false);
    setActiveTab('home');
    setWizardContext({ appeal: null, initialType: 'defesa_previa', initialCategory: 'erro_dados' });
  }, []);

  const loadUserWorkspace = useCallback(async () => {
    const [appealsRes, statsRes, pushRes] = await Promise.all([
      apiRequest('/api/appeals'),
      apiRequest('/api/stats'),
      apiRequest('/api/push/status').catch(() => ({ enabled: false })),
    ]);
    setAppeals(appealsRes.appeals || []);
    setStats(statsRes.stats || EMPTY_STATS);
    setPushEnabled(Boolean(pushRes.enabled));
  }, []);

  useEffect(() => {
    let mounted = true;

    const bootstrap = async () => {
      // Verifica se já há tab na URL (vinda de clique em notificação push)
      const params = new URLSearchParams(window.location.search);
      const urlTab = params.get('tab');
      if (urlTab && ['home', 'appeals', 'guide', 'profile'].includes(urlTab)) {
        setActiveTab(urlTab);
      }

      try {
        const res = await apiRequest('/api/auth/me');
        if (!mounted) return;
        setUser(res.user);
        setPushEnabled(Boolean(res.push_enabled));
        await loadUserWorkspace();
        if (!res.user.tutorial_completed) {
          setTimeout(() => {
            if (mounted) setTourOpen(true);
          }, 450);
        }
      } catch {
        if (mounted) clearAccountState();
      } finally {
        if (mounted) setBootLoading(false);
      }
    };

    bootstrap();
    return () => {
      mounted = false;
    };
  }, [clearAccountState, loadUserWorkspace]);

  const handleAuthenticated = async (authenticatedUser) => {
    setUser(authenticatedUser);
    setActiveTab('home');
    await loadUserWorkspace();
    if (!authenticatedUser.tutorial_completed) {
      setTimeout(() => setTourOpen(true), 450);
    }
  };

  const handleLogout = async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => {});
    clearAccountState();
  };

  const handleCloseTour = async (persist) => {
    setTourOpen(false);
    if (persist && user && !user.tutorial_completed) {
      try {
        const res = await apiRequest('/api/auth/complete-tutorial', { method: 'POST' });
        setUser(res.user);
      } catch {
        // Silencioso
      }
    }
  };

  const handleStartNew = (type = 'defesa_previa', category = 'erro_dados') => {
    setWizardContext({ appeal: null, initialType: type, initialCategory: category });
    setActiveTab('new');
  };

  const handleEditAppeal = (appeal) => {
    setWizardContext({
      appeal,
      initialType: appeal.appeal_type,
      initialCategory: appeal.infraction_category,
    });
    setActiveTab('new');
  };

  const handleSaveAppeal = async (payload) => {
    let res;
    if (payload.id) {
      res = await apiRequest(`/api/appeals/${payload.id}`, {
        method: 'PUT',
        body: payload,
      });
    } else {
      res = await apiRequest('/api/appeals', {
        method: 'POST',
        body: payload,
      });
    }
    await loadUserWorkspace();
    return res.appeal;
  };

  const handleDeleteAppeal = async (id) => {
    await apiRequest(`/api/appeals/${id}`, { method: 'DELETE' });
    await loadUserWorkspace();
  };

  const handleUpdateAppealStatus = async (id, status, protocolNumber) => {
    await apiRequest(`/api/appeals/${id}/status`, {
      method: 'PATCH',
      body: { status, protocol_number: protocolNumber },
    });
    await loadUserWorkspace();
  };

  // Gate OBRIGATÓRIO de instalação do PWA (iOS e Android) antes de liberar o login
  if (!installed) {
    return <InstallGate onInstalled={() => setInstalled(true)} />;
  }

  if (bootLoading) {
    return (
      <div className="min-h-screen bg-brand-navy flex flex-col items-center justify-center text-white">
        <div className="w-16 h-16 rounded-2xl overflow-hidden shadow-xl ring-2 ring-white/15 mb-4 animate-pulse">
          <img src="/logo.webp" alt="DefesaCerta" className="w-full h-full object-cover" />
        </div>
        <p className="text-xs text-slate-300 font-medium">Carregando DefesaCerta...</p>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onAuthenticated={handleAuthenticated} />;
  }

  const showBottomNav = activeTab !== 'new' && activeTab !== 'admin';

  return (
    <div className="min-h-screen bg-brand-surface max-w-lg mx-auto relative shadow-2xl shadow-slate-900/5">
      <main className={showBottomNav ? 'pb-nav-safe' : ''}>
        {activeTab === 'home' && (
          <DashboardView
            user={user}
            stats={stats}
            appeals={appeals}
            pushEnabled={pushEnabled}
            onStartNew={handleStartNew}
            onOpenAppeal={handleEditAppeal}
            onGoToAppeals={() => setActiveTab('appeals')}
            onGoToProfile={() => setActiveTab('profile')}
          />
        )}

        {activeTab === 'appeals' && (
          <AppealsListView
            appeals={appeals}
            onNew={() => handleStartNew('defesa_previa', 'erro_dados')}
            onEdit={handleEditAppeal}
            onDelete={handleDeleteAppeal}
            onUpdateStatus={handleUpdateAppealStatus}
          />
        )}

        {activeTab === 'new' && (
          <AppealWizardView
            user={user}
            initialAppeal={wizardContext.appeal}
            initialType={wizardContext.initialType}
            initialCategory={wizardContext.initialCategory}
            onSave={handleSaveAppeal}
            onCancel={() => setActiveTab('home')}
          />
        )}

        {activeTab === 'guide' && <GuideView />}

        {activeTab === 'profile' && (
          <ProfileView
            user={user}
            pushEnabled={pushEnabled}
            onPushChange={setPushEnabled}
            onOpenAdmin={() => setActiveTab('admin')}
            onStartTour={() => {
              setActiveTab('home');
              setTimeout(() => setTourOpen(true), 200);
            }}
            onLogout={handleLogout}
          />
        )}

        {activeTab === 'admin' && user.role === 'admin' && (
          <AdminView
            onBack={() => setActiveTab('profile')}
            onStartTour={() => {
              setActiveTab('home');
              setTimeout(() => setTourOpen(true), 200);
            }}
          />
        )}
      </main>

      {showBottomNav && (
        <BottomNav
          activeTab={activeTab}
          onChange={(tab) => {
            if (tab === 'new') {
              handleStartNew('defesa_previa', 'erro_dados');
            } else {
              setActiveTab(tab);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
        />
      )}

      <InteractiveTour open={tourOpen} onClose={handleCloseTour} />
    </div>
  );
}
