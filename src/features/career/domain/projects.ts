import type { SkillSlug, Tier } from './curriculum';
import type { ResourceKey } from './resources';

export interface Milestone {
  key: string;
  title: string;
  minutes: number;
  /** Finished when this is true. */
  done: string;
}
export interface ProjectTemplate {
  slug: string;
  skill: SkillSlug;
  skills: readonly SkillSlug[];
  tier: Tier;
  /** Planned once this module is behind you. */
  after: string;
  title: string;
  question: string;
  result: string;
  data: readonly ResourceKey[];
  milestones: readonly Milestone[];
}

const steps = (...list: [key: string, title: string, minutes: number, done: string][]): Milestone[] => list.map(([key, title, minutes, done]) => ({ key, title, minutes, done }));

/** Portfolio projects. Each answers a business question and ends with something you can show. */
export const TEMPLATES: readonly ProjectTemplate[] = [
  {
    slug: 'retail-excel', skill: 'excel', skills: ['excel', 'viz', 'business'], tier: 'core', after: 'excel-dashboard',
    title: 'Retail sales review in Excel',
    question: 'Which products, countries and months drive revenue for this online shop, and what should it do next?',
    result: 'A one-page Excel dashboard with a cleaning log and three recommendations.',
    data: ['retail'],
    milestones: steps(
      ['brief', 'Write the brief: reader, decision, three questions, KPIs', 30, 'Each KPI has an exact definition'],
      ['data', 'Finish the clean table and the cleaning log', 60, 'Every step has a row count, and the raw sheet is unchanged'],
      ['analysis', 'Answer the three questions with PivotTables', 75, 'Each answer has a number you checked in a second way'],
      ['dashboard', 'Build the one-page dashboard', 90, 'One slicer controls the page and each title states a finding'],
      ['summary', 'Write three recommendations and the limits', 40, 'Each recommendation follows from a number'],
      ['publish', 'Publish the file, a picture and a README', 45, 'The link opens in a private browser window'],
    ),
  },
  {
    slug: 'music-sql', skill: 'sql', skills: ['sql', 'business'], tier: 'core', after: 'sql-window',
    title: 'Music shop analysis in SQL',
    question: 'Which artists, countries and customers matter most for this music shop, and is revenue growing?',
    result: 'Ten documented queries and a short report with findings.',
    data: ['chinook', 'sqlOnline'],
    milestones: steps(
      ['schema', 'Draw the tables and say what one row means in each', 40, 'All keys between invoice, line, track, album and artist are marked'],
      ['quality', 'Run your data quality checks', 40, 'Six checks with their result'],
      ['basic', 'Answer five questions with joins and GROUP BY', 75, 'Each query has a comment with the question and the answer'],
      ['advanced', 'Answer five questions with CTEs and window functions', 90, 'One top N per group, one running total, one LAG'],
      ['report', 'Write one page: findings, recommendation, limits', 50, 'Someone who does not know SQL understands it'],
      ['publish', 'Publish queries and README on GitHub', 45, 'Queries are numbered and run in order'],
    ),
  },
  {
    slug: 'commerce-powerbi', skill: 'powerbi', skills: ['powerbi', 'sql', 'viz', 'business'], tier: 'core', after: 'pbi-insight',
    title: 'E-commerce performance report in Power BI',
    question: 'Why do some orders arrive late, and what does that do to reviews and repeat sales?',
    result: 'A three-page Power BI report, a two-minute video and a written case study. This is your main project.',
    data: ['olist'],
    milestones: steps(
      ['brief', 'Write the brief and define on-time delivery, revenue and repeat customer', 45, 'Three KPIs with formula, period and filters'],
      ['prepare', 'Load and clean the files in Power Query', 90, 'Types are right and key columns have no duplicates'],
      ['model', 'Build the star schema with a date table', 75, 'All relationships go one-to-many from dimension to fact'],
      ['measures', 'Write the measures and check them', 75, 'Three measures match a check in SQL or Excel'],
      ['pages', 'Design overview, delivery and customer pages', 150, 'Each page supports one decision'],
      ['insight', 'Find the main cause of late orders', 75, 'Facts and guesses are kept apart'],
      ['story', 'Write the case study and record two minutes', 75, 'It follows question, method, finding, recommendation'],
      ['publish', 'Publish the pictures, file and README', 45, 'A recruiter understands it on a phone in one minute'],
    ),
  },
  {
    slug: 'india-python', skill: 'pandas', skills: ['python', 'pandas', 'stats', 'cleaning'], tier: 'job', after: 'pd-plot',
    title: 'Public data story with Python',
    question: 'Choose one question about India that open data can answer, such as prices, transport or air quality.',
    result: 'A clean notebook with charts, one statistical check and a short article.',
    data: ['indiaData', 'playground', 'colab'],
    milestones: steps(
      ['question', 'Choose the question and the dataset', 60, 'You read the description and the licence of the data'],
      ['clean', 'Write the cleaning functions with checks', 90, 'The notebook runs twice with the same result'],
      ['explore', 'Explore with five charts', 90, 'Each chart answers something'],
      ['check', 'Test one claim with a simple method', 60, 'You explain the uncertainty in plain words'],
      ['article', 'Write the article', 75, 'It starts with the answer'],
      ['publish', 'Publish the notebook and README', 45, 'It opens without errors in a new session'],
    ),
  },
];
export const templateBySlug = new Map(TEMPLATES.map((t) => [t.slug, t]));
