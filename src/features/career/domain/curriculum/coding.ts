import { track } from './types';

export const PYTHON = track('python', 'job', [
  {
    slug: 'py-basics', title: 'Values, variables and conditions',
    goals: ['Run code in a notebook', 'Use numbers, text and True or False', 'Write if, elif and else'],
    learn: [45, 'Do the first two lessons of the Kaggle Python course. Run every cell and change something in it.', 'kagglePy', 'pyTutorial'],
    practice: [40, 'In a notebook: a margin calculator that takes revenue and cost and prints a label (loss, low, healthy), then a function that cleans one phone number to ten digits.', 'colab'],
    done: ['The calculator handles revenue of 0', 'The phone function works on five messy examples', 'The notebook runs from top to bottom'],
    outcome: 'Your first useful functions.',
    quiz: [
      ['What does "5" + "3" give?', '"53"', '8', 'An error', '"8"', 'With text, + joins. Convert with int() to add.'],
      ['What is the difference between = and ==?', '= assigns, == compares', '= compares, == assigns', 'None', '== is only for text', 'A single = in an if is an error in Python.'],
      ['7 // 2 gives…', '3', '3.5', '1', '4', '// divides and drops the rest. % gives the rest.'],
    ],
  },
  {
    slug: 'py-structures', title: 'Lists, dictionaries and loops',
    goals: ['Store rows in lists and dictionaries', 'Loop and filter', 'Use a list comprehension'],
    learn: [45, 'Do the Kaggle lessons on lists, loops and dictionaries. Read the data structures page for the details.', 'kagglePy', 'pyData'],
    practice: [45, 'Type ten orders as a list of dictionaries. Without pandas, calculate revenue per city, the largest order and the cities with more than one order.', 'colab'],
    done: ['Revenue per city uses a dictionary', 'One filter is written as a comprehension', 'The totals match your calculator'],
    outcome: 'You understand what pandas does for you.',
    quiz: [
      ['How do you read a key that may be missing?', 'd.get("city", "unknown")', 'd["city"]', 'd.city', 'd("city")', 'get returns the default. Square brackets raise a KeyError.'],
      ['[x * 2 for x in [1, 2, 3] if x > 1] gives…', '[4, 6]', '[2, 4, 6]', '[2, 3]', '[4, 6, 8]', 'Filter first, then double.'],
      ['b = a for a list, then b.append(1). What happens to a?', 'It changes too', 'Nothing', 'It becomes empty', 'An error', 'Both names point to the same list. Use a.copy().'],
    ],
  },
  {
    slug: 'py-functions', title: 'Functions, files and errors',
    goals: ['Write small functions with clear names', 'Read a CSV file with the standard library', 'Handle an error on purpose'],
    learn: [40, 'Read about defining functions, reading files and handling exceptions. Try each example.', 'pyControl', 'pyFiles', 'pyErrors'],
    practice: [50, 'Save your ten orders as a CSV. Write load_orders(path), revenue_by(orders, key) and a main part that prints a small report. Add one broken row and make the loader report it with its line number.', 'colab'],
    done: ['No function is longer than 15 lines', 'The broken row is reported, not hidden', 'revenue_by works for city and for product'],
    outcome: 'A tiny report program.',
    quiz: [
      ['What does a function without return give back?', 'None', '0', 'An empty text', 'The last value', 'print shows a value. return hands it back.'],
      ['Why is "except: pass" dangerous?', 'It hides every error', 'It is slow', 'It ends the program', 'It only works in notebooks', 'Catch the error you expect and say what happened.'],
      ['with open("a.csv") as f: has which benefit?', 'The file is closed for you', 'It reads faster', 'It creates a backup', 'It sorts the rows', 'Also when an error happens inside the block.'],
    ],
  },
  {
    slug: 'py-git', title: 'Git, GitHub and a README',
    goals: ['Save versions of your work', 'Publish a project', 'Write a README that a recruiter reads'],
    learn: [30, 'Do the GitHub Hello World guide and read about README files.', 'gitHello', 'readme'],
    practice: [45, 'Create a repository for one project. Add the notebook or queries, a README (question, data, method, three findings, one picture) and check it on your phone, as a recruiter would.', 'gitHello'],
    done: ['The README starts with the question and the result', 'No passwords or personal data are inside', 'The link works in a private browser window'],
    outcome: 'A public project page.',
    quiz: [
      ['What belongs at the top of a project README?', 'The question and the main finding', 'The installation steps', 'The file list', 'Your school grades', 'Recruiters read for seconds. Lead with the result.'],
      ['You committed a password. Deleting it in the next commit…', 'is not enough, it stays in the history', 'is enough', 'removes the history', 'changes the password', 'Change the password at once.'],
      ['What is a commit?', 'A saved version with a message', 'A copy of the website', 'A comment', 'A branch', 'Small commits with clear messages show how you work.'],
    ],
  },
]);

