import { describe, expect, it } from 'vitest';
import { addDays } from '@/features/fitness/domain/dates';
import { MODULES } from '@/features/career/domain/curriculum';
import { availableOn, forecast, loadFor, milestonesOf, paceFor, READY, simulate, suggestApplyFrom, todayPlan, withAvailability } from '@/features/career/domain/planner';
import type { CareerData, Project } from '@/features/career/domain/types';

import { application, check, data, done, goal, id, session, TODAY, week } from './make';

const core = MODULES.filter((m) => m.tier === 'core');
const day = (d: CareerData, today = TODAY) => simulate(d, today, { days: 1 }).days[0]!;
const keys = (d: CareerData, today = TODAY) => day(d, today).tasks.map((t) => t.key);

describe('for many people', () => {
  const hours = [0, 15, 25, 30, 45, 60, 90, 120, 180, 300, 480];
  const shapes = hours.flatMap((h) => [week(h), [0, h, h, h, h, h, 0], [h, 0, 0, 0, 0, 0, h]]);
  it('never plans more than the budget, repeats a check or loses work', () => {
    for (const minutes of shapes) for (const apply of [null, TODAY, addDays(TODAY, 40)]) {
      const d = data({ profile: { availability: [{ from: TODAY, minutes }], apply_from: apply, weekly_applications: apply ? 5 : 0 } });
      const sim = simulate(d, TODAY);
      const name = `${minutes} ${apply}`;
      const checks: string[] = [];
      for (const x of sim.days) {
        expect(x.minutes, `${name} ${x.date}`).toBeLessThanOrEqual(x.budget + 10);
        if (!x.available) expect(x.tasks, name).toEqual([]);
        expect(new Set(x.tasks.map((t) => t.key)).size).toBe(x.tasks.length);
        for (const t of x.tasks) expect(t.minutes, t.key).toBeGreaterThanOrEqual(5);
        checks.push(...x.tasks.filter((t) => t.kind === 'check').map((t) => t.key));
      }
      expect(new Set(checks).size).toBe(checks.length);
      if (sim.coreDone) expect(core.every((m) => checks.includes(`check:${m.slug}`))).toBe(true);
      if (minutes.every((m) => m >= 60)) expect(sim.coreDone, name).not.toBeNull();
      if (minutes.every((m) => m >= 25)) expect(sim.days[0]!.tasks.length, name).toBeGreaterThan(0);
    }
  });
  it('fills a normal day and keeps at most two skills in it', () => {
    for (const x of simulate(data(), TODAY).days.slice(0, 40)) {
      expect(x.minutes, x.date).toBeGreaterThanOrEqual(x.budget * 0.75);
      expect(new Set(x.tasks.map((t) => t.skill).filter(Boolean)).size).toBeLessThanOrEqual(2);
    }
  });
  it('finishes sooner with more hours', () => {
    const end = (m: number) => simulate(data({ profile: { availability: [{ from: TODAY, minutes: week(m) }] } }), TODAY).coreDone!;
    expect(end(240) < end(120) && end(120) < end(60)).toBe(true);
  });
});

