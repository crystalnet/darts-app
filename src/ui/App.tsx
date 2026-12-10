import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import { flush } from '../storage/outbox';
import { isLoggedIn } from '../storage/session';
import type { Navigate, Screen } from './nav';
import Login from './screens/Login';
import Home from './screens/Home';
import X01Setup from './screens/X01Setup';
import X01Game from './screens/X01Game';
import AtcSetup from './screens/AtcSetup';
import AtcGame from './screens/AtcGame';
import HalveItSetup from './screens/HalveItSetup';
import HalveItGame from './screens/HalveItGame';
import G121Setup from './screens/G121Setup';
import G121Game from './screens/G121Game';
import ShanghaiSetup from './screens/ShanghaiSetup';
import ShanghaiGame from './screens/ShanghaiGame';
import Stats from './screens/Stats';
import History from './screens/History';

export function App() {
  const [screen, setScreen] = useState<Screen>(() => (isLoggedIn() ? { name: 'home' } : { name: 'login' }));
  // bumped after each flush; used as Home's key so it remounts and re-reads the pending badge
  const [syncTick, setSyncTick] = useState(0);
  const navigate: Navigate = setScreen;

  const sync = useCallback(async () => {
    try {
      const r = await flush(api.putGame);
      if (r === 'auth') setScreen({ name: 'login' });
    } catch {
      // flush is not expected to throw; never leave an unhandled rejection
    }
    setSyncTick((t) => t + 1);
  }, []);

  // Sync on every arrival at Home (incl. start): screens that enqueue (game Save/Quit) then
  // navigate home, and Home's badge must reflect the flush result, not the pre-flush outbox.
  useEffect(() => {
    if (screen.name === 'home') void sync();
  }, [screen.name, sync]);

  useEffect(() => {
    const onOnline = () => void sync();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [sync]);

  switch (screen.name) {
    case 'login':
      return (
        <Login
          onLoggedIn={async () => {
            await sync();
            setScreen((s) => (s.name === 'login' ? { name: 'home' } : s));
          }}
        />
      );
    case 'home':
      return <Home key={syncTick} navigate={navigate} />;
    case 'x01-setup':
      return <X01Setup navigate={navigate} />;
    case 'x01-game':
      return <X01Game navigate={navigate} />;
    case 'atc-setup':
      return <AtcSetup navigate={navigate} />;
    case 'atc-game':
      return <AtcGame navigate={navigate} />;
    // placeholders until B7 adds the real screens
    case '121-setup':
      return <G121Setup navigate={navigate} />;
    case '121-game':
      return <G121Game navigate={navigate} />;
    case 'shanghai-setup':
      return <ShanghaiSetup navigate={navigate} />;
    case 'shanghai-game':
      return <ShanghaiGame navigate={navigate} />;
    case 'halveit-setup':
      return <HalveItSetup navigate={navigate} />;
    case 'halveit-game':
      return <HalveItGame navigate={navigate} />;
    case 'stats':
      return <Stats navigate={navigate} />;
    case 'history':
      return <History navigate={navigate} />;
  }
}
