/**
 * Learning resources. Every link is opened by `npm run links`, which reports dead ones.
 * Free to read or use when checked on LINKS_CHECKED, unless `cost` says otherwise.
 * No imports here: the link check runs this file directly.
 */
export const LINKS_CHECKED = '2026-12-22';

export interface Resource {
  title: string;
  source: string;
  url: string;
  /** Set only when it is not simply free. */
  cost?: string;
}

const ms = 'https://learn.microsoft.com/en-us/training/modules/';
const help = 'https://support.microsoft.com/en-us/excel/';
const bolt = 'https://sqlbolt.com/lesson/';
const pg = 'https://pgexercises.com/questions/';
const pgDocs = 'https://www.postgresql.org/docs/current/';
const pandas = 'https://pandas.pydata.org/docs/user_guide/';

export const RESOURCES = {
  // Excel
  excelHelp: { title: 'Excel help and training', source: 'Microsoft', url: help },
  excelBasics: { title: 'Excel foundations course', source: 'LearnFree', url: 'https://www.learnfree.org/series/excel-foundations' },
  excelTables: { title: 'Overview of Excel tables', source: 'Microsoft', url: `${help}overview-of-excel-tables` },
  excelTablesJet: { title: 'Excel tables, with examples', source: 'Exceljet', url: 'https://exceljet.net/articles/excel-tables' },
  sumifs: { title: 'SUMIFS function', source: 'Exceljet', url: 'https://exceljet.net/functions/sumifs-function' },
  sumifsMs: { title: 'SUMIFS function', source: 'Microsoft', url: `${help}functions/sumifs-function` },
  xlookup: { title: 'XLOOKUP function', source: 'Exceljet', url: 'https://exceljet.net/functions/xlookup-function' },
  xlookupMs: { title: 'XLOOKUP function', source: 'Microsoft', url: `${help}functions/xlookup-function` },
  excelClean: { title: 'Top ten ways to clean your data', source: 'Microsoft', url: `${help}top-ten-ways-to-clean-your-data` },
  pivot: { title: 'Create a PivotTable', source: 'Microsoft', url: `${help}get-started/create-a-pivottable-to-analyze-worksheet-data` },
  excelCharts: { title: 'Available chart types', source: 'Microsoft', url: `${help}available-chart-types-in-office` },
  excelPq: { title: 'About Power Query in Excel', source: 'Microsoft', url: `${help}about-power-query-in-excel` },
  // SQL
  bolt1: { title: 'Lesson 1: SELECT queries', source: 'SQLBolt', url: `${bolt}select_queries_introduction` },
  bolt2: { title: 'Lesson 2: WHERE with numbers', source: 'SQLBolt', url: `${bolt}select_queries_with_constraints` },
  bolt4: { title: 'Lesson 4: Sorting and limiting', source: 'SQLBolt', url: `${bolt}filtering_sorting_query_results` },
  bolt6: { title: 'Lesson 6: JOINs', source: 'SQLBolt', url: `${bolt}select_queries_with_joins` },
  bolt7: { title: 'Lesson 7: OUTER JOINs', source: 'SQLBolt', url: `${bolt}select_queries_with_outer_joins` },
  bolt10: { title: 'Lesson 10: Aggregates', source: 'SQLBolt', url: `${bolt}select_queries_with_aggregates` },
  bolt12: { title: 'Lesson 12: Order of execution', source: 'SQLBolt', url: `${bolt}select_queries_order_of_execution` },
  pgBasic: { title: 'Basic exercises', source: 'PostgreSQL Exercises', url: `${pg}basic/` },
  pgJoins: { title: 'Joins and subqueries exercises', source: 'PostgreSQL Exercises', url: `${pg}joins/` },
  pgAgg: { title: 'Aggregation exercises', source: 'PostgreSQL Exercises', url: `${pg}aggregates/` },
  pgDate: { title: 'Date exercises', source: 'PostgreSQL Exercises', url: `${pg}date/` },
  pgWindow: { title: 'Window functions tutorial', source: 'PostgreSQL', url: `${pgDocs}tutorial-window.html` },
  pgWith: { title: 'WITH queries', source: 'PostgreSQL', url: `${pgDocs}queries-with.html` },
  pgCase: { title: 'CASE, COALESCE and NULLIF', source: 'PostgreSQL', url: `${pgDocs}functions-conditional.html` },
  pgDates: { title: 'Date and time functions', source: 'PostgreSQL', url: `${pgDocs}functions-datetime.html` },
  pgExplain: { title: 'Using EXPLAIN', source: 'PostgreSQL', url: `${pgDocs}using-explain.html` },
  tsCase: { title: 'SQL CASE', source: 'ThoughtSpot', url: 'https://www.thoughtspot.com/sql-tutorial/sql-case' },
  tsWindow: { title: 'SQL window functions', source: 'ThoughtSpot', url: 'https://www.thoughtspot.com/sql-tutorial/sql-window-functions' },
  sqlOnline: { title: 'SQL editor in the browser', source: 'SQLite Online', url: 'https://sqliteonline.com/' },
  chinook: { title: 'Chinook music shop database', source: 'GitHub', url: 'https://github.com/lerocha/chinook-database' },
  lemur: { title: 'SQL interview questions', source: 'DataLemur', url: 'https://datalemur.com/questions', cost: 'Some questions are paid' },
  // Power BI
  pbiGet: { title: 'Get started building with Power BI', source: 'Microsoft Learn', url: `${ms}get-started-with-power-bi/` },
  pbiDesktop: { title: 'Download Power BI Desktop', source: 'Microsoft', url: 'https://learn.microsoft.com/en-us/power-bi/fundamentals/desktop-get-the-desktop', cost: 'Free, Windows only' },
  pbiData: { title: 'Get data in Power BI', source: 'Microsoft Learn', url: `${ms}get-data/` },
  pbiClean: { title: 'Clean, transform and load data', source: 'Microsoft Learn', url: `${ms}clean-data-power-bi/` },
  pbiModel: { title: 'Configure a semantic model', source: 'Microsoft Learn', url: `${ms}configure-semantic-model-power-bi/` },
  pbiStar: { title: 'Understand star schema', source: 'Microsoft', url: 'https://learn.microsoft.com/en-us/power-bi/guidance/star-schema' },
  daxWrite: { title: 'Write DAX formulas', source: 'Microsoft Learn', url: `${ms}dax-power-bi-write-formulas/` },
  daxCalc: { title: 'Create DAX calculations', source: 'Microsoft Learn', url: `${ms}dax-power-bi-create-calculations/` },
  daxFilter: { title: 'Modify DAX filter context', source: 'Microsoft Learn', url: `${ms}dax-power-bi-modify-filter/` },
  daxGuide: { title: 'CALCULATE', source: 'DAX Guide', url: 'https://dax.guide/calculate/' },
  daxTime: { title: 'Use DAX time intelligence', source: 'Microsoft Learn', url: `${ms}dax-power-bi-time-intelligence/` },
  pbiDesign: { title: 'Design Power BI reports', source: 'Microsoft Learn', url: `${ms}power-bi-effective-reports/` },
  pbiUx: { title: 'Enhance report designs', source: 'Microsoft Learn', url: `${ms}power-bi-effective-user-experience/` },
  pbiAnalytics: { title: 'Perform analytics in Power BI', source: 'Microsoft Learn', url: `${ms}perform-analytics-power-bi/` },
  finSample: { title: 'Financial Sample workbook', source: 'Microsoft', url: 'https://learn.microsoft.com/en-us/power-bi/create-reports/sample-financial-download' },
  merge: { title: 'Merge queries overview', source: 'Microsoft', url: 'https://learn.microsoft.com/en-us/power-query/merge-queries-overview' },
  unpivot: { title: 'Unpivot columns', source: 'Microsoft', url: 'https://learn.microsoft.com/en-us/power-query/unpivot-column' },
  // Thinking and communicating
  process: { title: 'The analytics process', source: 'Microsoft Learn', url: `${ms}data-analytics-microsoft/` },
  requirements: { title: 'Scope report requirements', source: 'Microsoft Learn', url: `${ms}power-bi-effective-requirements/` },
  chartGuide: { title: 'Chart guide', source: 'Storytelling with Data', url: 'https://www.storytellingwithdata.com/chart-guide' },
  dataToViz: { title: 'From data to viz', source: 'data-to-viz', url: 'https://www.data-to-viz.com/' },
  // Statistics
  khan: { title: 'Statistics and probability', source: 'Khan Academy', url: 'https://www.khanacademy.org/math/statistics-probability' },
  openIntro: { title: 'OpenIntro Statistics (free PDF)', source: 'OpenIntro', url: 'https://www.openintro.org/book/os/' },
  seeing: { title: 'Seeing Theory, visual statistics', source: 'Brown University', url: 'https://seeing-theory.brown.edu/' },
  // Python
  pyTutorial: { title: 'The Python tutorial', source: 'python.org', url: 'https://docs.python.org/3/tutorial/' },
  pyControl: { title: 'Control flow and functions', source: 'python.org', url: 'https://docs.python.org/3/tutorial/controlflow.html' },
  pyData: { title: 'Data structures', source: 'python.org', url: 'https://docs.python.org/3/tutorial/datastructures.html' },
  pyFiles: { title: 'Input, output and files', source: 'python.org', url: 'https://docs.python.org/3/tutorial/inputoutput.html' },
  pyErrors: { title: 'Errors and exceptions', source: 'python.org', url: 'https://docs.python.org/3/tutorial/errors.html' },
  kagglePy: { title: 'Python course', source: 'Kaggle Learn', url: 'https://www.kaggle.com/learn/python' },
  colab: { title: 'Notebook in the browser', source: 'Google Colab', url: 'https://colab.research.google.com/' },
  pd10: { title: '10 minutes to pandas', source: 'pandas', url: `${pandas}10min.html` },
  pdStart: { title: 'Getting started tutorials', source: 'pandas', url: 'https://pandas.pydata.org/docs/getting_started/intro_tutorials/index.html' },
  pdGroup: { title: 'Group by', source: 'pandas', url: `${pandas}groupby.html` },
  pdMerge: { title: 'Merge, join and concatenate', source: 'pandas', url: `${pandas}merging.html` },
  pdMissing: { title: 'Working with missing data', source: 'pandas', url: `${pandas}missing_data.html` },
  kagglePd: { title: 'Pandas course', source: 'Kaggle Learn', url: 'https://www.kaggle.com/learn/pandas' },
  kaggleClean: { title: 'Data cleaning course', source: 'Kaggle Learn', url: 'https://www.kaggle.com/learn/data-cleaning' },
  numpy: { title: 'NumPy for beginners', source: 'NumPy', url: 'https://numpy.org/doc/stable/user/absolute_beginners.html' },
  seaborn: { title: 'Introduction to seaborn', source: 'seaborn', url: 'https://seaborn.pydata.org/tutorial/introduction.html' },
  // Data and publishing
  retail: { title: 'Online Retail data', source: 'UCI', url: 'https://archive.ics.uci.edu/dataset/352/online+retail' },
  olist: { title: 'Brazilian e-commerce orders', source: 'Kaggle', url: 'https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce', cost: 'Free account needed' },
  playground: { title: 'Free practice datasets', source: 'Maven Analytics', url: 'https://mavenanalytics.io/data-playground' },
  indiaData: { title: 'Open Government Data', source: 'data.gov.in', url: 'https://www.data.gov.in/' },
  gitHello: { title: 'GitHub: Hello World', source: 'GitHub', url: 'https://docs.github.com/en/get-started/using-github/hello-world' },
  readme: { title: 'About README files', source: 'GitHub', url: 'https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes' },
  // Applying
  resumeGuide: { title: 'Creating a strong resume', source: 'Harvard College', url: 'https://careerservices.fas.harvard.edu/resources/create-a-strong-resume/' },
  star: { title: 'The STAR method', source: 'MIT', url: 'https://capd.mit.edu/resources/the-star-method-for-behavioral-interviews/' },
  aicte: { title: 'National Internship Portal', source: 'AICTE', url: 'https://internship.aicte-india.org/' },
  pmInternship: { title: 'PM Internship Scheme', source: 'Government of India', url: 'https://pminternship.mca.gov.in/' },
  ncs: { title: 'National Career Service', source: 'Government of India', url: 'https://ncs.gov.in/' },
  // Certificates
  certPl300: { title: 'Power BI Data Analyst (PL-300)', source: 'Microsoft', url: 'https://learn.microsoft.com/en-us/credentials/certifications/data-analyst-associate/', cost: 'Paid exam, free study material' },
  certSql: { title: 'SQL (Basic) skills test', source: 'HackerRank', url: 'https://www.hackerrank.com/skills-verification/sql_basic' },
  certGoogle: { title: 'Google Data Analytics', source: 'Coursera', url: 'https://www.coursera.org/professional-certificates/google-data-analytics', cost: 'Paid subscription' },
  certFcc: { title: 'Data Analysis with Python', source: 'freeCodeCamp', url: 'https://www.freecodecamp.org/learn/data-analysis-with-python' },
} as const satisfies Record<string, Resource>;

export type ResourceKey = keyof typeof RESOURCES;
export const resource = (key: ResourceKey): Resource => RESOURCES[key];