export const PANDAS = track('pandas', 'job', [
  {
    slug: 'pd-load', title: 'Load and inspect a DataFrame',
    goals: ['Read CSV and Excel files', 'Select rows and columns with loc', 'Check types, missing values and ranges'],
    learn: [45, 'Read 10 minutes to pandas and the first getting started pages. Type the examples.', 'pd10', 'pdStart'],
    practice: [45, 'Load the retail data. Show shape, types and missing values. Convert the date column, filter to one country, and list the ten largest orders.', 'retail', 'colab'],
    done: ['InvoiceDate is a datetime', 'Filters use loc, no warnings appear', 'You compared one number with your Excel result'],
    outcome: 'Excel answers, now in code.',
    quiz: [
      ['How do you combine two filters?', 'df[(df.a > 1) & (df.b == "x")]', 'df[df.a > 1 and df.b == "x"]', 'df[df.a > 1, df.b == "x"]', 'df.filter(a > 1, b == "x")', 'Use & with brackets around each condition.'],
      ['What does df.info() show?', 'Column types and non-missing counts', 'Mean and median', 'The first rows', 'The file path', 'describe() gives statistics, head() the first rows.'],
      ['Customer ids appear as 17850.0. Why?', 'Missing values made the column float', 'They are prices', 'The file is broken', 'Excel rounded them', 'A plain integer column cannot hold NaN. Use a nullable type or text.'],
    ],
  },
  {
    slug: 'pd-group', title: 'Group, aggregate and pivot',
    goals: ['Use groupby with named aggregations', 'Build a pivot table', 'Get the top N per group'],
    learn: [40, 'Read the group by guide up to named aggregation. Compare it with GROUP BY in SQL.', 'pdGroup', 'kagglePd'],
    practice: [50, 'From the retail data: revenue, orders and customers per country in one groupby, revenue by month and country as a pivot, and the top 3 products per country.', 'retail', 'colab'],
    done: ['The aggregated columns have clear names', 'Orders are counted as distinct invoices', 'One result matches your SQL or Excel version'],
    outcome: 'Summaries for any question.',
    quiz: [
      ['Which counts different invoices per country?', 'groupby("Country")["InvoiceNo"].nunique()', 'groupby("Country")["InvoiceNo"].count()', 'groupby("InvoiceNo").size()', 'df["InvoiceNo"].unique()', 'count counts rows. nunique counts different values.'],
      ['By default groupby leaves out…', 'rows where the key is missing', 'the last group', 'duplicates', 'text columns', 'Set dropna=False to keep them.'],
      ['groupby(...).transform("sum") returns…', 'one value for each original row', 'one row per group', 'a single number', 'a list', 'Useful for shares: value divided by group total.'],
    ],
  },
  {
    slug: 'pd-merge', title: 'Merge tables safely',
    goals: ['Join DataFrames like SQL tables', 'Detect lost and repeated rows', 'Use validate and indicator'],
    learn: [35, 'Read the merge guide: how, on, validate and indicator.', 'pdMerge'],
    practice: [50, 'Use the Brazilian e-commerce files. Join orders, order items and products. Check the row count after each step and find orders without items.', 'olist', 'colab'],
    done: ['Each merge uses validate', 'You explained every change in row count', 'You found the unmatched orders with indicator'],
    outcome: 'One analysis table from several files.',
    quiz: [
      ['What does validate="one_to_many" do?', 'Raises an error when the left key repeats', 'Removes duplicates', 'Sorts the keys', 'Changes the join type', 'It protects you from silent row multiplication.'],
      ['The default join in pandas merge is…', 'inner', 'left', 'outer', 'cross', 'Rows without a match disappear, so say what you want.'],
      ['Which stacks two tables with the same columns?', 'pd.concat([a, b])', 'a.merge(b)', 'a.join(b)', 'a + b', 'concat adds rows, merge adds columns.'],
    ],
  },
  {
    slug: 'pd-numpy', title: 'NumPy and fast calculations',
    goals: ['Calculate on whole columns', 'Use where and select for labels', 'Know when a loop is too slow'],
    learn: [30, 'Read the NumPy beginner page up to broadcasting.', 'numpy'],
    practice: [40, 'Rewrite a loop that labels orders as small, medium or large with np.select. Time both versions on the retail data.', 'retail', 'colab'],
    done: ['Both versions give the same labels', 'You measured the time', 'No loop over rows is left'],
    outcome: 'Code that stays fast on large files.',
    quiz: [
      ['Why is df["a"] * df["b"] faster than a loop?', 'It runs on the whole column in compiled code', 'It uses the internet', 'It skips rows', 'It rounds', 'This is called vectorised calculation.'],
      ['np.where(x > 0, "up", "down") for x = 0 gives…', '"down"', '"up"', 'NaN', 'an error', '0 is not greater than 0.'],
      ['np.mean of [1, 2, nan] is…', 'nan', '1.5', '1', '3', 'Use np.nanmean, or pandas, which skips missing values.'],
    ],
  },
  {
    slug: 'pd-plot', title: 'Explore and plot',
    goals: ['Make line, bar, histogram and scatter plots', 'Label a chart for a reader', 'Work through an analysis in order'],
    learn: [35, 'Read the seaborn introduction. Pick three plot types you will use often.', 'seaborn'],
    practice: [50, 'Explore the retail data with five plots: revenue by month, distribution of order value, top countries, quantity against price, and orders by weekday. Give each a title that states the finding.', 'retail', 'colab'],
    done: ['Axes have names and units', 'You handled the long tail of order values', 'Three plots led to a new question'],
    outcome: 'The exploration part of your Python project.',
    quiz: [
      ['Which plot shows how order values are distributed?', 'Histogram', 'Line chart', 'Pie chart', 'Bar chart of totals', 'It counts how many values fall into each range.'],
      ['A histogram has one long bar and an empty tail. You can…', 'use a log scale or zoom in', 'delete large values', 'add colours', 'use a pie', 'Show the detail without hiding that extremes exist.'],
      ['What comes before plotting?', 'Checking types and missing values', 'Choosing colours', 'Writing the conclusion', 'Publishing', 'Plots of unclean data mislead.'],
    ],
  },
]);

