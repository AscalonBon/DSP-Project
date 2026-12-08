import { Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import SiteLayout from './components/SiteLayout.jsx'
import AboutPage from './pages/AboutPage.jsx'
import AnalysisReportPage from './pages/AnalysisReportPage.jsx'
import AnalyzePage from './pages/AnalyzePage.jsx'
import { LoginPage, RegisterPage } from './pages/AuthPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import FaqPage from './pages/FaqPage.jsx'
import HistoryPage from './pages/HistoryPage.jsx'
import HomePage from './pages/HomePage.jsx'
import HowPage from './pages/HowPage.jsx'
import OnboardingPage from './pages/OnboardingPage.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import SafetyPage from './pages/SafetyPage.jsx'

function App() {
  return (
    <SiteLayout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/how" element={<HowPage />} />
        <Route path="/safety" element={<SafetyPage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Logged in, but onboarding not required yet */}
        <Route element={<ProtectedRoute requireOnboarded={false} />}>
          <Route path="/onboarding" element={<OnboardingPage />} />
        </Route>

        {/* Logged in AND onboarding (profile + consent) completed */}
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/analyze" element={<AnalyzePage />} />
          <Route path="/analyses" element={<HistoryPage />} />
          <Route path="/analyses/:id" element={<AnalysisReportPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>

        <Route path="*" element={<HomePage />} />
      </Routes>
    </SiteLayout>
  )
}

export default App
