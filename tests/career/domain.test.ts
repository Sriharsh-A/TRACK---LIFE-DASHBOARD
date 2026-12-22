import { describe, expect, it } from 'vitest';
import { addDays } from '@/features/fitness/domain/dates';
import { accuracy, hours, minutesBySkill, streak, weeks } from '@/features/career/domain/analytics';
import { attention, cleanUrl, funnel, moveTo } from '@/features/career/domain/applications';
import { MODULES } from '@/features/career/domain/curriculum';
import { forecast, READY, simulate } from '@/features/career/domain/planner';
import { shuffled } from '@/features/career/domain/progress';
import { readDay, readMoment, readStep, typeDay, initialForm } from '@/features/career/domain/setup';
import { describeTask, placementQuestions, reviewQuestions } from '@/features/career/domain/tasks';
import { elapsed, face, parseTimer, pause, resume, type Timer } from '@/features/career/domain/timer';
import { verdictText } from '@/features/career/domain/words';
import { taskHref } from '@/features/career/domain/href';
import { application, check, data, goal, session, TODAY, week } from './make';

const on = (n: number) => addDays(TODAY, n);

describe('applications', () => {
  it('stamps the day you applied once, and keeps every step', () => {
    let a = application();
    a = { ...a, ...moveTo(a, 'applied', on(1)) };
    a = { ...a, ...moveTo(a, 'applied', on(2)) };
    a = { ...a, ...moveTo(a, 'interview', on(9)) };
    expect(a).toMatchObject({ applied_on: on(1), history: [{ status: 'applied', on: on(1) }, { status: 'interview', on: on(9) }] });
    expect(moveTo(application(), 'withdrawn', TODAY).applied_on).toBeNull();
  });
  it('counts an interview you had even when the answer was no', () => {
    const list = [
      application(),
      application({ status: 'applied', applied_on: TODAY }),
      application({ status: 'ghosted', applied_on: TODAY }),
      application({ status: 'rejected', applied_on: TODAY, history: [{ status: 'interview', on: TODAY }, { status: 'rejected', on: TODAY }] }),
      application({ status: 'offer', applied_on: TODAY, history: [{ status: 'offer', on: TODAY }] }),
    ];
    expect(funnel(list)).toEqual({ sent: 4, replied: 2, interviews: 2, offers: 1 });
  });
  it('lists what cannot wait, soonest first, and leaves closed ones alone', () => {
    const talk = application({ id: 'talk', status: 'interview', applied_on: on(-20) });
    const applications = [
      talk, application({ id: 'soon', deadline_on: on(2) }), application({ id: 'later', deadline_on: on(20) }), application({ id: 'silent', status: 'applied', applied_on: on(-15) }),
      application({ id: 'fresh', status: 'applied', applied_on: on(-5) }), application({ id: 'closed', status: 'rejected', next_step_on: TODAY }),
    ];
    const interviews = [{ id: 'i', application_id: 'talk', scheduled_at: `${on(1)}T12:00:00`, round_name: null, mode: null, outcome: 'pending' as const, notes: null }];
    expect(attention({ applications, interviews }, TODAY).map((x) => x.id)).toEqual(['silent', 'talk', 'soon']);
  });
  it('opens only web addresses', () => {
    expect(cleanUrl('')).toBeNull();
    expect(cleanUrl(' example.com/jobs/1 ')).toBe('https://example.com/jobs/1');
    expect(cleanUrl('https://a.example.com/x?y=1')).toBe('https://a.example.com/x?y=1');
    for (const x of ['javascript:alert(1)', 'file:///etc/passwd', 'intent://x', 'example', 'https://a b.com']) expect(cleanUrl(x), x).toBe('bad');
  });
});

