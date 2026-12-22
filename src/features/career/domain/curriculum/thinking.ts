import { track } from './types';

export const VIZ = track('viz', 'core', [
  {
    slug: 'viz-choice', title: 'Choosing the right chart',
    goals: ['Match a question to a chart', 'Spot misleading charts', 'Remove what does not help'],
    learn: [30, 'Use the decision tree on data-to-viz for three questions of your own. Read the pages for bar, line and scatter in the chart guide.', 'dataToViz', 'chartGuide'],
    practice: [35, 'Find five charts in the news or online. For each write: the question it answers, one problem, and the chart you would use. Rebuild one of them in Excel.', 'chartGuide'],
    done: ['Five short reviews are written', 'One chart is rebuilt with fewer elements', 'You found at least one cut axis or confusing colour'],
    outcome: 'A trained eye, and one before-and-after example for your portfolio.',
    quiz: [
      ['Which chart shows the relation between price and quantity?', 'Scatter plot', 'Pie chart', 'Line chart', 'Stacked bar', 'Two numbers for each item: a scatter plot.'],
      ['You compare 12 categories. Which is best?', 'Sorted horizontal bars', 'A pie with 12 parts', 'A line', 'A gauge', 'Bars are easy to compare, and horizontal labels are easy to read.'],
      ['What is wrong with two different y axes in one chart?', 'The crossing point depends on the scales you choose', 'It is not possible in Excel', 'It needs more data', 'Nothing', 'It suggests a relation that the scales created.'],
      ['Which part can usually go?', 'Heavy grid lines', 'Axis labels', 'The unit', 'The title', 'Keep what helps the reader decode the values.'],
    ],
  },
  {
    slug: 'viz-story', title: 'Telling a story with data',
    goals: ['Order charts into an argument', 'Annotate the point that matters', 'Adapt the message to the reader'],
    learn: [25, 'Read two makeovers in the chart guide. Note the order: context, change, cause, action.', 'chartGuide'],
    practice: [40, 'Take one finding from your work. Make a page with one chart, one sentence as the title and one annotation. Then write the same message for a manager and for another analyst.', 'chartGuide'],
    done: ['The title is a full sentence with a number', 'One annotation points to the key moment', 'The two versions differ in detail, not in facts'],
    outcome: 'One page you can put in your portfolio.',
    quiz: [
      ['What comes first in a story for a manager?', 'The conclusion', 'The method', 'The table with all rows', 'The limits of the data', 'Busy readers want the answer, then the reasons.'],
      ['Where do limits of the data belong?', 'In the page, short and visible', 'Nowhere', 'Only if someone asks', 'In the file name', 'Readers must know how far to trust the result.'],
      ['Which annotation helps most?', '"Price change on 3 May" at the drop', '"Line chart"', '"Data from system"', '"Important"', 'It explains the change at the place where it happened.'],
      ['A chart does not support your message. You should…', 'change the message', 'hide the chart', 'cut the axis', 'choose another period', 'The data leads, not the story.'],
    ],
  },
]);

