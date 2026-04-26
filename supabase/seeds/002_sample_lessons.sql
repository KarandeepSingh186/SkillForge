-- ============================================================
-- Seed 002: Sample Lessons for Testing
-- ============================================================
-- Run AFTER migration 001_initial_schema.sql and seed 001_admin_seed.sql.
-- Adds 4–5 lessons to each of the 3 published courses seeded in
-- the initial migration, so you can test the full student flow
-- (enroll → view lessons → mark complete → see progress update).
--
-- Courses seeded in migration 001:
--   1. React & Next.js Mastery          (react-nextjs-mastery)
--   2. Python for Data Science          (python-data-science)
--   3. Full-Stack with Supabase         (fullstack-supabase)
--   4. UI/UX Design Fundamentals        (uiux-design-fundamentals) [published]
--   5. Cloud Architecture on AWS        (cloud-architecture-aws)   [draft — skip]
-- ============================================================

DO $$
DECLARE
  v_course_react    UUID;
  v_course_python   UUID;
  v_course_supabase UUID;
  v_course_uiux     UUID;
BEGIN
  -- Resolve course IDs by slug
  SELECT id INTO v_course_react    FROM courses WHERE slug = 'react-nextjs-mastery';
  SELECT id INTO v_course_python   FROM courses WHERE slug = 'python-data-science';
  SELECT id INTO v_course_supabase FROM courses WHERE slug = 'fullstack-supabase';
  SELECT id INTO v_course_uiux     FROM courses WHERE slug = 'uiux-design-fundamentals';

  -- ── React & Next.js Mastery ──────────────────────────────────────
  IF v_course_react IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM lessons WHERE course_id = v_course_react LIMIT 1
  ) THEN
    INSERT INTO lessons (course_id, title, lesson_type, order_index, duration_secs, is_preview, content) VALUES
    (v_course_react, 'Welcome & Course Overview',           'video',      1,  420,  TRUE,
      'Welcome to React & Next.js Mastery! In this course you will learn:
• React 19 fundamentals and hooks
• Next.js 15 App Router patterns
• Server Components and Server Actions
• TypeScript with React
• Deploying to Vercel

By the end you will be able to build production-grade full-stack web apps.'),

    (v_course_react, 'React Fundamentals: JSX & Components', 'article',  2,  0,    FALSE,
      'React is a JavaScript library for building user interfaces. The core idea is simple: describe what your UI should look like as a function of state.

**JSX** is a syntax extension that lets you write HTML-like code in JavaScript:

```jsx
function Greeting({ name }) {
  return <h1>Hello, {name}!</h1>;
}
```

**Key Concepts:**
1. Components are functions that return JSX
2. Props are read-only inputs to a component
3. State is mutable data that triggers re-renders
4. The virtual DOM efficiently updates the real DOM

**Practice:** Create a simple Card component that accepts title and description as props.'),

    (v_course_react, 'useState and useEffect Hooks',        'video',      3,  1800, FALSE,
      'React Hooks let you use state and other React features in functional components.

useState: const [count, setCount] = useState(0)
useEffect: runs side effects after render'),

    (v_course_react, 'Next.js App Router Deep Dive',        'video',      4,  2400, FALSE,
      'The App Router is Next.js 13+ routing system built on React Server Components. Key concepts: layouts, pages, loading states, error boundaries, and parallel routes.'),

    (v_course_react, 'Server Actions & Data Fetching',      'article',    5,  0,    FALSE,
      'Server Actions allow you to run server-side code directly from your React components without building an API endpoint.

```tsx
"use server";
export async function createPost(formData: FormData) {
  const title = formData.get("title");
  await db.posts.create({ data: { title } });
  revalidatePath("/posts");
}
```

Use the `use server` directive at the top of a file or function to mark it as a Server Action.'),

    (v_course_react, 'Final Project & Deployment',          'assignment', 6,  0,    FALSE,
      'Build and deploy a full-stack Next.js application.

**Requirements:**
1. A Next.js 15 app with App Router
2. At least 3 pages with navigation
3. One Server Action for data mutation
4. Deployed to Vercel

Submit your GitHub repo link and the live Vercel URL.');
  END IF;

  -- ── Python for Data Science ──────────────────────────────────────
  IF v_course_python IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM lessons WHERE course_id = v_course_python LIMIT 1
  ) THEN
    INSERT INTO lessons (course_id, title, lesson_type, order_index, duration_secs, is_preview, content) VALUES
    (v_course_python, 'Introduction to Python & Setup',          'video',      1,  600,  TRUE,
      'In this lesson we set up Python 3.11+, pip, and a virtual environment. We also install the core data science libraries: NumPy, Pandas, Matplotlib, and Scikit-learn.'),

    (v_course_python, 'NumPy: Arrays & Vectorized Operations',   'article',    2,  0,    FALSE,
      'NumPy is the foundation of Python data science. It provides the ndarray — an efficient multi-dimensional array.

```python
import numpy as np

# Create arrays
arr = np.array([1, 2, 3, 4, 5])
matrix = np.zeros((3, 3))

# Vectorized operations (no loops needed)
result = arr * 2 + 1  # [3, 5, 7, 9, 11]

# Statistical functions
print(arr.mean(), arr.std(), arr.sum())
```

NumPy operations are orders of magnitude faster than Python loops because they are implemented in C.'),

    (v_course_python, 'Pandas: DataFrames for Data Analysis',    'video',      3,  2100, FALSE,
      'Pandas provides the DataFrame — a labeled 2D data structure like a spreadsheet in Python. Learn to load CSV files, filter data, group by columns, and perform aggregations.'),

    (v_course_python, 'Data Visualisation with Matplotlib',      'video',      4,  1500, FALSE,
      'Create bar charts, line graphs, scatter plots and heatmaps with Matplotlib and Seaborn.'),

    (v_course_python, 'Intro to Machine Learning with Sklearn',   'article',    5,  0,    FALSE,
      'Scikit-learn makes it simple to train ML models:

```python
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2)
model = LogisticRegression()
model.fit(X_train, y_train)
print(accuracy_score(y_test, model.predict(X_test)))
```

We cover linear regression, logistic regression, decision trees, and model evaluation.'),

    (v_course_python, 'Capstone: Predict House Prices',           'assignment', 6,  0,    FALSE,
      'Apply everything you have learned to predict house prices using the Boston Housing dataset.

**Steps:**
1. Load the dataset with Pandas
2. Explore with descriptive statistics and visualisations
3. Preprocess (handle missing values, encode categoricals)
4. Train at least 2 regression models
5. Evaluate using RMSE and R²
6. Submit a Jupyter notebook with your analysis.');
  END IF;

  -- ── Full-Stack with Supabase ─────────────────────────────────────
  IF v_course_supabase IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM lessons WHERE course_id = v_course_supabase LIMIT 1
  ) THEN
    INSERT INTO lessons (course_id, title, lesson_type, order_index, duration_secs, is_preview, content) VALUES
    (v_course_supabase, 'What is Supabase?',                      'video',      1,  540,  TRUE,
      'Supabase is an open-source Firebase alternative. It gives you a hosted PostgreSQL database, Auth, Realtime subscriptions, Edge Functions, and Storage — all with a generous free tier.'),

    (v_course_supabase, 'Database Design & Migrations',           'article',    2,  0,    FALSE,
      'Good schema design is the foundation of any solid application.

**Supabase uses PostgreSQL** — a powerful relational database with:
• Strong typing (TEXT, INTEGER, UUID, TIMESTAMPTZ, etc.)
• JSONB columns for flexible data
• Row Level Security (RLS) for fine-grained access control
• Triggers and functions for server-side logic

**Example migration:**
```sql
CREATE TABLE posts (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  body       TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own posts"
  ON posts FOR ALL USING (auth.uid() = user_id);
```'),

    (v_course_supabase, 'Authentication: Email, OAuth, Magic Link', 'video',    3,  1800, FALSE,
      'Supabase Auth supports email/password, magic link, and 20+ OAuth providers (GitHub, Google, etc.). In this lesson we integrate auth into a Next.js app using @supabase/ssr.'),

    (v_course_supabase, 'Realtime Subscriptions',                   'video',    4,  1200, FALSE,
      'Supabase Realtime lets you subscribe to database changes using WebSockets. Build a live chat app in this lesson.'),

    (v_course_supabase, 'Supabase Storage: File Uploads',           'article',  5,  0,    FALSE,
      'Supabase Storage provides S3-compatible object storage.

```typescript
const { data, error } = await supabase.storage
  .from("avatars")
  .upload(`public/${userId}.png`, file, { upsert: true });

const { data: urlData } = supabase.storage
  .from("avatars")
  .getPublicUrl(`public/${userId}.png`);
```

Storage supports fine-grained RLS policies just like database tables.'),

    (v_course_supabase, 'Edge Functions & Webhooks',                'video',    6,  1500, FALSE,
      'Supabase Edge Functions are TypeScript functions that run close to your users using Deno. Use them for webhooks, custom auth hooks, and server-side logic.'),

    (v_course_supabase, 'Capstone: Build a Realtime Task Manager',  'assignment', 7, 0,   FALSE,
      'Build a full-stack task manager using Supabase and Next.js.

**Requirements:**
1. User authentication (email + password)
2. CRUD operations on tasks (Postgres + RLS)
3. Realtime updates when tasks change
4. File attachment upload (Supabase Storage)
5. Deployed to Vercel with environment variables set

Submit your GitHub repo and live URL.');
  END IF;

  -- ── UI/UX Design Fundamentals ─────────────────────────────────────
  IF v_course_uiux IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM lessons WHERE course_id = v_course_uiux LIMIT 1
  ) THEN
    INSERT INTO lessons (course_id, title, lesson_type, order_index, duration_secs, is_preview, content) VALUES
    (v_course_uiux, 'Introduction to UI/UX Design',              'video',      1,  480,  TRUE,
      'UI (User Interface) design focuses on the visual elements users interact with. UX (User Experience) design focuses on how users feel when using a product. Great products need both.'),

    (v_course_uiux, 'Design Principles: Hierarchy & Contrast',   'article',    2,  0,    FALSE,
      'Core visual design principles that every designer must know:

**Visual Hierarchy** — Guide the eye by varying size, weight, and color. The most important element should be the most visually prominent.

**Contrast** — Ensure enough contrast between text and background (WCAG AA requires 4.5:1 for normal text).

**Whitespace** — "Empty" space is not wasted space. It creates breathing room and improves readability.

**Alignment** — Elements aligned to a grid look intentional and professional.

**Repetition** — Repeat design elements (colors, fonts, styles) to create consistency and brand recognition.'),

    (v_course_uiux, 'Figma Crash Course',                        'video',      3,  2700, FALSE,
      'A complete tour of Figma: frames, components, auto-layout, variants, prototyping, and sharing. By the end you will have a basic design system set up.'),

    (v_course_uiux, 'Designing a Design System',                 'article',    4,  0,    FALSE,
      'A design system is a collection of reusable components and rules that help teams build consistent products faster.

Components to include:
• Color palette (primary, secondary, neutral, semantic)
• Typography scale (heading 1–6, body, caption)
• Spacing scale (4px grid)
• Button variants (primary, secondary, destructive, ghost)
• Form inputs, checkboxes, radio buttons
• Icons
• Card and modal patterns'),

    (v_course_uiux, 'Accessibility in UI Design',                'article',    5,  0,    FALSE,
      'Accessible design benefits everyone, not just users with disabilities.

**WCAG 2.1 key guidelines:**
1. Perceivable — Provide text alternatives for non-text content
2. Operable — All functionality accessible via keyboard
3. Understandable — Text is readable and predictable
4. Robust — Compatible with assistive technologies

**Quick wins:**
• Min 4.5:1 contrast ratio for normal text
• Focus indicators on all interactive elements
• Descriptive alt text on images
• Form labels for all inputs
• ARIA roles where semantic HTML is not enough');
  END IF;

  RAISE NOTICE 'Sample lessons seeded successfully.';
END $$;
