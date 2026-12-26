import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { HomePage } from './pages/HomePage';
import { DailyPage } from './pages/DailyPage';
import { StudioPage } from './pages/StudioPage';
import { DropsPage } from './pages/DropsPage';
import { PassesPage } from './pages/PassesPage';
import { SupportPage } from './pages/SupportPage';
import { SwatchItem } from './utils/colorEngine';
import { CardThemeId } from './utils/paletteExport';
import { getSavedPiSession, PiSessionUser, signInWithPi } from './utils/piAuth';
import {
  loadShadeDayState,
  recordDailyRun,
  SavedDailyRun,
  SavedPalette,
  saveShadeDayState,
  SentCreatorTip,
  ShadeDayState,
  SupportSubmission,
} from './utils/storage';

const ROLES = ['Canvas', 'Surface', 'Primary', 'Accent', 'Ink'];

export function App() {
  const [user, setUser] = useState<PiSessionUser | null>(() => getSavedPiSession());
  const [signingIn, setSigningIn] = useState(false);
  const [state, setState] = useState<ShadeDayState>(() => loadShadeDayState());
  const [studioSeed, setStudioSeed] = useState<{
    swatches: SwatchItem[];
    name: string;
  } | null>(null);

  useEffect(() => {
    saveShadeDayState(state);
  }, [state]);

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      const session = await signInWithPi();
      setUser(session);
    } finally {
      setSigningIn(false);
    }
  };

  const handleCompleteRun = (run: SavedDailyRun) => {
    setState((prev) => recordDailyRun(prev, run));
  };

  const handleSelectTheme = (theme: CardThemeId) => {
    setState((prev) => ({ ...prev, selectedTheme: theme }));
  };

  const handleSavePalette = (palette: SavedPalette) => {
    setState((prev) => ({
      ...prev,
      savedPalettes: [palette, ...prev.savedPalettes],
    }));
  };

  const handleDeletePalette = (id: string) => {
    setState((prev) => ({
      ...prev,
      savedPalettes: prev.savedPalettes.filter((p) => p.id !== id),
    }));
  };

  const handleClaimDrop = (dateStr: string, palette: SavedPalette) => {
    setState((prev) => {
      if (prev.claimedDrops.includes(dateStr)) return prev;
      return {
        ...prev,
        claimedDrops: [dateStr, ...prev.claimedDrops],
        savedPalettes: [palette, ...prev.savedPalettes],
      };
    });
  };

  const handleRecordTip = (tip: SentCreatorTip) => {
    setState((prev) => ({
      ...prev,
      sentTips: [tip, ...prev.sentTips],
    }));
  };

  const handleUnlockSku = (sku: 'palette_pack' | 'archive_pass') => {
    setState((prev) => ({
      ...prev,
      entitlements: {
        ...prev.entitlements,
        [sku]: true,
      },
    }));
  };

  const handleSubmitTicket = (ticket: SupportSubmission) => {
    setState((prev) => ({
      ...prev,
      supportTickets: [ticket, ...prev.supportTickets],
    }));
  };

  const handleSendToStudio = (hexes: string[], title: string) => {
    const swatches: SwatchItem[] = hexes.slice(0, 5).map((hex, i) => ({
      role: ROLES[i] || `Color ${i + 1}`,
      hex: hex.toUpperCase(),
    }));
    setStudioSeed({ swatches, name: title });
  };

  return (
    <BrowserRouter>
      <AppShell user={user} streak={state.currentStreak} onSignIn={() => void handleSignIn()}>
        <Routes>
          <Route
            path="/"
            element={
              <HomePage
                user={user}
                onSignIn={handleSignIn}
                signingIn={signingIn}
              />
            }
          />
          <Route
            path="/daily"
            element={
              <DailyPage
                user={user}
                state={state}
                onCompleteRun={handleCompleteRun}
                onSelectTheme={handleSelectTheme}
                onSendToStudio={handleSendToStudio}
              />
            }
          />
          <Route
            path="/studio"
            element={
              <StudioPage
                key={studioSeed?.name ?? 'default'}
                state={state}
                initialSwatches={studioSeed?.swatches ?? null}
                initialName={studioSeed?.name ?? null}
                onSavePalette={handleSavePalette}
                onDeletePalette={handleDeletePalette}
              />
            }
          />
          <Route
            path="/drops"
            element={
              <DropsPage
                state={state}
                onClaimDrop={handleClaimDrop}
                onRecordTip={handleRecordTip}
                onSendToStudio={handleSendToStudio}
              />
            }
          />
          <Route
            path="/passes"
            element={
              <PassesPage state={state} onUnlockSku={handleUnlockSku} />
            }
          />
          <Route
            path="/support"
            element={
              <SupportPage state={state} onSubmitTicket={handleSubmitTicket} />
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}

export default App;
