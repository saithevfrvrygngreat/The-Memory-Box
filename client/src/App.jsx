import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Heart } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import Background3D from './components/Background3D.jsx';
import CursorHearts from './components/CursorHearts.jsx';
import FloatingHearts from './components/FloatingHearts.jsx';
import Navbar from './components/Navbar.jsx';
import WelcomeSplash from './components/WelcomeSplash.jsx';
import LoginPage from './pages/LoginPage.jsx';
import HomePage from './pages/HomePage.jsx';
import FolderPage from './pages/FolderPage.jsx';

function AppShell() {
  const { status, showWelcomeSplash, dismissWelcomeSplash } = useAuth();

  if (status === 'loading') {
    return (
      <div className="loading-screen">
        <div className="glass-card loading-card">
          <Heart size={32} className="pulse-heart" fill="currentColor" />
          <p>Opening our private album...</p>
        </div>
      </div>
    );
  }

  if (status !== 'authenticated') {
    return (
      <Routes>
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  }

  return (
    <div className="app-authenticated-shell">
      <WelcomeSplash visible={showWelcomeSplash} onFinish={dismissWelcomeSplash} />
      <Navbar />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/folder/:folderId" element={<FolderPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AuthProvider>
          <div className="app-root">
            <Background3D />
            <FloatingHearts />
            <CursorHearts />
            <div className="app-foreground">
              <AppShell />
            </div>
          </div>
        </AuthProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
