import { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Landing from './pages/Landing';

const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));
const About = lazy(() => import('./pages/About'));
const Terms = lazy(() => import('./pages/Terms'));
const Contact = lazy(() => import('./pages/Contact'));
const HowItWorks = lazy(() => import('./pages/HowItWorks'));
const PlayerAppShell = lazy(() => import('./components/PlayerAppShell'));
const PWAInstallPrompt = lazy(() => import('./components/PWAInstallPrompt'));

const PageLoader = () => (
  <div className="flex h-screen w-full items-center justify-center bg-[#fafafa]">
    <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#171717] border-t-transparent"></div>
  </div>
);

// Only mount PWA prompt if beforeinstallprompt is emitted or on idle
const DeferredPWAInstallPrompt = () => {
  const [shouldRender, setShouldRender] = useState(false);

  useEffect(() => {
    const handlePrompt = () => setShouldRender(true);
    window.addEventListener('beforeinstallprompt', handlePrompt, { once: true });

    // Idle fallback after 6s for devices that support install check
    let timerId;
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(() => setShouldRender(true), { timeout: 6000 });
    } else {
      timerId = setTimeout(() => setShouldRender(true), 6000);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      if (timerId) clearTimeout(timerId);
    };
  }, []);

  if (!shouldRender) return null;
  return <PWAInstallPrompt />;
};

const BlogHome = lazy(() => import('./pages/blog/BlogHome'));
const BlogPostPage = lazy(() => import('./pages/blog/BlogPostPage'));
const CategoryPage = lazy(() => import('./pages/blog/CategoryPage'));
const TagPage = lazy(() => import('./pages/blog/TagPage'));

function App() {
  return (
    <>
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/blog" element={<BlogHome />} />
          <Route path="/blog/:slug" element={<BlogPostPage />} />
          <Route path="/category/:category" element={<CategoryPage />} />
          <Route path="/tag/:tag" element={<TagPage />} />
          <Route path="/login/*" element={<Login />} />
          <Route path="/register/*" element={<Register />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/how" element={<Navigate to="/how-it-works" replace />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/privacy" element={<Navigate to="/privacy-policy" replace />} />
          <Route path="/about-us" element={<About />} />
          <Route path="/about" element={<Navigate to="/about-us" replace />} />
          <Route path="/terms-and-conditions" element={<Terms />} />
          <Route path="/terms" element={<Navigate to="/terms-and-conditions" replace />} />
          <Route path="/contact-us" element={<Contact />} />
          <Route path="/contact" element={<Navigate to="/contact-us" replace />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/find-music" element={<PlayerAppShell />} />
            <Route path="/find-music/playlist/:id" element={<PlayerAppShell />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <DeferredPWAInstallPrompt />
      </Suspense>
    </>
  );
}

export default App;