describe('order', () => {
  it('starts with Excel and SQL, and keeps Python for after the core', () => {
    expect(new Set(day(data()).tasks.map((t) => t.skill))).toEqual(new Set(['excel', 'sql']));
    const sim = simulate(data(), TODAY);
    const first = (s: string) => sim.days.find((x) => x.tasks.some((t) => t.skill === s))!.date;
    expect(first('powerbi') < first('python')).toBe(true);
    expect(first('python') < first('pandas') && first('pandas') < first('cleaning')).toBe(true);
  });
  it('teaches, then practises, then checks', () => {
    const seen = simulate(data(), TODAY).days.flatMap((x) => x.tasks.map((t) => t.key));
    for (const m of core) {
      const at = (k: string) => seen.indexOf(`${k}:${m.slug}`);
      expect(at('learn') >= 0 && at('learn') < at('practice') && at('practice') < at('check'), m.slug).toBe(true);
    }
  });
  it('follows your priorities', () => {
    const skill = (slug: 'powerbi' | 'excel' | 'python', priority: 'first' | 'off') => ({ id: id(), slug, name: slug, current_level: 0, priority, assessed_at: null });
    expect(day(data({ skills: [skill('powerbi', 'first')] })).tasks[0]!.skill).toBe('powerbi');
    const off = simulate(data({ skills: [skill('excel', 'off')] }), TODAY).days.flatMap((x) => x.tasks);
    expect(off.some((t) => t.skill === 'excel')).toBe(false);
    expect(day(data({ skills: [skill('python', 'first')] })).tasks[0]!.skill).toBe('python');
  });
  it('plans the project after its module', () => {
    const seen = simulate(data(), TODAY).days.flatMap((x) => x.tasks.map((t) => t.key));
    expect(seen.indexOf('project:retail-excel:brief')).toBeGreaterThan(seen.indexOf('check:excel-dashboard'));
  });
});

describe('what you already know', () => {
  it('skips to the check, and comes back in full after a failed one', () => {
    const modules = [{ id: 'm', slug: 'excel-tables', skill_id: 's', title: '', status: 'available', known_source: 'self' as const, notes: null }];
    expect(keys(data({ modules }))).toContain('check:excel-tables');
    expect(keys(data({ modules }))).not.toContain('learn:excel-tables');
    const failed = data({ modules, assessments: [check('excel-tables', addDays(TODAY, -1), 1)] });
    expect(keys(failed)[0]).toBe('learn:excel-tables');
  });
  it('goes straight to the checks of a skill you use often', () => {
    const d = data({ skills: [{ id: 's', slug: 'excel', name: 'Excel', current_level: 3, priority: 'normal', assessed_at: null }] });
    const all = simulate(d, TODAY).days.flatMap((x) => x.tasks);
    expect(all.some((t) => t.skill === 'excel' && (t.kind === 'learn' || t.kind === 'practice'))).toBe(false);
    expect(all.filter((t) => t.skill === 'excel' && t.kind === 'check')).toHaveLength(8);
  });
  it('plans the weak points again after a failed check, not the whole module', () => {
    const y = addDays(TODAY, -1);
    const d = data({ tasks: [done('learn:excel-tables', y), done('practice:excel-tables', y)], assessments: [check('excel-tables', y, 2)] });
    expect(keys(d).slice(0, 2)).toEqual(['again:excel-tables:1', 'check:excel-tables']);
  });
  it('leaves out skipped modules and finished projects', () => {
    const p = { id: 'x', template_slug: 'retail-excel', title: '', description: null, skill_slugs: [], dataset: null, status: 'completed', milestones: [], repo_url: null, dashboard_url: null, writeup: null, resume_line: null, completed_on: '2029-01-01' } as Project;
    const all = simulate(data({ projects: [p], modules: [{ id: 'm', slug: 'excel-tables', skill_id: 's', title: '', status: 'skipped', known_source: null, notes: null }] }), TODAY).days.flatMap((x) => x.tasks.map((t) => t.key));
    expect(all.some((k) => k.startsWith('project:retail-excel') || k.endsWith(':excel-tables'))).toBe(false);
  });
});