export const STATS = track('stats', 'job', [
  {
    slug: 'stat-describe', title: 'Describe data: centre, spread and shape',
    goals: ['Choose mean or median', 'Explain standard deviation and percentiles', 'Read a box plot'],
    learn: [40, 'On Khan Academy do the parts on summarising quantitative data. Look at Basic Probability in Seeing Theory for the pictures.', 'khan', 'seeing'],
    practice: [35, 'In Excel or Python: mean, median, standard deviation and the 10th and 90th percentile of order value in the retail data. Write two sentences for a manager who does not know statistics.', 'retail'],
    done: ['You explained why mean and median differ', 'Your text has no technical words', 'You marked the influence of extreme orders'],
    outcome: 'An honest description of a skewed metric.',
    quiz: [
      ['Order values have a few very large orders. Typical order value is best shown by…', 'the median', 'the mean', 'the maximum', 'the sum', 'Large values pull the mean up.'],
      ['The 90th percentile of delivery time is 6 days. That means…', '90% of deliveries took 6 days or less', '90% took exactly 6 days', 'the average is 6 days', '6% took 90 days', 'Percentiles are useful for service promises.'],
      ['A higher standard deviation means…', 'the values are spread more widely', 'the mean is higher', 'there are more rows', 'the data is wrong', 'It measures the typical distance from the mean.'],
    ],
  },
  {
    slug: 'stat-probability', title: 'Probability and distributions',
    goals: ['Calculate simple and conditional probabilities', 'Know the normal distribution', 'Avoid the base rate trap'],
    learn: [45, 'Read the probability chapter of OpenIntro, or do the Khan Academy unit. Work through three examples on paper.', 'openIntro', 'khan'],
    practice: [35, 'Solve: 1% of payments are fraud. A test finds 95% of them and wrongly flags 2% of good payments. What share of flagged payments is really fraud? Then simulate 100,000 payments in Excel or Python and compare.', 'seeing'],
    done: ['Your result by hand and by simulation is close to 32%', 'You can explain why it is not 95%'],
    outcome: 'A classic interview question, solved in two ways.',
    quiz: [
      ['Two independent events have probability 0.5 and 0.2. Both happen with…', '0.1', '0.7', '0.35', '0.25', 'Multiply independent probabilities.'],
      ['In a normal distribution, about 95% of values are within…', '2 standard deviations of the mean', '1 standard deviation', '3 standard deviations', 'half a standard deviation', '68%, 95% and 99.7% for one, two and three.'],
      ['A disease is rare and the test is good. Most positive results can still be wrong because…', 'healthy people are far more numerous', 'the test is broken', 'the sample is small', 'of rounding', 'A small error rate on a large group gives many false alarms.'],
    ],
  },
  {
    slug: 'stat-sampling', title: 'Samples and confidence intervals',
    goals: ['Recognise a biased sample', 'Explain a confidence interval', 'Know why larger samples help slowly'],
    learn: [40, 'Read the OpenIntro parts on sampling and confidence intervals. Play with the Frequentist Inference pages in Seeing Theory.', 'openIntro', 'seeing'],
    practice: [40, 'Take 100 random samples of 50 orders from the retail data. Calculate each mean and plot them. Repeat with samples of 500 and compare the spread.', 'retail', 'colab'],
    done: ['Two plots, for 50 and 500', 'The spread shrinks by a factor of about 3', 'You explained a 95% interval without the word probability'],
    outcome: 'A feeling for uncertainty.',
    quiz: [
      ['To halve the width of a confidence interval you need about…', '4 times the sample', '2 times the sample', '10 times the sample', 'the same sample', 'The width shrinks with the square root of the size.'],
      ['A survey in the app only reaches active users. The problem is…', 'selection bias', 'a small sample', 'a wrong average', 'rounding', 'People who left are missing, whatever the sample size.'],
      ['A 95% interval for conversion is 2% to 6%. You should say…', 'the estimate is still uncertain', 'conversion is 4%', 'conversion is below 6% for sure', 'the test failed', 'Report the range, not only the middle.'],
    ],
  },
  {
    slug: 'stat-testing', title: 'A/B tests and p-values',
    goals: ['State a hypothesis before looking', 'Read a p-value correctly', 'Name three ways a test goes wrong'],
    learn: [50, 'Read the OpenIntro chapter on hypothesis testing for proportions, or the Khan Academy unit on significance tests.', 'openIntro', 'khan'],
    practice: [45, 'Test: version A had 200 orders from 5,000 visits, version B 250 from 5,000. Calculate both rates, the difference, and a z-test for two proportions. Write a recommendation in four sentences.', 'colab'],
    done: ['Rates are 4% and 5%', 'z is about 2.4 and p below 0.05', 'You talk about the size of the effect, not only significance'],
    outcome: 'A test report you can explain.',
    quiz: [
      ['p = 0.03 means…', 'such a result would be rare if there were no difference', 'the chance that B is better is 97%', 'B is 3% better', 'the test is 3% wrong', 'It assumes no difference and asks how surprising the data is.'],
      ['You check a test every day and stop when p < 0.05. The problem:', 'false positives become more likely', 'the test is slower', 'the sample is too large', 'nothing', 'Fix the sample size before you start.'],
      ['A tiny difference is significant with 10 million users. You ask…', 'whether it is large enough to matter', 'for more users', 'to change the p-value', 'nothing, it is proven', 'Significant does not mean important.'],
    ],
  },
  {
    slug: 'stat-relations', title: 'Correlation and simple regression',
    goals: ['Interpret a correlation', 'Read slope and R squared', 'Separate correlation from cause'],
    learn: [40, 'Read the OpenIntro introduction to linear regression, or the Khan Academy unit on bivariate data.', 'openIntro', 'khan'],
    practice: [40, 'Use the Financial Sample: scatter plot of discount against profit, add a trend line with equation and R², and write what it says and what it does not.', 'finSample'],
    done: ['You interpreted the slope with units', 'You named another possible cause', 'You looked at the plot before the number'],
    outcome: 'A careful statement about two variables.',
    quiz: [
      ['Correlation of 0 means…', 'no linear relation', 'no relation at all', 'a strong relation', 'missing data', 'A U-shape can have a correlation near 0. Plot it.'],
      ['Ice cream sales and drownings rise together. Why?', 'Both depend on hot weather', 'Ice cream causes drowning', 'It is random', 'Drowning causes sales', 'A third factor drives both.'],
      ['R² = 0.4 means the line explains…', '40% of the variation', '40% of the rows', 'a 40% chance', 'an error of 40%', 'The rest comes from other things.'],
    ],
  },
]);