export const BUSINESS = track('business', 'core', [
  {
    slug: 'biz-questions', title: 'From vague request to clear question',
    goals: ['Turn a request into a measurable question', 'Define a KPI without gaps', 'Ask what decision depends on the answer'],
    learn: [30, 'Read about the analytics process and scoping requirements. Collect the questions a good analyst asks before starting.', 'process', 'requirements'],
    practice: [35, 'Take three vague requests: "How are sales?", "Are customers happy?", "Is the app growing?". For each write the decision behind it, one KPI with exact definition, the period, the data needed and what result would change the decision.', 'requirements'],
    done: ['Each KPI has a formula, a period and a filter', 'Each has a result that would change a decision', 'You wrote one question you would ask back'],
    outcome: 'A one-page template for every project brief.',
    quiz: [
      ['Which is a complete KPI definition?', 'Orders delivered on time / delivered orders, per week', 'Customer happiness', 'Good sales', 'Number of things sold', 'It says what is counted, against what, and when.'],
      ['A manager asks for "all the data". You should ask…', 'which decision they want to make', 'for a bigger computer', 'which colour they prefer', 'nothing, just export it', 'The decision tells you what is needed.'],
      ['Active user is defined differently by two teams. First you…', 'agree on one written definition', 'average both numbers', 'use the higher number', 'build two reports', 'Without a shared definition every comparison is wrong.'],
      ['Which is a leading indicator for revenue?', 'New trial sign-ups this week', 'Revenue of last quarter', 'Last year\'s profit', 'Tax paid', 'It changes before the revenue does.'],
    ],
  },
  {
    slug: 'biz-metrics', title: 'Business metrics every analyst knows',
    goals: ['Explain margin, conversion, retention, churn and average order value', 'Calculate them from raw rows', 'Know how each can mislead'],
    learn: [30, 'Write one card for each metric: definition, formula, one example, one trap. Save them as revision cards in TRACK.', 'process'],
    practice: [40, 'From the retail data calculate: average order value, repeat customer rate, revenue per customer and the cancellation rate. Write what each says about the business, and one reason why it could be wrong.', 'retail'],
    done: ['Four metrics with formulas', 'Each has one limit', 'You decided how cancellations count, and wrote it down'],
    outcome: 'Numbers with meaning, ready for case questions.',
    quiz: [
      ['Revenue 200, cost 150. What is the margin?', '25%', '33%', '50%', '75%', 'Margin is profit divided by revenue: 50 / 200.'],
      ['Churn rate is…', 'customers lost in a period / customers at its start', 'new customers / all customers', 'revenue lost / days', 'visits without a purchase', 'Fix the start group first, then count who left.'],
      ['Conversion went up while orders went down. How?', 'Visits fell even more', 'It is impossible', 'Prices rose', 'The report is wrong', 'A rate can rise when the base shrinks. Always show both.'],
      ['Average order value rose. That alone means…', 'orders are larger, not that total revenue grew', 'revenue grew', 'there are more customers', 'profit grew', 'Fewer, larger orders can still mean less revenue.'],
    ],
  },
  {
    slug: 'biz-case', tier: 'job', title: 'Case questions',
    goals: ['Structure an open problem in two minutes', 'Break a metric into its drivers', 'Suggest a test, not only an opinion'],
    learn: [30, 'Learn metric trees: revenue = visitors × conversion × order value. Each branch can be split by product, region, channel and time.', 'process'],
    practice: [45, 'Answer three cases aloud, ten minutes each: "Orders fell 15% last week", "Should we give free delivery?", "Which store should we close?". Write the tree and the first three checks for each.', 'process'],
    done: ['Three metric trees are drawn', 'You check data quality before causes', 'Each case ends with a recommendation and what could change it'],
    outcome: 'A method for the most open part of an interview.',
    quiz: [
      ['Orders fell 15%. What is the first check?', 'Whether the tracking or data is complete', 'Whether to lower prices', 'What competitors do', 'Whether to fire someone', 'Many sudden drops are data problems.'],
      ['Revenue = visitors × conversion × order value. All flat but one: conversion fell 20%. Revenue fell…', 'about 20%', 'about 7%', 'about 60%', 'nothing', 'In a product, a change in one factor passes through fully.'],
      ['How do you test free delivery?', 'Offer it to a random group and compare', 'Offer it to loyal customers', 'Ask the team', 'Compare with last year', 'A random split makes the groups comparable.'],
    ],
  },
]);

export const CLEANING = track('cleaning', 'job', [
  {
    slug: 'clean-missing', title: 'Missing values and outliers',
    goals: ['Decide between keeping, filling and removing', 'Find outliers with a rule', 'Document the effect of each choice'],
    learn: [35, 'Do the first lessons of the Kaggle course and read the pandas page on missing data.', 'kaggleClean', 'pdMissing'],
    practice: [50, 'In the retail data: measure missing values per column and per month, compare average revenue with and without them, and mark outliers in quantity with the 1.5 × IQR rule. Do not delete any.', 'retail', 'colab'],
    done: ['A table with the missing share per column', 'The effect of removing rows is measured', 'Outliers are marked and three are explained'],
    outcome: 'Decisions backed by numbers.',
    quiz: [
      ['Income is missing mostly for older people. Dropping those rows…', 'biases the result', 'is always fine', 'improves accuracy', 'changes nothing', 'The missing group is different from the rest.'],
      ['An outlier is real, a very large order. You should…', 'keep it and report its effect', 'delete it', 'replace it with the mean', 'hide it', 'Remove only errors. Show results with and without it.'],
      ['Which value is less affected by outliers?', 'Median', 'Mean', 'Maximum', 'Sum', 'The median depends on the middle, not on extremes.'],
    ],
  },
  {
    slug: 'clean-pipeline', title: 'A cleaning script you can run again',
    goals: ['Turn manual steps into functions', 'Test assumptions with code', 'Keep raw, clean and report data apart'],
    learn: [30, 'Read the remaining lessons of the Kaggle course, mainly inconsistent text and dates.', 'kaggleClean'],
    practice: [60, 'Write one notebook that loads the raw retail file, cleans it in functions, checks it (unique keys, no negative prices, dates in range) and saves the result. Run it twice from the start.', 'retail', 'colab'],
    done: ['Running it twice gives the same result', 'At least four checks stop the run when they fail', 'The raw file is never changed'],
    outcome: 'A pipeline for your Python project.',
    quiz: [
      ['Why should a cleaning script never overwrite raw data?', 'You could not repeat or check the steps', 'It is slower', 'Python forbids it', 'Files get larger', 'The raw data is your only proof.'],
      ['"Hyderabad", "hyderabad " and "HYD" are the same city. You…', 'normalise case and spaces, then map known variants', 'delete the variants', 'keep three cities', 'sort them', 'Simple rules first, then a small mapping table.'],
      ['What does an assert in a notebook do?', 'Stops the run when a condition is false', 'Prints a value', 'Fixes the data', 'Saves the file', 'It catches a wrong assumption early.'],
    ],
  },
]);
