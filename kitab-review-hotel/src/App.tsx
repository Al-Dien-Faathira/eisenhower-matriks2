import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './state/auth';
import { DataProvider } from './state/data';
import { ToastProvider } from './state/toast';
import { applyTheme, getTheme } from './state/prefs';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LeafMark, Skeleton } from './components/ui';
import Login from './pages/Login';
import Home from './pages/Home';
import Cities from './pages/Cities';
import CityHotels from './pages/CityHotels';
import HotelDetail from './pages/HotelDetail';
import Compare from './pages/Compare';
import More from './pages/More';
import RequestReview from './pages/RequestReview';
import About from './pages/About';
import Settings from './pages/Settings';
import Guide from './pages/Guide';

// Halaman berat (peta & grafik developer) dimuat saat dibutuhkan.
const MapPage = lazy(() => import('./pages/MapPage'));
const Developer = lazy(() => import('./pages/Developer'));

function Splash() {
  return (
    <div className="grid min-h-[100dvh] place-items-center bg-moss-gradient">
      <div className="text-center text-cream-100">
        <LeafMark className="mx-auto h-16 w-16 animate-pulse" light />
        <p className="mt-6 text-[11px] text-cream-100/60">Version 1.0</p>
      </div>
    </div>
  );
}

function Gate() {
  const { status } = useAuth();
  const loc = useLocation();
  if (status === 'checking') return <Splash />;
  if (status === 'out') return <Login />;
  return (
    <AppShell>
      <ErrorBoundary resetKey={loc.pathname}>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/hotel" element={<Cities />} />
          <Route path="/hotel/semua" element={<CityHotels />} />
          <Route path="/hotel/kota/:city" element={<CityHotels />} />
          <Route path="/hotel/:id" element={<HotelDetail />} />
          <Route path="/bandingkan" element={<Compare />} />
          <Route path="/maps" element={<MapPage />} />
          <Route path="/lainnya" element={<More />} />
          <Route path="/request" element={<RequestReview />} />
          <Route path="/tentang" element={<About />} />
          <Route path="/setting" element={<Settings />} />
          <Route path="/panduan" element={<Guide />} />
          <Route path="/developer" element={<Developer />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      </ErrorBoundary>
    </AppShell>
  );
}

export default function App() {
  useEffect(() => {
    applyTheme();
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const on = () => getTheme() === 'system' && applyTheme('system');
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ToastProvider>
        <AuthProvider>
          <DataProvider>
            <Gate />
          </DataProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