describe('analytics', () => {
  it('counts study days, and a free day does not break the row', () => {
    const profile = { started_on: on(-20), availability: [{ from: on(-20), minutes: [0, 60, 60, 60, 60, 60, 60] }] }; // Sunday is free
    const sessions = [session(on(-3), 30), session(on(-2), 30), session(TODAY, 30)]; // Friday, Saturday, Monday
    expect(streak(data({ profile, sessions }), TODAY)).toBe(3);
    expect(streak(data({ profile, sessions: sessions.slice(0, 2) }), TODAY)).toBe(2); // today is not over
    expect(streak(data({ profile, sessions: [session(on(-3), 30), session(on(-2), 5), session(TODAY, 30)] }), TODAY)).toBe(1);
    expect(streak(data({ profile }), TODAY)).toBe(0);
  });
  it('compares studied with available time only since you started', () => {
    const d = data({ profile: { started_on: on(-5), availability: [{ from: on(-5), minutes: week(60) }] }, sessions: [session(on(-4), 45), session(TODAY, 30)] });
    expect(weeks(d, TODAY)).toEqual([{ week: on(-7), did: 45, had: 300 }, { week: TODAY, did: 30, had: 60 }]);
  });
  it('shows no accuracy from too few checks, and ignores skill tests', () => {
    const three = [check('sql-select', TODAY, 4), check('sql-null', TODAY, 2), check('sql-joins', TODAY, 3)];
    expect(accuracy(data({ assessments: [...three.slice(1), check('x', TODAY, 0, 'placement')] }))).toBeNull();
    expect(accuracy(data({ assessments: three }))).toEqual({ rate: 0.75, tests: 3 });
  });
  it('adds up time by skill, and formats it', () => {
    const skills = [{ id: 's1', slug: 'sql' }] as never;
    expect(minutesBySkill(data({ skills, sessions: [{ ...session(TODAY, 20), skill_id: 's1' }, { ...session(TODAY, 25), skill_id: 's1' }, session(TODAY, 10)] }))).toEqual([{ skill: 'sql', minutes: 45 }]);
    expect([45, 60, 90, 605].map(hours)).toEqual(['45 min', '1 h', '1.5 h', '10 h']);
  });
});

describe('timer', () => {
  const t: Timer = { key: 'k', title: 't', ms: 60_000, since: 1000 };
  it('counts from saved times, so closing the app loses nothing', () => {
    expect(elapsed(t, 31_000)).toBe(90_000);
    expect(elapsed(pause(t, 31_000), 999_999)).toBe(90_000);
    expect(elapsed(resume(pause(t, 31_000), 100_000), 101_000)).toBe(91_000);
    expect(resume(t, 5000)).toBe(t);
    expect(elapsed(t, 0)).toBe(60_000); // the clock was set back
  });
  it('survives broken storage', () => {
    expect(parseTimer(JSON.stringify(t))).toEqual(t);
    for (const x of [null, '', '{', '{"key":""}', '{"key":"a","ms":"x","since":null}', '5']) expect(parseTimer(x)).toBeNull();
  });
  it('reads like a clock', () => expect([0, 65_000, 3_725_000].map(face)).toEqual(['00:00', '01:05', '1:02:05']));
});

