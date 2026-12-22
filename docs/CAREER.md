# Career: how it works

TRACK Career prepares you for a first job as a data analyst. It plans, checks and records. **It cannot promise a job**, and no screen says so.

Everything is calculated on the phone by fixed, tested rules. No AI service is used, and it works offline. Your dates, hours, skill levels and applications are entered in the app and stored only in your own database. None of them is in this repository.

## What is in it

| Part | Content |
|---|---|
| Course | 50 modules. Each has goals, free material, an exercise with a result you can check, criteria and a quiz with reasons |
| First, for an internship | Excel, SQL, business analysis, data visualisation, Power BI |
| Then, for a job | Python, statistics, Pandas and NumPy, data cleaning, more SQL and business cases |
| Portfolio | Four projects with public data, split into steps. You can add your own, also finished ones |
| Applying | Applications, interviews, 27 practice questions, resume versions with a checklist, certificates |

The course lives in `src/features/career/domain/curriculum`. The database holds only what you did.

## Studied is not the same as proven

| Stage of a module | Needed |
|---|---|
| Studied | The lesson is finished |
| Passed | At least two thirds of the check is right |
| Proven | Passed, and the exercise is finished |

A skill counts as **demonstrated** only when a finished project shows it. If you rate a skill "Use it often" or higher, TRACK skips its lessons but still plans the checks. A skill test skips the lessons of modules in which both answers are right.

## How a day is planned

1. What cannot wait: preparation in the three days before an interview.
2. Reviews that are due, six topics at most.
3. Applications, from the day you start applying. They run beside learning.
4. New work: lesson, then exercise, then check. At most two skills a day. A project step follows as soon as you know enough for it.

Long tasks are split over days. You can move, skip, repeat or add tasks, change one day's hours, and set the priority of each skill.

## How the plan adapts

| What happens | What changes |
|---|---|
| You use less of your study time than planned | Days are planned lighter, never below half, and the reason is shown |
| You miss three study days | The next day starts small. Open work moves forward, nothing piles up |
| Tasks take you longer or shorter | Estimates follow your own time after four finished tasks |
| A check is not passed | Only the weak points come back, then a new check |
| A review is forgotten | It returns sooner |
| The plan does not fit your date | TRACK says so, names what would come after it and how many minutes a day would be needed. It never fills your days to hide it. If four hours a day would not be enough, it says that too |

## Numbers that are choices, not science

Spacing reviews and testing yourself are well supported by learning research. The exact numbers below are my engineering choices. Change them if they do not suit you.

| Rule | Value | Where |
|---|---|---|
| Review after | 3, 7, 21, 60, 120 days; 2 after a failed one | `progress.ts` |
| Own cards | 1, 3, 7, 16, 35, 90 days | `progress.ts` |
| Pass mark | Two thirds | `progress.ts` |
| Estimated time for a review topic, an application | 4 and 25 minutes | `planner.ts` |
| Lighter days when you use less than | 85% of your time in two weeks | `planner.ts` |
| Your own pace counts between | 0.7 and 1.6 times the estimate | `planner.ts` |
| "On track" means | A week of reserve before your date | `planner.ts` |
| Suggested start for applying | Ten weeks before your date | `planner.ts` |
| Follow up on an application after | 14 days without an answer | `applications.ts` |
| A study day counts from | 10 minutes. Days you planned as free do not break the row | `analytics.ts` |

Module times are estimates. They have not been measured with real learners.

## Limits

- **Resume:** TRACK stores a link to your file, for example in Drive, not the file itself. A file upload would need another native module and a new build.
- Checks are multiple choice, and you confirm yourself that an exercise meets its criteria. TRACK cannot open your workbook.
- Salary, openings and the job market are not judged.
- Links go to other people's websites and can change. `npm run links` tests them all.
- There are no reminders yet. They belong to Phase 7.
