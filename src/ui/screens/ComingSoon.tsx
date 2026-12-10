import type { GameKey } from '../games';
import { gameName } from '../games';
import { EmptyNote } from '../ds/molecules';
import { SetupLayout } from '../ds/templates/SetupLayout';
import type { Navigate } from '../nav';

/** Placeholder for game screens that are not built yet; B7 replaces it per game. */
export default function ComingSoon({ gameKey, navigate }: { gameKey: GameKey; navigate: Navigate }) {
  const home = () => navigate({ name: 'home' });
  return (
    <SetupLayout title={gameName(gameKey)} gameKey={gameKey} onBack={home} startLabel="Back to home" onStart={home}>
      <EmptyNote>Coming soon.</EmptyNote>
    </SetupLayout>
  );
}
