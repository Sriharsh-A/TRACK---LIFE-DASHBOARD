/** Opens every learning link once and reports dead or moved ones. Run: npm run links */
import { RESOURCES } from '../src/features/career/domain/resources.ts';

const links = Object.entries(RESOURCES);
const clean = (u: string) => u.replace(/\/$/, '');
let bad = 0;
async function check([key, r]: (typeof links)[number]) {
  try {
    const res = await fetch(r.url, { signal: AbortSignal.timeout(30_000), headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) link-check' } });
    const moved = clean(res.url) !== clean(r.url);
    if (!res.ok || moved) console.log(res.ok ? 'moved' : 'DEAD ', res.status, key, r.url, moved ? `-> ${res.url}` : '');
    if (!res.ok) bad++;
    await res.body?.cancel();
  } catch (e) {
    bad++;
    console.log('ERROR', key, r.url, e instanceof Error ? e.message : e);
  }
}
const queue = [...links];
await Promise.all(Array.from({ length: 10 }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) await check(next);
}));
console.log(`${links.length} links, ${bad} problems.`);
process.exitCode = bad ? 1 : 0;
