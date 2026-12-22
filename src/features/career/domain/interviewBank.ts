export type InterviewTopic = 'sql' | 'excel' | 'powerbi' | 'business' | 'stats' | 'behaviour';
export interface InterviewQuestion {
  slug: string;
  topic: InterviewTopic;
  ask: string;
  /** What a good answer contains. A checklist, not a text to learn by heart. */
  points: readonly string[];
}
export const TOPICS: readonly [InterviewTopic, string][] = [['behaviour', 'About you'], ['sql', 'SQL'], ['excel', 'Excel'], ['powerbi', 'Power BI'], ['business', 'Cases'], ['stats', 'Statistics']];

const of = (topic: InterviewTopic, list: [slug: string, ask: string, ...points: string[]][]): InterviewQuestion[] => list.map(([slug, ask, ...points]) => ({ slug: `${topic}-${slug}`, topic, ask, points }));

export const QUESTIONS: readonly InterviewQuestion[] = [
  ...of('behaviour', [
    ['intro', 'Tell me about yourself.', 'Under 90 seconds', 'Where you are now, one project with a result, what you look for', 'Why this role fits, in one sentence'],
    ['why', 'Why do you want to be a data analyst?', 'A concrete moment, not a slogan', 'What you did about it since', 'What you enjoy in the daily work'],
    ['project', 'Walk me through a project you are proud of.', 'The question and who needed the answer', 'Your method in two or three steps', 'The finding with a number', 'What you would do better now'],
    ['mistake', 'Tell me about a mistake in your work.', 'A real mistake with a consequence', 'How you found and fixed it', 'What you changed so that it does not happen again'],
    ['learn', 'How do you learn a new tool quickly?', 'One example with a time frame', 'How you practised', 'How you checked that you understood it'],
    ['conflict', 'Describe a disagreement in a team.', 'The situation without blaming', 'What you did and said', 'The result and what you learned'],
    ['company', 'Why our company?', 'One fact about their product or data', 'How your skills help there', 'A question you want to ask them'],
  ]),
  ...of('sql', [
    ['joins', 'Explain INNER JOIN and LEFT JOIN with an example.', 'Which rows survive each join', 'An example such as customers without orders', 'How NULL appears', 'Filter in ON or in WHERE'],
    ['having', 'What is the difference between WHERE and HAVING?', 'WHERE filters rows before grouping', 'HAVING filters groups after it', 'A short example with COUNT'],
    ['topn', 'How do you get the top 3 products per category?', 'ROW_NUMBER or RANK with PARTITION BY', 'Filter in an outer query or CTE', 'What happens with ties'],
    ['duplicates', 'How do you find and remove duplicates?', 'Define what a duplicate is', 'GROUP BY with HAVING to find them', 'ROW_NUMBER to keep one', 'Ask why they exist'],
    ['null', 'How does NULL behave in SQL?', 'Comparisons are unknown', 'IS NULL, COALESCE, NULLIF', 'COUNT(column) ignores it', 'The NOT IN trap'],
    ['window', 'When do you use a window function and not GROUP BY?', 'It keeps every row', 'Running total, rank, LAG', 'An example from your project'],
  ]),
  ...of('excel', [
    ['lookup', 'VLOOKUP, XLOOKUP or INDEX with MATCH: which and why?', 'Exact match and missing keys', 'Column position and looking to the left', 'Duplicates in the key'],
    ['messy', 'You receive a messy file with 50,000 rows. What do you do?', 'Keep the raw copy', 'Types, blanks, duplicates, ranges', 'Power Query for repeatable steps', 'Compare totals and keep a log'],
    ['pivot', 'What can a PivotTable do that formulas do not do easily?', 'Fast grouping and re-arranging', 'Show values as a share', 'Refresh and its limits'],
  ]),
  ...of('powerbi', [
    ['measure', 'Measure or calculated column?', 'Measure: calculated in the filter context', 'Column: stored for each row at refresh', 'When a slicer needs a column'],
    ['star', 'Why a star schema?', 'Facts and dimensions', 'Clear filter direction', 'Simple DAX and good performance'],
    ['calculate', 'Explain CALCULATE.', 'It changes the filter context', 'An example such as share of total', 'What ALL does'],
    ['slow', 'A report is slow. What do you check?', 'Unused columns and high detail', 'Number of visuals', 'Relationships in both directions', 'Performance analyzer'],
  ]),
  ...of('business', [
    ['drop', 'Sales fell 15% last month. How do you find out why?', 'Check the data first', 'Compare equal periods and seasons', 'Split by product, region, channel, customer', 'Drivers: visits, conversion, order value', 'A recommendation and what could change it'],
    ['kpi', 'Which three KPIs would you show the head of an online shop?', 'Tie each to a decision', 'Exact definitions', 'One leading, one lagging', 'What you left out and why'],
    ['disagree', 'A manager does not believe your number. What do you do?', 'Listen and compare definitions', 'Show the way from the raw data', 'Correct it openly if you were wrong'],
    ['deadline', 'You have two hours for an analysis that needs two days. What now?', 'Ask which decision is urgent', 'Deliver the most useful part', 'Say clearly what is not checked'],
  ]),
  ...of('stats', [
    ['median', 'When is the median better than the mean?', 'Skewed data and outliers', 'An example such as salaries or order values', 'Show both when they differ'],
    ['pvalue', 'Explain a p-value to a non-technical person.', 'Assume there is no difference', 'How surprising the result would then be', 'It is not the chance of being right', 'Size of the effect matters too'],
    ['abtest', 'How would you run an A/B test for a new button?', 'One hypothesis and one main metric', 'Random groups and a sample size fixed before', 'Run full weeks', 'Decide by effect and uncertainty'],
  ]),
];
export const questionBySlug = new Map(QUESTIONS.map((q) => [q.slug, q]));
