// ============================================================
// SkillForge — Shared TypeScript Types
// ============================================================

export type UserRole = "student" | "admin" | "corporate";
export type SubmissionStatus = "pending" | "approved" | "rejected";
export type LessonType = "video" | "article" | "quiz" | "assignment";
export type CourseLevel = "beginner" | "intermediate" | "advanced";

// ─── Database row types ────────────────────────────────────

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  email: string | null;
  avatar_url: string | null;
  bio: string | null;
  skills: string[];
  location: string | null;
  company: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Course {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  thumbnail_url: string | null;
  level: CourseLevel;
  tags: string[];
  duration_hours: number;
  is_published: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Lesson {
  id: string;
  course_id: string;
  title: string;
  lesson_type: LessonType;
  video_url: string | null;
  duration_secs: number;
  content: string | null;
  order_index: number;
  is_preview: boolean;
  created_at: string;
  updated_at: string;
}

export interface Enrollment {
  id: string;
  student_id: string;
  course_id: string;
  enrolled_at: string;
  completed_at: string | null;
  progress: number;
}

export interface Submission {
  id: string;
  student_id: string;
  lesson_id: string;
  file_path: string;
  file_name: string;
  file_size: number | null;
  file_type: string | null;
  status: SubmissionStatus;
  score: number | null;
  feedback: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  submitted_at: string;
  updated_at: string;
}

export interface Certification {
  id: string;
  student_id: string;
  course_id: string;
  certificate_url: string | null;
  issued_at: string;
}

export interface SkillScore {
  id: string;
  student_id: string;
  skill_name: string;
  score: number;
  updated_at: string;
}

// ─── Enriched / joined types ───────────────────────────────

export interface CourseWithEnrollment extends Course {
  enrollment?: Enrollment;
  lesson_count?: number;
}

export interface SubmissionWithDetails extends Submission {
  student?: Pick<Profile, "id" | "full_name" | "email" | "avatar_url">;
  lesson?: Pick<Lesson, "id" | "title">;
  course?: Pick<Course, "id" | "title">;
}

export interface StudentWithStats extends Profile {
  enrollments_count?: number;
  certifications_count?: number;
  avg_score?: number;
  skill_scores?: SkillScore[];
}

// ─── UI / component types ─────────────────────────────────

export interface NavItem {
  title: string;
  href: string;
  icon: string;
  badge?: number;
  roles: UserRole[];
}

export interface StatCard {
  label: string;
  value: string | number;
  delta?: string;
  deltaType?: "positive" | "negative" | "neutral";
  icon: string;
  color?: "primary" | "accent" | "success" | "warning" | "danger";
}

export interface ActivityItem {
  id: string;
  type: "enrollment" | "submission" | "certification" | "review";
  message: string;
  time: string;
  avatar?: string;
}

// ─── API response types ────────────────────────────────────

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  count: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
