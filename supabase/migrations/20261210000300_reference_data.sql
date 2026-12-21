-- Built-in reference data (user_id null = shared, read-only to the app).

insert into public.categories (user_id, slug, name, kind, is_essential, sort_order) values
  (null, 'food_groceries',  'Food and groceries', 'expense', true,  10),
  (null, 'food_delivery',   'Food delivery',      'expense', false, 20),
  (null, 'transportation',  'Transportation',     'expense', true,  30),
  (null, 'shopping',        'Shopping',           'expense', false, 40),
  (null, 'entertainment',   'Entertainment',      'expense', false, 50),
  (null, 'subscriptions',   'Subscriptions',      'expense', false, 60),
  (null, 'education',       'Education',          'expense', true,  70),
  (null, 'health',          'Health',             'expense', true,  80),
  (null, 'personal',        'Personal',           'expense', false, 90),
  (null, 'other_expense',   'Other',              'expense', false, 100),
  (null, 'salary',          'Salary / stipend',   'income',  false, 110),
  (null, 'freelance',       'Freelance',          'income',  false, 120),
  (null, 'refund',          'Refund',             'income',  false, 130),
  (null, 'other_income',    'Other income',       'income',  false, 140);