describe('typed dates and times', () => {
  it('reads real days only', () => {
    expect(readDay('5/3/2030')).toBe('2030-03-05');
    expect(readDay('31/02/2030')).toBeNull();
    expect(readDay('2030-03-05')).toBeNull();
  });
  it('sets the slashes while you type, and lets you delete them', () => {
    let v = '';
    for (const c of '05032030') v = typeDay(v + c, v);
    expect(v).toBe('05/03/2030');
    expect(typeDay('05/0', '05/03')).toBe('05/0');
    v = '';
    for (const c of '5/3/2030') v = typeDay(v + c, v);
    expect(readDay(v)).toBe('2030-03-05');
  });
  it('joins a day and a time in your own time zone', () => {
    const d = new Date(readMoment('5/3/2030', '14:30')!);
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2030, 2, 5, 14, 30]);
    for (const [day, time] of [['5/3/2030', '25:00'], ['5/3/2030', '9'], ['32/3/2030', '10:00'], ['', '']] as const) expect(readMoment(day, time)).toBeNull();
  });
  it('refuses dates and hours that cannot be right', () => {
    const form = { ...initialForm(null, [], []), internship: '01/06/2030', job: '01/03/2030' };
    expect(readStep('goals', form, TODAY).problem).toContain('before the internship');
    expect(readStep('goals', { ...form, job: '', internship: '01/01/2029' }, TODAY).problem).toContain('future');
    expect(readStep('goals', { ...form, job: '', internship: '' }, TODAY).problem).toContain('at least one');
    expect(readStep('time', form, TODAY).problem).toContain('at least one day');
    expect(readStep('time', { ...form, hours: ['', '1,5', '', '', '', '', '20'] }, TODAY).problem).toContain('0 and 16');
    expect(readStep('time', { ...form, hours: ['', '1,5', '', '', '', '', ''] }, TODAY)).toMatchObject({ values: { minutes: [0, 90, 0, 0, 0, 0, 0] } });
  });
});

describe('tasks', () => {
  const d = data({ goals: [goal('internship', on(150)), goal('job', on(330))], profile: { apply_from: on(30), weekly_applications: 5 } });
  it('can explain and open everything the planner ever plans', () => {
    const kinds = new Set<string>();
    for (const t of simulate(d, TODAY, { days: 330 }).days.flatMap((x) => x.tasks)) {
      kinds.add(t.kind);
      expect(taskHref(t)).toBeTruthy();
      if (['check', 'review', 'apply'].includes(t.kind)) continue;
      const info = describeTask(t.key, d);
      expect(info, t.key).toMatchObject({ key: t.key, kind: t.kind });
      expect(info!.done.length, t.key).toBeGreaterThan(0);
      expect(info!.text.length + info!.title.length, t.key).toBeGreaterThan(10);
    }
    expect([...kinds].sort()).toEqual(['apply', 'check', 'learn', 'milestone', 'mock', 'practice', 'ready', 'review']);
    for (const r of READY) expect(describeTask(r.key, d)!.done.length).toBeGreaterThan(1);
  });
  it('returns nothing for what no longer exists', () => {
    for (const k of ['learn:gone', 'prep:x', 'custom:x', 'project:none:a', '', 'nonsense']) expect(describeTask(k, d), k).toBeNull();
  });
  it('asks other questions on another day, and never the same twice in a test', () => {
    expect(reviewQuestions(['sql-select'], 'a', 2)).toEqual(reviewQuestions(['sql-select'], 'a', 2));
    const asked = new Set(Array.from({ length: 20 }, (_, i) => reviewQuestions(['sql-select'], `day${i}`, 2).map((q) => q.question.ask).join()));
    expect(asked.size).toBeGreaterThan(1);
    const test = placementQuestions('excel', 's').map((q) => q.question.ask);
    expect(new Set(test).size).toBe(test.length);
  });
  it('mixes the answers, so the right one is not always first', () => {
    const first = MODULES.flatMap((m) => m.quiz.map((q) => shuffled(q.options, q.ask)[0] === q.options[0]));
    const share = first.filter(Boolean).length / first.length;
    expect(share).toBeGreaterThan(0.12);
    expect(share).toBeLessThan(0.4);
  });
});

it('never promises a job, whatever the forecast says', () => {
  const cases = [[], [goal('internship', on(300))], [goal('internship', on(5))], [goal('internship', on(-5))]];
  const texts = cases.flatMap((goals) => [120, 0].map((m) => verdictText(forecast(data({ goals, profile: { availability: [{ from: TODAY, minutes: week(m) }] } }), TODAY))));
  expect(new Set(texts).size).toBeGreaterThan(3);
  for (const t of texts) {
    expect(t).not.toMatch(/guarantee|will get|null|undefined|NaN/i);
    expect(t).toMatch(/[.]$/);
  }
});
