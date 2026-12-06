import { Route, Routes, Link, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import HomePage from './pages/HomePage.jsx';
import ScanPage from './pages/ScanPage.jsx';
import ReportPage from './pages/ReportPage.jsx';
import AssistantPage from './pages/AssistantPage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import FeedbackPage from './pages/FeedbackPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import FloatingAssistant from './components/FloatingAssistant.jsx';
import ScrollToTop from './components/ScrollToTop.jsx';
import BackToTop from './components/BackToTop.jsx';
import AnimatedBackground from './components/AnimatedBackground.jsx';

export default function App() {
  const { pathname } = useLocation();

  // The admin console is a separate full-screen app: no public navbar or footer
  if (pathname.startsWith('/admin')) {
    return (<><ScrollToTop /><AnimatedBackground /><div className="relative z-10"><AdminPage /></div><FloatingAssistant /></>);
  }

  return (
    <>
      <ScrollToTop />
      <AnimatedBackground />
      <div className="relative z-10 flex min-h-screen flex-col">
        <Navbar />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
          <div key={pathname} className="page-in">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/scan" element={<ScanPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/report" element={<ReportPage />} />
              <Route path="/assistant" element={<AssistantPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/feedback" element={<FeedbackPage />} />
              <Route path="*" element={<div className="py-20 text-center text-slate-400">Page not found. <Link className="text-emerald-400" to="/">Go to home page</Link></div>} />
            </Routes>
          </div>
        </main>
        <Footer />
        <FloatingAssistant />
        <BackToTop />
      </div>
    </>
  );
}