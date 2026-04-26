# SkillForge

**SkillForge** is a full-stack Learning Management System (LMS) with a built-in talent portal. It supports three user roles — students, admins, and corporate recruiters — each with their own dashboard and capabilities.

Built with **Next.js 15**, **React 19**, **Supabase**, and **Tailwind CSS**.

---

## Features

**Students** can browse and enroll in courses, watch video lessons, submit assignments, track progress, and earn certificates.

**Admins** can create and publish courses, review student submissions, manage user roles, and view platform-wide analytics.

**Corporate users** can browse the certified talent pool and filter candidates by skills, scores, and certifications.

---

## Tech Stack

- **Frontend**: Next.js 15.1.4 (App Router), React 19, TypeScript
- **Backend**: Supabase (PostgreSQL, Auth, Storage)
- **Styling**: Tailwind CSS, Radix UI components
- **Auth**: Supabase Auth with SSR session management

---

## Getting Started

### 1. Prerequisites

- Node.js 18+
- A [Supabase](https://supabase.com) account with a new project created

### 2. Clone and Install

```bash
git clone https://github.com/KarandeepSingh186/skillforge.git
cd skillforge
npm install
```

### 3. Configure Environment Variables

Copy the example env file and fill in your Supabase credentials:

```bash
cp .env.local.example .env.local
```

Edit `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-secret-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

**Where to find these values in Supabase:**
- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` → Project dashboard → Connect → API Keys tab
- `SUPABASE_SERVICE_ROLE_KEY` → Project Settings → API → Service Role key (click reveal)

> ⚠️ Never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser. It bypasses all Row Level Security.

### 4. Run Database Migrations

Go to your Supabase project → **SQL Editor**, and run the migration files in order:

**Step 1 — Initial schema** (tables, RLS policies, triggers):
Copy and run the contents of:
```
supabase/migrations/001_initial_schema.sql
```

**Step 2 — Notification preferences**:
Copy and run the contents of:
```
supabase/migrations/002_notification_prefs.sql
```

> Alternatively, if you have the Supabase CLI installed: `supabase db push`

### 5. Run the Seed File

In Supabase SQL Editor, copy and run:
```
supabase/seeds/001_admin_seed.sql
```

This creates the default admin account and seeds 5 sample courses.

### 6. Start the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Default Login Credentials

After running the seed file, use these credentials to log in as admin:

| Field    | Value                              |
|----------|------------------------------------|
| Email    | `ks.karandeepsingh321@gmail.com`   |
| Password | `SkillForge@123456`               |
| Role     | Admin                              |

To create student or corporate accounts, use the `/signup` page and select the appropriate role.

---

## User Roles

| Role        | Capabilities |
|-------------|--------------|
| `student`   | Enroll in courses, watch lessons, submit assignments, earn certificates |
| `admin`     | Manage courses and lessons, review submissions, promote users, full analytics |
| `corporate` | Browse certified talent pool, filter candidates by skills |

Role-based routing is enforced at the middleware level:
- `/admin/*` — admin only
- `/corporate/*` — corporate or admin
- `/student/*` — student (default after signup)

---

## Project Structure

```
skillforge/
├── src/
│   ├── app/
│   │   ├── (auth)/             # Login and signup pages
│   │   ├── (dashboard)/
│   │   │   ├── admin/          # Admin dashboard, courses, submissions, users
│   │   │   ├── corporate/      # Talent pool
│   │   │   ├── student/        # Courses, learn, submissions, certificates
│   │   │   └── settings/       # Account settings
│   │   └── auth/callback/      # Supabase auth callback handler
│   ├── components/
│   │   ├── auth/               # LoginForm, SignupForm
│   │   ├── dashboard/          # Shared dashboard widgets
│   │   └── ui/                 # Radix UI base components
│   ├── lib/
│   │   ├── supabase/           # client.ts, server.ts, service.ts
│   │   ├── queries/            # student.ts, admin.ts, corporate.ts
│   │   ├── actions/            # Server Actions (admin role changes etc.)
│   │   └── types.ts            # TypeScript interfaces
│   └── middleware.ts           # Auth + role-based route protection
├── supabase/
│   ├── migrations/             # SQL schema files (run in order)
│   ├── seeds/                  # Default admin user + sample courses
│   └── scripts/                # Utility SQL (promote user, handover)
└── .env.local.example
```

---

## Database Schema

The database has 8 tables:

- **profiles** — Extended user data (role, bio, skills, social links)
- **courses** — Course metadata (title, level, tags, publish status)
- **lessons** — Lessons within courses (video, article, quiz, assignment)
- **enrollments** — Student course enrollments with progress tracking
- **lesson_progress** — Per-lesson completion and watch percentage
- **submissions** — Student assignment uploads with review status and scores
- **certifications** — Issued certificates on course completion
- **skill_scores** — Normalized skill assessment scores per student (0–100)

All tables have Row Level Security (RLS) enabled. Students only access their own data; admins access everything; corporate users can view student profiles and scores.

---

## Supabase Client Architecture

Three Supabase client types are used:

- **`client.ts`** — Browser client for client components (`"use client"`)
- **`server.ts`** — Server client for Server Components and Server Actions
- **`service.ts`** — Service-role client (bypasses RLS) — used only server-side for admin operations

---

## Available Scripts

```bash
npm run dev      # Start development server on port 3000
npm run build    # Build for production
npm run start    # Start production server
npm run lint     # Run ESLint
```

---

## Storage Buckets

The following Supabase Storage buckets are used (create them in your Supabase project under Storage):

| Bucket               | Access  | Max Size |
|----------------------|---------|----------|
| `course-thumbnails`  | Public  | 5 MB     |
| `lesson-videos`      | Private | 500 MB   |
| `submissions`        | Private | 50 MB    |
| `certificates`       | Private | 5 MB     |
| `avatars`            | Public  | 2 MB     |

---

## Admin Utilities

**Promote any user to admin** — run in Supabase SQL Editor:
```sql
UPDATE profiles SET role = 'admin' WHERE email = 'user@example.com';
```

**Change admin credentials (client handover)** — see:
```
supabase/scripts/handover_change_credentials.sql
```

---

## Deployment

This project is ready to deploy on [Vercel](https://vercel.com):

1. Push to GitHub
2. Import into Vercel
3. Add all four environment variables from `.env.local` in Vercel's project settings
4. Set `NEXT_PUBLIC_APP_URL` to your production domain
5. Deploy

---

## License

MIT
