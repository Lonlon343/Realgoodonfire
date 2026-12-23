import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import './App.css';
import { AuthProvider } from './context/AuthContext';
import { ShopProvider } from './context/ShopContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginModal } from './components/LoginModal';
import { MobileGate } from './components/MobileGate';
import { Navbar } from './components/layout/Navbar';
import { HomeView } from './views/HomeView';
import { HypeView } from './views/HypeView';
import { ProfileView } from './views/ProfileView';
import { ScannerView } from './views/ScannerView';
import { CommunityView } from './views/CommunityView';
import { RatingView } from './views/RatingView';
import { LegalPageView } from './views/LegalPageView';
import { getLegalPage } from './utils/legalRoutes';
import { backStack } from './utils/backStack';

function App() {
  // Public legal pages (/datenschutz, /konto-loeschen, /nutzungsregeln) bypass the desktop
  // landing page, login and Firebase. The path is read once on load.
  const [legalPage] = useState(() => getLegalPage(window.location.pathname));
  const [activeTab, setActiveTab] = useState('home');
  const [reviewedProduct, setReviewedProduct] = useState(null);
  const activeTabRef = useRef(activeTab);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  // Android back button (native app only; the web keeps the browser's own
  // history). Order: close the dialog or menu opened last, else return to the
  // Home tab, else send the app to the background like the system default
  // since Android 12 (minimizeApp keeps it warm instead of finishing it).
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;

    let handle = null;
    let isCancelled = false;

    CapacitorApp.addListener('backButton', () => {
      if (backStack.handleBack()) return;
      if (activeTabRef.current !== 'home') {
        setActiveTab('home');
        return;
      }
      // Should the plugin refuse, finishing the activity still lets the user out.
      CapacitorApp.minimizeApp()
        .catch((error) => {
          console.warn('minimizeApp failed, finishing the activity instead:', error);
          return CapacitorApp.exitApp();
        })
        .catch((error) => console.error('Leaving the app with back failed:', error));
    }).then((listenerHandle) => {
      if (isCancelled) {
        listenerHandle.remove();
      } else {
        handle = listenerHandle;
      }
    }).catch((error) => {
      // Without the listener the plugin's own handler does nothing at the root;
      // log it so a broken plugin install shows up in logcat.
      console.error('Back button listener could not be registered:', error);
    });

    return () => {
      isCancelled = true;
      handle?.remove();
    };
  }, []);

  const handleReviewSubmitted = (product) => {
    setReviewedProduct(product);
    setActiveTab('home');
  };

  const renderView = () => {
    switch (activeTab) {
      case 'home':
        return <HomeView onTabChange={setActiveTab} initialDetailProduct={reviewedProduct} onInitialDetailConsumed={() => setReviewedProduct(null)} />;
      case 'hype':
        return <HypeView />;
      case 'scanner':
        return <ScannerView onTabChange={setActiveTab} />;
      case 'community':
        return <CommunityView onTabChange={setActiveTab} />;
      case 'profile':
        return <ProfileView />;
      case 'rate':
        return <RatingView onTabChange={setActiveTab} onReviewSubmitted={handleReviewSubmitted} />;
      default:
        return <HomeView onTabChange={setActiveTab} initialDetailProduct={reviewedProduct} onInitialDetailConsumed={() => setReviewedProduct(null)} />;
    }
  };

  if (legalPage) {
    return (
      <ErrorBoundary>
        <LegalPageView page={legalPage} />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <MobileGate>
        <AuthProvider>
          <ShopProvider>
            <div className="min-h-screen bg-slate-50 pb-safe-24">
              {renderView()}
            </div>
            <Navbar activeTab={activeTab} onTabChange={setActiveTab} />
            <LoginModal />
          </ShopProvider>
        </AuthProvider>
      </MobileGate>
    </ErrorBoundary>
  );
}

export default App;