describe('today', () => {
  it('stays the same while you work, and shows what is done', () => {
    const before = data();
    const list = keys(before);
    const [first] = day(before).tasks;
    const after = { ...before, tasks: [done(first!.key, TODAY)], sessions: [session(TODAY, 90, first!.key)] };
    expect(keys(after)).toEqual(list);
    const shown = todayPlan(after, TODAY, day(after));
    expect(shown.tasks.map((t) => t.done)).toEqual(list.map((_, i) => i === 0));
  });
  it('ticks a check, a review and applications from their results', () => {
    const y = addDays(TODAY, -5);
    const base = data({ profile: { apply_from: TODAY, weekly_applications: 7 }, assessments: [check('excel-tables', y, 4)], resumes: [{ id: 'r', version_label: 'v1', target_role: null, link: null, checks: [], notes: null, is_current: true }] });
    const plan = day(base);
    expect(plan.tasks.map((t) => t.kind)).toEqual(expect.arrayContaining(['review', 'apply']));
    const now = { ...base, assessments: [...base.assessments, check('excel-tables', TODAY, 4, 'review')], applications: [application({ applied_on: TODAY, status: 'applied' })] };
    const shown = todayPlan(now, TODAY, day(now));
    expect(shown.tasks.filter((t) => t.kind === 'review' || t.kind === 'apply').map((t) => t.done)).toEqual([true, true]);
  });
  it('counts part of a long task as done for today', () => {
    const d = data({ profile: { availability: [{ from: TODAY, minutes: week(20) }] } });
    const t = day(d).tasks[0]!;
    expect(t.left).toBeGreaterThan(0);
    const later = { ...d, sessions: [session(TODAY, t.minutes, t.key)] };
    expect(todayPlan(later, TODAY, day(later)).tasks[0]!.done).toBe(true);
    // Tomorrow the rest is planned, not the whole task.
    const next = day(later, addDays(TODAY, 1)).tasks[0]!;
    expect(next.key).toBe(t.key);
    expect(next.minutes + (next.left ?? 0)).toBeLessThan(t.minutes + t.left!);
  });
  it('moves a task you put off, and lists your own tasks', () => {
    const d = data();
    const first = keys(d)[0]!;
    const off = data({ tasks: [{ ...done(first, TODAY), status: 'planned', completed_on: null, deferred_until: addDays(TODAY, 1) }, { ...done('custom:a', TODAY), kind: 'custom', status: 'planned', completed_on: null, scheduled_for: TODAY, title: 'Mine' }] });
    expect(keys(off)).not.toContain(first);
    expect(keys(off)).toContain('custom:a');
    expect(keys(off, addDays(TODAY, 1))).toContain(first);
  });
  it('uses other hours for one day', () => {
    expect(day(data({ days: [{ id: 'd', study_date: TODAY, minutes: 0 }] })).tasks).toEqual([]);
    expect(day(data({ days: [{ id: 'd', study_date: TODAY, minutes: 300 }] })).budget).toBe(300);
  });
});

describe('adapting', () => {
  const past = (minutes: (i: number) => number) => data({ profile: { started_on: addDays(TODAY, -14) }, sessions: Array.from({ length: 14 }, (_, i) => session(addDays(TODAY, -1 - i), minutes(i))).filter((s) => s.minutes) });
  it('plans lighter days after weak weeks and says why', () => {
    const l = loadFor(past(() => 60), TODAY);
    expect(l.factor).toBe(0.65);
    expect(l.reason).toContain('50%');
    expect(loadFor(past(() => 115), TODAY)).toEqual({ factor: 1, reason: null, restart: false });
    expect(day(past(() => 60)).budget).toBeLessThan(120);
  });
  it('starts small after a break', () => {
    expect(loadFor(past((i) => (i < 3 ? 0 : 120)), TODAY)).toMatchObject({ factor: 0.5, restart: true });
  });
  it('does not judge the first days', () => expect(loadFor(data({ profile: { started_on: addDays(TODAY, -2) } }), TODAY).factor).toBe(1));
  it('learns how long tasks take you', () => {
    const list = ['learn:a', 'learn:b', 'learn:c', 'learn:d'];
    const d = data({ tasks: list.map((k) => done(k, '2030-01-01', 30)), sessions: list.map((k) => session('2030-01-01', 45, k)) });
    expect(paceFor(d)).toBe(1.5);
    expect(paceFor(data())).toBe(1);
  });
  it('keeps past weeks on their old hours', () => {
    const p = { availability: withAvailability({ availability: [{ from: '2029-12-01', minutes: week(60) }] }, week(180), TODAY) };
    const d = data({ profile: p });
    expect([availableOn(d, '2030-01-01'), availableOn(d, TODAY)]).toEqual([60, 180]);
    expect(withAvailability(p, week(30), TODAY)).toHaveLength(2);
  });
});

