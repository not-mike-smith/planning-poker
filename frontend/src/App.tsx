import { getSessionIdFromPath } from './lib/route.js';
import { SessionView } from './SessionView.js';

export function App() {
  const sessionId = getSessionIdFromPath(window.location.pathname);

  if (!sessionId) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Planning Poker is accessed via a session link shared by your team's Facilitator or Admin.
      </p>
    );
  }

  return <SessionView sessionId={sessionId} />;
}
