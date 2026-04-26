import React from "react";
import Link from "next/link";
import { cn, levelColor } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { PlayCircle, Clock, ArrowRight } from "lucide-react";
import type { CourseWithEnrollment } from "@/lib/types";

interface CourseProgressCardProps {
  course: CourseWithEnrollment;
  delay?: number;
}

export function CourseProgressCard({ course, delay = 0 }: CourseProgressCardProps) {
  const progress = course.enrollment?.progress ?? 0;
  const isCompleted = progress >= 100;
  const lessonCount = course.lesson_count ?? 0;
  const completedLessons = Math.round((progress / 100) * lessonCount);

  return (
    <div
      className="glass-card p-5 group hover:translate-y-[-2px] transition-all duration-200 animate-fade-in"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex gap-4">
        {/* Thumbnail */}
        <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-[#6c63ff]/10 flex items-center justify-center">
          {course.thumbnail_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={course.thumbnail_url}
              alt={course.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <PlayCircle className="w-7 h-7 text-[#6c63ff]/60" />
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3 className="text-white font-medium text-sm leading-snug truncate group-hover:text-[#a78bfa] transition-colors">
              {course.title}
            </h3>
            <Badge
              variant={course.level as "beginner" | "intermediate" | "advanced"}
              className="shrink-0"
            >
              {course.level}
            </Badge>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500 mb-3">
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {course.duration_hours}h
            </span>
            <span>
              {completedLessons}/{lessonCount} lessons
            </span>
          </div>

          {/* Progress bar */}
          <div className="space-y-1.5">
            <Progress value={progress} className="h-1.5" />
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500">{Math.round(progress)}% complete</span>
              {isCompleted ? (
                <span className="text-xs text-emerald-400 font-medium">✓ Completed</span>
              ) : (
                <Link
                  href={`/student/courses/${course.id}`}
                  className="text-xs text-[#6c63ff] hover:text-[#8b5cf6] font-medium flex items-center gap-1 transition-colors"
                >
                  Continue <ArrowRight className="w-3 h-3" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface CourseProgressListProps {
  courses: CourseWithEnrollment[];
}

export function CourseProgressList({ courses }: CourseProgressListProps) {
  if (!courses.length) {
    return (
      <div className="glass-card p-10 text-center">
        <PlayCircle className="w-12 h-12 text-slate-600 mx-auto mb-3" />
        <p className="text-slate-400 font-medium">No courses enrolled yet</p>
        <p className="text-slate-500 text-sm mt-1">Browse our catalog to start learning</p>
        <Link
          href="/student/courses"
          className="inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-lg text-sm font-medium text-[#6c63ff] border border-[#6c63ff]/30 hover:bg-[#6c63ff]/10 transition-colors"
        >
          Browse Courses <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {courses.map((course, i) => (
        <CourseProgressCard key={course.id} course={course} delay={i * 80} />
      ))}
    </div>
  );
}
