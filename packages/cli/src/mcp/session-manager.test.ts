import type { BrowserSession } from '@judexlabs/miter-renderer/types';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { createWarmSessionManager } from './session-manager.js';

function createFakeSessionHarness() {
  const sessions: Array<{ id: number; closed: boolean; closeCalls: number }> = [];

  const createSession = async (): Promise<BrowserSession> => {
    const record = { id: sessions.length + 1, closed: false, closeCalls: 0 };
    sessions.push(record);
    return {
      userDataDir: `/tmp/fake-${record.id}`,
      loadSvg: async () => {},
      evaluate: async <T>() => record.id as T,
      capturePng: async () => Buffer.alloc(0),
      close: async () => {
        record.closed = true;
        record.closeCalls += 1;
      },
    };
  };

  return {
    sessions,
    createSession,
    discover: () => ({ found: true as const, executablePath: 'fake-chrome', source: 'explicit' }),
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('createWarmSessionManager', () => {
  it('reclaims an idle session and creates a fresh session on the next call', async () => {
    vi.useFakeTimers();
    const harness = createFakeSessionHarness();
    const manager = createWarmSessionManager({
      idleTimeoutMs: 60_000,
      createSession: harness.createSession,
      discover: harness.discover,
    });

    try {
      const firstId = await manager.run((session) => session.evaluate<number>('id'));
      const reusedId = await manager.run((session) => session.evaluate<number>('id'));
      expect(firstId).toBe(1);
      expect(reusedId).toBe(1);
      expect(harness.sessions).toHaveLength(1);
      expect(harness.sessions[0]?.closed).toBe(false);

      await vi.advanceTimersByTimeAsync(60_000);
      expect(harness.sessions[0]?.closed).toBe(true);
      expect(harness.sessions[0]?.closeCalls).toBe(1);

      const freshId = await manager.run((session) => session.evaluate<number>('id'));
      expect(freshId).toBe(2);
      expect(harness.sessions).toHaveLength(2);
      expect(harness.sessions[1]?.closed).toBe(false);
    } finally {
      await manager.close();
    }
    expect(harness.sessions[1]?.closed).toBe(true);
  });

  it('does not reclaim the session while a tool operation is active', async () => {
    vi.useFakeTimers();
    const harness = createFakeSessionHarness();
    const manager = createWarmSessionManager({
      idleTimeoutMs: 60_000,
      createSession: harness.createSession,
      discover: harness.discover,
    });

    try {
      let releaseOp = (): void => {};
      const opGate = new Promise<void>((resolve) => {
        releaseOp = resolve;
      });

      const activeRun = manager.run(async (session) => {
        await opGate;
        return {
          closedDuringOp: harness.sessions[0]?.closed,
          id: await session.evaluate<number>('id'),
        };
      });

      await vi.advanceTimersByTimeAsync(120_000);
      expect(harness.sessions[0]?.closed).toBe(false);

      releaseOp();
      expect(await activeRun).toEqual({ closedDuringOp: false, id: 1 });
      expect(harness.sessions[0]?.closed).toBe(false);

      await vi.advanceTimersByTimeAsync(60_000);
      expect(harness.sessions[0]?.closed).toBe(true);
    } finally {
      await manager.close();
    }
  });
});
