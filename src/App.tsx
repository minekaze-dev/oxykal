import React, { useState, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { RevenueCalculatorMain } from './components/RevenueCalculatorMain';
import { CustomerRegistrationPage } from './components/eregistration/CustomerRegistrationPage';
import { OxygenCockpit } from './components/eregistration/OxygenCockpit';

function AppRoutes() {
  const navigate = useNavigate();

  // Dark mode state persisted in localStorage
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('isp_crm_theme');
    if (saved !== null) return saved === 'dark';
    return false;
  });

  // Lifted Admin state preserved across router navigations
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [adminUser, setAdminUser] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('isp_crm_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('isp_crm_theme', 'light');
    }
  }, [darkMode]);

  const handleToggleDarkMode = () => {
    setDarkMode((prev) => !prev);
  };

  return (
    <Routes>
      <Route path="/registrasi" element={<CustomerRegistrationPage />} />
      <Route path="/registrasi-baru" element={<Navigate to="/registrasi" replace />} />
      <Route path="/registrasi-baru-oxygen" element={<Navigate to="/registrasi" replace />} />
      <Route path="/register" element={<Navigate to="/registrasi" replace />} />
      <Route path="/register/:token" element={<Navigate to="/registrasi" replace />} />
      <Route
        path="/cockpit/*"
        element={
          <OxygenCockpit
            isTabletAdmin={isAdmin}
            tabletAdminUser={adminUser}
            onReturnToTablet={() => navigate(isAdmin ? '/?view=cockpit' : '/')}
          />
        }
      />
      <Route
        path="*"
        element={
          <RevenueCalculatorMain
            darkMode={darkMode}
            onToggleDarkMode={handleToggleDarkMode}
            isAdmin={isAdmin}
            adminUser={adminUser}
            onAdminLoginSuccess={(userId) => {
              setIsAdmin(true);
              setAdminUser(userId);
            }}
            onAdminLogout={() => {
              setIsAdmin(false);
              setAdminUser(null);
            }}
            onOpenCockpit={(subPath) => navigate(subPath || '/cockpit')}
          />
        }
      />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
