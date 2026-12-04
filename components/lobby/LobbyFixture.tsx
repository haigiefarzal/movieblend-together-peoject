'use client';

import { useMemo } from 'react';
import { MOCK_SELF, mockLobbyState, mockTransport, type MockScenario } from '@/lib/lobby/client/mock';
import { LobbyView, type LobbyDemo } from './LobbyView';

/**
 * Fixture Lobi buat `/styleguide/views/lobby*` (mati di produksi). Transport tiruan dibikin di client (fungsi nggak bisa
 * dikirim dari server component). `wander` = bot jalan-jalan; default diam biar screenshot QA stabil.
 */
export function LobbyFixture({
  scenario = 'ok',
  demo,
  wander = false,
  inboxDemo = false,
  locale,
}: {
  scenario?: MockScenario;
  demo?: LobbyDemo;
  wander?: boolean;
  inboxDemo?: boolean;
  locale: string;
}) {
  const transport = useMemo(() => mockTransport({ scenario, wander, inboxDemo, inboxDelayMs: 900 }), [scenario, wander, inboxDemo]);
  const initial = useMemo(() => mockLobbyState(scenario), [scenario]);
  return <LobbyView initial={initial} self={MOCK_SELF} locale={locale} turnstileSiteKey={undefined} transport={transport} demo={demo} />;
}
