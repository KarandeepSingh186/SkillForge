import { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getStudentCertifications } from "@/lib/queries/student";
import { TopBar } from "@/components/layout/TopBar";
import { Badge } from "@/components/ui/badge";
import { Award, Download, ExternalLink, CalendarDays, BookOpen, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export const metadata: Metadata = { title: "Certificates | Student" };

export default async function CertificatesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const certifications = await getStudentCertifications(supabase, user.id);

  return (
    <div className="flex flex-col">
      <TopBar
        title="My Certificates"
        subtitle="Your earned credentials and completed course achievements"
      />
      <div className="flex-1 p-6">
        {certifications.length === 0 ? (
          <div className="glass-card py-20 text-center animate-fade-in">
            <div className="w-16 h-16 rounded-full bg-[#6c63ff]/10 flex items-center justify-center mx-auto mb-4">
              <Award className="w-8 h-8 text-[#6c63ff]/40" />
            </div>
            <p className="text-slate-300 font-medium">No certificates yet</p>
            <p className="text-slate-500 text-sm mt-1">Complete a course to earn your first certificate</p>
          </div>
        ) : (
          <>
            {/* Stats banner */}
            <div className="glass-card p-5 mb-6 flex items-center gap-6">
              <div className="p-3 rounded-xl bg-[#6c63ff]/10">
                <Award className="w-6 h-6 text-[#6c63ff]" />
              </div>
              <div>
                <p className="text-2xl font-bold text-white">{certifications.length}</p>
                <p className="text-slate-400 text-sm">Certificate{certifications.length !== 1 ? "s" : ""} earned</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {certifications.map((cert: any) => {
                const course = cert.courses;
                const issuedDate = new Date(cert.issued_at).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                });

                return (
                  <div
                    key={cert.id}
                    className="glass-card overflow-hidden group hover:translate-y-[-2px] transition-all duration-200"
                  >
                    {/* Certificate header */}
                    <div className="relative bg-gradient-to-br from-[#6c63ff]/20 via-[#8b5cf6]/10 to-transparent p-6 border-b border-white/5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="p-2.5 rounded-xl bg-[#6c63ff]/15 border border-[#6c63ff]/20">
                          <Award className="w-5 h-5 text-[#6c63ff]" />
                        </div>
                        {course?.level && (
                          <Badge variant={course.level as any} className="text-[10px]">
                            {course.level}
                          </Badge>
                        )}
                      </div>
                      <h3 className="text-white font-semibold text-sm mt-4 leading-snug">
                        {course?.title ?? "Course Certificate"}
                      </h3>
                      {/* Decorative lines */}
                      <div className="absolute bottom-3 right-4 flex gap-1 opacity-20">
                        {[...Array(3)].map((_, i) => (
                          <div key={i} className="h-4 w-0.5 bg-[#6c63ff] rounded-full" style={{ height: `${12 + i * 4}px` }} />
                        ))}
                      </div>
                    </div>

                    {/* Certificate body */}
                    <div className="p-4 space-y-3">
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <CalendarDays className="w-3.5 h-3.5 text-slate-500" />
                        <span>Issued {issuedDate}</span>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                        <span>Certificate ID: <span className="font-mono text-slate-300">{cert.id.slice(0, 8).toUpperCase()}</span></span>
                      </div>

                      {/* Actions */}
                      <div className="flex gap-2 pt-1">
                        <Button
                          size="sm"
                          className="flex-1 h-8 text-xs gap-1.5"
                          style={{ background: "linear-gradient(135deg, #6c63ff 0%, #8b5cf6 100%)" }}
                          asChild
                        >
                          <Link href={`/student/courses/${course?.id}/certificate`}>
                            <ExternalLink className="w-3 h-3" /> View Certificate
                          </Link>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-3 text-slate-400 hover:text-white"
                          title="Open certificate and use Print → Save as PDF"
                          asChild
                        >
                          <Link href={`/student/courses/${course?.id}/certificate`}>
                            <Printer className="w-3 h-3" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