describe('deadlines', () => {
  const at = (days: number, minutes = 120, more: Parameters<typeof data>[0] = {}) => {
    const d = data({ goals: [goal('internship', addDays(TODAY, days))], profile: { availability: [{ from: TODAY, minutes: week(minutes) }] }, ...more });
    return forecast(d, TODAY);
  };
  it('says when it fits', () => expect(at(200).verdict).toBe('on_track'));
  it('says what it would take when it is late', () => {
    const f = at(40);
    expect(f.verdict).toBe('late');
    expect(f.finish! > f.target!).toBe(true);
    expect(f.after.length).toBeGreaterThan(0);
    expect(f.perDay).toBeGreaterThan(120);
    // The advice is true: with that time it fits.
    expect(['on_track', 'tight']).toContain(at(40, f.perDay!).verdict);
  });
  it('calls it unrealistic instead of asking for ten hours a day', () => expect(at(7, 60)).toMatchObject({ verdict: 'late', perDay: null }));
  it('keeps daily work the same however close the date is', () => {
    const budget = (days: number) => day(data({ goals: [goal('internship', addDays(TODAY, days))] })).budget;
    expect(budget(5)).toBe(budget(300));
  });
  it('handles no date, a past date and no time', () => {
    expect(forecast(data(), TODAY).verdict).toBe('no_date');
    expect(at(-3).verdict).toBe('late');
    expect(at(60, 0).verdict).toBe('no_time');
  });
  it('is fast enough to run on every change', () => {
    const t = performance.now();
    at(40);
    expect(performance.now() - t).toBeLessThan(1500);
  });
});

describe('applying beside learning', () => {
  it('prepares first, then applies every week while learning goes on', () => {
    const from = addDays(TODAY, 21);
    const sim = simulate(data({ profile: { apply_from: from, weekly_applications: 5 } }), TODAY, { days: 60 });
    const all = sim.days.flatMap((x) => x.tasks.map((t) => ({ ...t, date: x.date })));
    for (const r of READY) expect(all.find((t) => t.key === r.key)!.date < from).toBe(true);
    const weekTotal = sim.days.slice(21, 28).flatMap((x) => x.tasks).reduce((t, x) => t + (x.kind === 'apply' ? x.count! : 0), 0);
    expect(weekTotal).toBe(5);
    expect(sim.days.slice(21, 28).every((x) => x.tasks.some((t) => t.skill))).toBe(true);
    expect(sim.coreDone! > addDays(from, 7)).toBe(true);
  });
  it('plans interview preparation in the days before', () => {
    const a = application({ status: 'interview' });
    const d = data({ applications: [a], interviews: [{ id: 'i', application_id: a.id, scheduled_at: new Date(2030, 0, 9, 11).toISOString(), round_name: null, mode: null, outcome: 'pending', notes: null }] });
    expect(simulate(d, TODAY, { days: 4 }).days.map((x) => x.tasks[0]!.kind === 'prep')).toEqual([true, true, true, false]);
  });
  it('suggests a start before the target', () => {
    expect(suggestApplyFrom(TODAY, addDays(TODAY, 100))).toBe(addDays(TODAY, 30));
    expect(suggestApplyFrom(TODAY, addDays(TODAY, 30))).toBe(addDays(TODAY, 7));
    expect(suggestApplyFrom(TODAY, addDays(TODAY, 3))).toBe(TODAY);
  });
});

it('gives the milestones of a template until the project is stored', () => expect(milestonesOf('music-sql', undefined).every((m) => m.done_on === null)).toBe(true));
