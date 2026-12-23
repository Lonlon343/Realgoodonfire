import { useState } from 'react';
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

function App() {
  // Public legal pages (/datenschutz, /konto-loeschen, /nutzungsregeln) bypass the desktop
  // landing page, login and Firebase. The path is read once on load.
  const [legalPage] = useState(() => getLegalPage(window.location.pathname));
  const [activeTab, setActiveTab] = useState('home');
  const [reviewedProduct, setReviewedProduct] = useState(null);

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
