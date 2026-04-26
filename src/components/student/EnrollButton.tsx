"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle } from "lucide-react";

interface Props {
  courseId: string;
  userId: string;
}

export function EnrollButton({ courseId, userId }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [enrolled, setEnrolled] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleEnroll() {
    setError(null);
    startTransition(async () => {
      const supabase = createClient();

      // Insert enrollment row (unique constraint on student_id + course_id prevents duplicates)
      const { error: enrollErr } = await supabase.from("enrollments").insert({
        student_id:  userId,
        course_id:   courseId,
        progress:    0,
        enrolled_at: new Date().toISOString(),
      });

      if (enrollErr) {
        // 23505 = unique_violation → already enrolled
        if (enrollErr.code === "23505") {
          setEnrolled(true);
        } else {
          setError(enrollErr.message);
        }
        return;
      }

      setEnrolled(true);
      // Refresh the page so the course moves from "Available" → "Enrolled"
      router.refresh();
    });
  }

  if (enrolled) {
    return (
      <Button size="sm" className="flex-1 h-8 text-xs" variant="outline" disabled>
        <CheckCircle className="w-3 h-3 text-emerald-400" /> Enrolled!
      </Button>
    );
  }

  return (
    <div className="flex-1">
      <Button
        size="sm"
        className="w-full h-8 text-xs"
        onClick={handleEnroll}
        disabled={isPending}
      >
        {isPending ? (
          <><Loader2 className="w-3 h-3 animate-spin" /> Enrolling...</>
        ) : (
          "Enroll Now"
        )}
      </Button>
      {error && <p className="text-red-400 text-[10px] mt-1 truncate">{error}</p>}
    </div>
  );
}
