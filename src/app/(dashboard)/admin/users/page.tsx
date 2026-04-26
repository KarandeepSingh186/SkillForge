import { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAllUsers } from "@/lib/queries/admin";
import { TopBar } from "@/components/layout/TopBar";
import { RoleChanger } from "@/components/admin/RoleChanger";
import { Users, UserCheck, Building2, ShieldCheck, MapPin, CalendarDays } from "lucide-react";
import type { UserRole } from "@/lib/types";

export const metadata: Metadata = { title: "Users | Admin" };

export default async function AdminUsersPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const users = await getAllUsers(supabase);

  const studentCount   = users.filter((u: any) => u.role === "student").length;
  const corporateCount = users.filter((u: any) => u.role === "corporate").length;
  const adminCount     = users.filter((u: any) => u.role === "admin").length;

  return (
    <div className="flex flex-col">
      <TopBar
        title="User Management"
        subtitle="View all users and manage their roles"
      />
      <div className="flex-1 p-6 space-y-6">

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Total Users",  value: users.length,   icon: Users,       color: "text-[#6c63ff]",   bg: "bg-[#6c63ff]/10"   },
            { label: "Students",     value: studentCount,   icon: UserCheck,   color: "text-emerald-400", bg: "bg-emerald-500/10" },
            { label: "Corporate",    value: corporateCount, icon: Building2,   color: "text-[#00d4ff]",   bg: "bg-[#00d4ff]/10"   },
            { label: "Admins",       value: adminCount,     icon: ShieldCheck, color: "text-yellow-400",  bg: "bg-yellow-500/10"  },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="glass-card p-4 flex items-center gap-3">
                <div className={`p-2.5 rounded-xl ${stat.bg}`}>
                  <Icon className={`w-4 h-4 ${stat.color}`} />
                </div>
                <div>
                  <p className="text-2xl font-bold text-white">{stat.value}</p>
                  <p className="text-slate-400 text-xs">{stat.label}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Users table */}
        {users.length === 0 ? (
          <div className="glass-card py-20 text-center">
            <Users className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400">No users found</p>
          </div>
        ) : (
          <div className="glass-card overflow-hidden">
            {/* Header */}
            <div className="grid grid-cols-[auto_1fr_auto_auto_auto] gap-4 px-5 py-3 border-b border-white/5 text-xs text-slate-500 font-medium uppercase tracking-wide">
              <span className="w-9" />
              <span>User</span>
              <span className="text-center hidden md:block">Location</span>
              <span className="text-center">Joined</span>
              <span className="text-center">Role</span>
            </div>

            <div className="divide-y divide-white/[0.04]">
              {users.map((u: any) => {
                const joinedDate = new Date(u.created_at).toLocaleDateString("en-US", {
                  month: "short", day: "numeric", year: "numeric",
                });
                const initials = (u.full_name ?? u.email ?? "?")
                  .split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase();
                const isSelf = u.id === user.id;

                return (
                  <div
                    key={u.id}
                    className="grid grid-cols-[auto_1fr_auto_auto_auto] gap-4 items-center px-5 py-3.5 hover:bg-white/[0.02] transition-colors"
                  >
                    {/* Avatar */}
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#6c63ff]/30 to-[#8b5cf6]/30 flex items-center justify-center overflow-hidden shrink-0">
                      {u.avatar_url
                        ? <img src={u.avatar_url} alt={u.full_name} className="w-full h-full object-cover" />
                        : <span className="text-white text-xs font-bold">{initials}</span>
                      }
                    </div>

                    {/* Name + email + skills */}
                    <div className="min-w-0">
                      <p className="text-white text-sm font-medium truncate">
                        {u.full_name ?? "—"}
                        {isSelf && (
                          <span className="ml-2 text-[10px] text-[#6c63ff] font-normal">(you)</span>
                        )}
                      </p>
                      <p className="text-slate-500 text-xs truncate">{u.email}</p>
                      {u.skills?.length > 0 && (
                        <div className="flex gap-1 mt-1 flex-wrap">
                          {u.skills.slice(0, 3).map((s: string) => (
                            <span key={s} className="px-1.5 py-0.5 rounded bg-white/5 text-[10px] text-slate-400">{s}</span>
                          ))}
                          {u.skills.length > 3 && (
                            <span className="text-[10px] text-slate-500">+{u.skills.length - 3}</span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Location */}
                    <div className="text-center hidden md:block">
                      {u.location ? (
                        <span className="text-slate-400 text-xs flex items-center gap-1 justify-center">
                          <MapPin className="w-3 h-3" />{u.location}
                        </span>
                      ) : (
                        <span className="text-slate-600 text-xs">—</span>
                      )}
                    </div>

                    {/* Joined */}
                    <div className="text-center">
                      <span className="text-slate-400 text-xs flex items-center gap-1 justify-center">
                        <CalendarDays className="w-3 h-3" />{joinedDate}
                      </span>
                    </div>

                    {/* Role changer */}
                    <div className="flex justify-end">
                      <RoleChanger
                        userId={u.id}
                        currentRole={u.role as UserRole}
                        isSelf={isSelf}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
