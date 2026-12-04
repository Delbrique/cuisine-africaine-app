// src/App.js
import React, { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom';
import { Button } from '@mui/material';
import { ThemeProvider, useColorScheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { SnackbarProvider, closeSnackbar, enqueueSnackbar } from 'notistack';

import theme from './theme/theme';
import { AuthProvider, PublicOnly, RequireAuth } from './auth/AuthContext';
import { ConfirmProvider } from './components/ui';
import SplashScreen from './components/SplashScreen';
import IntroSplash from './components/IntroSplash';
import { applyUpdate } from './serviceWorkerRegistration';
import Seo from './components/Seo';

const DESC_ACCUEIL = 'Planifiez les repas africains de votre famille : menus de la semaine, liste de marché automatique, stock, recettes (ndolé, poulet DG, eru, mafé…) et assistant IA. Gratuit.';

const AccueilPage = lazy(() => import('./pages/AccueilPage'));
const LoginPage = lazy(() => import('./components/LoginPage'));
const InscriptionPage = lazy(() => import('./components/InscriptionPage'));
const ConfigurerFamillePage = lazy(() => import('./pages/ConfigurerFamillePage'));
const FamilleDashboardLayout = lazy(() => import('./pages/Dashboard/FamilleDashboardLayout'));

/** Propose de recharger quand une nouvelle version de la PWA est disponible. */
function UpdateNotifier() {
  useEffect(() => {
    const onUpdate = (e) => {
      // Juste après l'ouverture (rien en cours de saisie) : on passe directement à la nouvelle version.
      if (performance.now() < 15000) { applyUpdate(e.detail); return; }
      // Sinon : bouton « Mettre à jour », et mise à jour automatique dès que l'app passe en arrière-plan.
      const auto = () => {
        if (document.visibilityState !== 'hidden') return;
        document.removeEventListener('visibilitychange', auto);
        applyUpdate(e.detail);
      };
      document.addEventListener('visibilitychange', auto);
      enqueueSnackbar('Une nouvelle version est disponible.', {
        variant: 'info',
        persist: true,
        action: (key) => (
          <Button color="inherit" size="small" onClick={() => { closeSnackbar(key); applyUpdate(e.detail); }}>
            Mettre à jour
          </Button>
        ),
      });
    };
    window.addEventListener('sw-update', onUpdate);
    return () => window.removeEventListener('sw-update', onUpdate);
  }, []);
  return null;
}

/** Aligne la couleur de la barre d'état (PWA) sur le thème choisi (en pause pendant l'intro). */
function ThemeColorSync({ paused }) {
  const { colorScheme } = useColorScheme();
  useEffect(() => {
    if (!colorScheme || paused) return;
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
      m.setAttribute('content', colorScheme === 'dark' ? '#1A120D' : '#C2461A');
      m.removeAttribute('media');
    });
  }, [colorScheme, paused]);
  return null;
}

function App() {
  // Intro « braise » : une fois par chargement de page (pas à chaque navigation ni Suspense).
  const [showIntro, setShowIntro] = useState(true);
  return (
    // Thème clair par défaut (même si le téléphone est en mode sombre) ; le sombre reste au choix.
    // Nouvelle clé de stockage : tout le monde repart sur le clair une fois.
    <ThemeProvider theme={theme} defaultMode="light" modeStorageKey="libiyo-theme">
      <CssBaseline enableColorScheme />
      <ThemeColorSync paused={showIntro} />
      {showIntro && <IntroSplash onDone={() => setShowIntro(false)} />}
      <SnackbarProvider
        maxSnack={3}
        autoHideDuration={3500}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        style={{ borderRadius: 14, fontWeight: 600, fontFamily: 'inherit' }}
      >
        <ConfirmProvider>
          <AuthProvider>
            <UpdateNotifier />
            <Router>
              <Suspense fallback={<SplashScreen />}>
                <Routes>
                  {/* Vitrine publique (indexée par Google) ; un utilisateur connecté va directement au tableau de bord. */}
                  <Route path="/" element={<PublicOnly><Seo title="Planning des repas africains en famille" description={DESC_ACCUEIL} path="/" /><AccueilPage /></PublicOnly>} />
                  <Route path="/login" element={<PublicOnly><Seo title="Connexion" description="Connectez-vous à Libiyo pour retrouver le planning des repas, la liste de marché et le stock de votre famille." path="/login" /><LoginPage /></PublicOnly>} />
                  <Route path="/inscription" element={<PublicOnly><Seo title="Créer un compte gratuit" description="Inscrivez-vous gratuitement à Libiyo et organisez les repas africains de toute votre famille : menus, liste de marché, stock." path="/inscription" /><InscriptionPage /></PublicOnly>} />
                  <Route path="/configurer-famille" element={<RequireAuth><Seo title="Configurer ma famille" path="/configurer-famille" noindex /><ConfigurerFamillePage /></RequireAuth>} />
                  <Route path="/famille-dashboard/*" element={<RequireAuth><Seo title="Mon espace famille" path="/famille-dashboard" noindex /><FamilleDashboardLayout /></RequireAuth>} />
                  <Route path="*" element={<Navigate to="/famille-dashboard" replace />} />
                </Routes>
              </Suspense>
            </Router>
          </AuthProvider>
        </ConfirmProvider>
      </SnackbarProvider>
    </ThemeProvider>
  );
}

export default App;
