import { useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminLogin } from './components/AdminLogin';
import { ParticipantPortal } from './components/ParticipantPortal';
import type { AdminUser } from './types';

const ADMIN_SESSION_KEY = 'takhian_cert_admin_session';

function getTrainingIdFromUrl(): string | null {
  const searchParams = new URLSearchParams(window.location.search);
  const direct =
    searchParams.get('trainingId') ||
    searchParams.get('training') ||
    searchParams.get('id');
  if (direct && direct.trim()) {
    return direct.trim();
  }

  const hash = window.location.hash || '';
  if (hash) {
    const qIdx = hash.indexOf('?');
    const hashQuery = qIdx >= 0 ? hash.slice(qIdx + 1) : hash.replace(/^#\/?/, '');
    const hashParams = new URLSearchParams(hashQuery);
    const fromHash =
      hashParams.get('trainingId') || hashParams.get('training') || hashParams.get('id');
    if (fromHash && fromHash.trim()) {
      return fromHash.trim();
    }
  }
  return null;
}

export default function App() {
  const [trainingId, setTrainingId] = useState<string | null>(() => getTrainingIdFromUrl());
  const [adminUser, setAdminUser] = useState<AdminUser | null>(() => {
    try {
      const saved = sessionStorage.getItem(ADMIN_SESSION_KEY);
      return saved ? (JSON.parse(saved) as AdminUser) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const handlePopState = () => {
      setTrainingId(getTrainingIdFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handlePopState);
    };
  }, []);

  const handleLoginSuccess = (user: AdminUser) => {
    setAdminUser(user);
    try {
      sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(user));
    } catch {
      // Ignore storage error
    }
  };

  const handleLogout = () => {
    setAdminUser(null);
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // Ignore storage error
    }
  };

  const navigateToRegistration = (id: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('trainingId', id);
    window.history.pushState({}, '', url.toString());
    setTrainingId(id);
  };

  const navigateToAdmin = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('trainingId');
    url.searchParams.delete('training');
    url.searchParams.delete('id');
    url.hash = '';
    window.history.pushState({}, '', url.toString());
    setTrainingId(null);
  };

  if (trainingId) {
    return (
      <ParticipantPortal
        trainingId={trainingId}
        onBackToAdmin={adminUser ? navigateToAdmin : undefined}
        isAdminLoggedIn={Boolean(adminUser)}
      />
    );
  }

  if (!adminUser) {
    return <AdminLogin onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <AdminDashboard
      user={adminUser}
      onLogout={handleLogout}
      onOpenRegistration={navigateToRegistration}
    />
  );
}
