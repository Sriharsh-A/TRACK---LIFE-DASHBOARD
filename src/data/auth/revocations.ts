/**
 * Queue of server-side session revocations that could not be sent at sign-out time.
 *
 * What is kept, and why it is safe:
 *  - Only the short-lived access token (valid for at most about an hour), encrypted.
 *    The refresh token is destroyed at sign-out, so nothing left on the phone can
 *    restore or extend the session.
 *  - The queue is never read by the auth client, so it cannot sign anyone in.
 *  - Each token identifies exactly one session and is revoked with scope `local`,
 *    so a newer login is never affected.
 */
export interface TextStorage {
  getItem(name: string): Promise<string | null>;
  setItem(name: string, value: string): Promise<void>;
  removeItem(name: string): Promise<void>;
}

/** `done`: revoked, or the server no longer accepts the token. `retry`: try again later. */
export type RevokeResult = 'done' | 'retry';

interface PendingRevocation {
  accessToken: string;
  /** Unix seconds. The server rejects the token after this, so the entry is dropped. */
  expiresAt: number;
}

export const REVOCATIONS_KEY = 'track.pending-revocations.v1';

export function createRevocationQueue(storage: TextStorage, revoke: (accessToken: string) => Promise<RevokeResult>, now: () => number = () => Date.now()) {
  // Storage updates run one at a time so a sign-out during a flush is never overwritten.
  let chain: Promise<unknown> = Promise.resolve();
  let flushing: Promise<void> | null = null;
  let runAgain = false;

  async function read(): Promise<PendingRevocation[]> {
    const raw = await storage.getItem(REVOCATIONS_KEY);
    if (!raw) return [];
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as PendingRevocation[]) : [];
    } catch {
      return [];
    }
  }

  function change(edit: (items: PendingRevocation[]) => PendingRevocation[]): Promise<void> {
    const next = chain.then(async () => {
      const items = edit(await read());
      if (items.length) await storage.setItem(REVOCATIONS_KEY, JSON.stringify(items));
      else await storage.removeItem(REVOCATIONS_KEY);
    });
    chain = next.catch(() => undefined);
    return next;
  }

  const remove = (accessToken: string) => change((items) => items.filter((i) => i.accessToken !== accessToken));

  async function run(): Promise<void> {
    do {
      runAgain = false;
      await chain;
      for (const item of await read()) {
        const expired = item.expiresAt * 1000 <= now();
        if (expired || (await revoke(item.accessToken)) === 'done') await remove(item.accessToken);
      }
    } while (runAgain);
  }

  return {
    add: (item: PendingRevocation) => change((items) => [...items.filter((i) => i.accessToken !== item.accessToken), item]),
    /** Send everything that is waiting. Safe to call at any time; a call during a run triggers one more pass. */
    flush(): Promise<void> {
      if (flushing) runAgain = true;
      flushing ??= run().finally(() => {
        flushing = null;
      });
      return flushing;
    },
  };
}
