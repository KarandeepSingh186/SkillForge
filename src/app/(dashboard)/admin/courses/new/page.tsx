import { Metadata } from "next";
import { TopBar } from "@/components/layout/TopBar";
import { CourseCreatorForm } from "@/components/admin/CourseCreatorForm";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "New Course | Admin" };

export default function NewCoursePage() {
  return (
    <div className="flex flex-col">
      <TopBar
        title="Create New Course"
        subtitle="Fill in the details below to publish your course"
        actions={
          <Link href="/admin/courses">
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Courses
            </Button>
          </Link>
        }
      />
      <div className="flex-1 p-6">
        <CourseCreatorForm />
      </div>
    </div>
  );
}
