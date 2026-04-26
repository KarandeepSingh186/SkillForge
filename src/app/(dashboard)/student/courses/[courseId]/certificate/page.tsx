import { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCertificateData, issueCertificate } from "@/lib/actions/certificate";
import { CertificateView } from "@/components/student/CertificateView";
import { TopBar } from "@/components/layout/TopBar";
import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";

export const metadata: Metadata = { title: "Certificate | SkillForge" };

export default async function CertificatePage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Auto-issue cert if not already issued (idempotent)
  await issueCertificate(courseId);

  // Fetch display data
  const certData = await getCertificateData(courseId);
  if (!certData) redirect(`/student/courses/${courseId}`);

  return (
    <div className="flex flex-col h-full">
      <TopBar
        title="Certificate of Completion"
        subtitle={certData.courseName}
        actions={
          <Link href={`/student/courses/${courseId}`}>
            <Button variant="outline" size="sm">
              <ChevronLeft className="w-3.5 h-3.5" /> Back to Course
            </Button>
          </Link>
        }
      />
      <div className="flex-1 overflow-y-auto p-6">
        <CertificateView certData={certData} />
      </div>
    </div>
  );
}
