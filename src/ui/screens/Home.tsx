import { useState } from 'react';
import { loadCurrent } from '../../storage/localGame';
import { pending } from '../../storage/outbox';
import type { Navigate } from '../nav';
import { GAMES, type GameKey } from '../games';
import { cachedPlayers } from '../playersCache';
import { AppScreen } from '../ds/templates/AppScreen';
import { GameCard } from '../ds/components/GameCard';
import { ResumeCard } from '../ds/components/ResumeCard';
import { BottomNav } from '../ds/components/BottomNav';
import Dartboard from '../ds/components/dartboard/Dartboard';
import { Banner, Stack, TopBar } from '../ds/molecules';
import { Button } from '../ds/atoms';
import AboutSheet from './AboutSheet';

export default function Home({ navigate }: { navigate: Navigate }) {
  const [aboutOpen, setAboutOpen] = useState(false);
  const current = loadCurrent();
  const queued = pending().length;
  // Stored games may hold a type the registry doesn't know: no Resume card then.
  const resumable = current ? GAMES.find((g) => g.key === (current.type as GameKey)) : undefined;
  const names = new Map(cachedPlayers().map((p) => [p.id, p.name]));

  return (
    <AppScreen
      top={<TopBar title="Darts games" large />}
      backdrop={<Dartboard size={520} numbers={false} />}
      nav={<BottomNav active="home" navigate={navigate} />}
    >
      {queued > 0 && (
        <div data-testid="pending-badge">
          <Banner tone="info">{queued} pending sync</Banner>
        </div>
      )}
      {current && resumable && (
        <ResumeCard
          gameKey={resumable.key}
          players={(current.game.playerIds ?? []).map((id) => names.get(id) ?? 'Player')}
          onResume={() => navigate({ name: resumable.game })}
        />
      )}
      <Stack>
        {GAMES.map((g) => (
          <GameCard key={g.key} meta={g} disabled={!g.available} onClick={() => navigate({ name: g.setup })} />
        ))}
      </Stack>
      <Button variant="text" onClick={() => setAboutOpen(true)}>
        About
      </Button>
      <AboutSheet open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </AppScreen>
  );
}
