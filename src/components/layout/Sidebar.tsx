"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { getInitials } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import type { UserRole } from "@/lib/types";
import {
  LayoutDashboard,
  BookOpen,
  FileText,
  Award,
  Users,
  PlusCircle,
  ClipboardList,
  Settings,
  LogOut,
  ChevronLeft,
  Zap,
  Briefcase,
  GraduationCap,
  BarChart3,
  UserCheck,
  BriefcaseBusiness,
} from "lucide-react";

// badgeKey links a nav item to the dynamic badge count from props
interface NavLink {
  title: string;
  href: string;
  icon: React.ElementType;
  badgeKey?: "assignments" | "reviewQueue"; // resolved at render from props
  roles: UserRole[];
  group: string;
}

const NAV_LINKS: NavLink[] = [
  // Student
  { title: "Dashboard",     href: "/student",             icon: LayoutDashboard,  roles: ["student"],            group: "main" },
  { title: "Courses",    href: "/student/courses",      icon: BookOpen,         roles: ["student"],            group: "main" },
  { title: "Assignments",   href: "/student/assignments",  icon: FileText,         roles: ["student"],            group: "main", badgeKey: "assignments" },
  { title: "Certificates",  href: "/student/certificates", icon: Award,            roles: ["student"],            group: "main" },
  { title: "Job Board",     href: "/student/jobs",         icon: BriefcaseBusiness, roles: ["student"],           group: "main" },

  // Admin
  { title: "Dashboard",     href: "/admin",                icon: LayoutDashboard,  roles: ["admin"],              group: "main" },
  { title: "Courses",       href: "/admin/courses",        icon: BookOpen,         roles: ["admin"],              group: "content" },
  { title: "New Course",    href: "/admin/courses/new",    icon: PlusCircle,       roles: ["admin"],              group: "content" },
  { title: "Jobs",          href: "/admin/jobs",           icon: BriefcaseBusiness, roles: ["admin"],             group: "content" },
  { title: "Review Queue",  href: "/admin/submissions",    icon: ClipboardList,    roles: ["admin"],              group: "content", badgeKey: "reviewQueue" },
  { title: "Users",         href: "/admin/users",          icon: Users,            roles: ["admin"],              group: "content" },

  // Corporate
  { title: "Dashboard",     href: "/corporate",            icon: BarChart3,        roles: ["corporate"],          group: "main" },
  { title: "Talent Pool",   href: "/corporate/talent",     icon: UserCheck,        roles: ["corporate"],          group: "main" },
  { title: "Saved Profiles",href: "/corporate/saved",      icon: Briefcase,        roles: ["corporate"],          group: "main" },

  // Shared
  { title: "Settings",      href: "/settings",             icon: Settings,        roles: ["student","admin","corporate"], group: "bottom" },
];

interface SidebarProps {
  role: UserRole;
  userName: string;
  userEmail?: string;
  avatarUrl?: string;
  badgeCounts?: { assignments?: number; reviewQueue?: number };
}

export function Sidebar({ role, userName, userEmail, avatarUrl, badgeCounts = {} }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const filteredLinks = NAV_LINKS.filter((l) => l.roles.includes(role));
  const mainLinks   = filteredLinks.filter((l) => l.group === "main" || l.group === "content");
  const bottomLinks = filteredLinks.filter((l) => l.group === "bottom");

  const roleLabel: Record<UserRole, { label: string; color: string; icon: React.ElementType }> = {
    student:   { label: "Student",   color: "text-[#6c63ff] bg-[#6c63ff]/10 border-[#6c63ff]/20", icon: GraduationCap },
    admin:     { label: "Admin",     color: "text-[#00d4ff] bg-[#00d4ff]/10 border-[#00d4ff]/20", icon: Zap },
    corporate: { label: "Corporate", color: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20", icon: Briefcase },
  };

  const { label, color, icon: RoleIcon } = roleLabel[role];

  return (
    <aside
      className={cn(
        "relative flex flex-col h-screen transition-all duration-300 ease-in-out",
        "border-r border-[#1e1e2e]",
        "bg-[#0d0d15]",
        collapsed ? "w-[72px]" : "w-[260px]"
      )}
      style={{
        background: "linear-gradient(180deg, #0d0d15 0%, #0a0a12 100%)",
        boxShadow: "1px 0 0 rgba(255,255,255,0.04)",
      }}
    >
      {/* ── Logo ── */}
      <div className={cn(
        "flex items-center h-16 px-4 border-b border-[#1e1e2e] shrink-0",
        collapsed ? "justify-center" : "justify-between"
      )}>
        {!collapsed && (
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{ background: "linear-gradient(135deg, #6c63ff 0%, #00d4ff 100%)" }}>
              <Zap className="w-4 h-4 text-white" />
            </div>
            <span className="text-white font-bold text-lg tracking-tight">
              Skill<span className="text-[#6c63ff]">Forge</span>
            </span>
          </Link>
        )}
        {collapsed && (
          <div className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #6c63ff 0%, #00d4ff 100%)" }}>
            <Zap className="w-4 h-4 text-white" />
          </div>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className={cn(
            "p-1.5 rounded-md text-slate-500 hover:text-white hover:bg-white/5 transition-all",
            collapsed && "absolute -right-3 top-5 bg-[#0d0d15] border border-[#1e1e2e] rounded-full w-6 h-6 flex items-center justify-center z-10"
          )}
        >
          <ChevronLeft className={cn("w-3.5 h-3.5 transition-transform duration-300", collapsed && "rotate-180")} />
        </button>
      </div>

      {/* ── User card ── */}
      <div className={cn(
        "shrink-0 mx-3 mt-4 rounded-xl p-3 transition-all",
        "border border-[#1e1e2e] bg-white/[0.03]",
        collapsed && "flex justify-center p-2"
      )}>
        {collapsed ? (
          <div className="w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold shrink-0"
            style={{ background: "linear-gradient(135deg, #6c63ff, #8b5cf6)" }}>
            {getInitials(userName)}
          </div>
        ) : (
          <div className="flex items-center gap-3">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt={userName} className="w-9 h-9 rounded-lg object-cover shrink-0" />
            ) : (
              <div className="w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold shrink-0"
                style={{ background: "linear-gradient(135deg, #6c63ff, #8b5cf6)" }}>
                {getInitials(userName)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-white text-sm font-medium truncate">{userName}</p>
              <div className={cn(
                "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold border mt-0.5",
                color
              )}>
                <RoleIcon className="w-2.5 h-2.5" />
                {label}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── Navigation ── */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 scrollbar-thin">
        {mainLinks.map((link) => {
          const Icon = link.icon;
          const isActive = pathname === link.href || (link.href !== "/student" && link.href !== "/admin" && link.href !== "/corporate" && pathname.startsWith(link.href));
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "nav-item",
                isActive && "active",
                collapsed && "justify-center px-0"
              )}
              title={collapsed ? link.title : undefined}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && (
                <>
                  <span className="flex-1">{link.title}</span>
                  {link.badgeKey && badgeCounts[link.badgeKey] ? (
                    <span className="ml-auto text-xs font-bold px-1.5 py-0.5 rounded-full bg-[#6c63ff]/20 text-[#a78bfa] border border-[#6c63ff]/20">
                      {badgeCounts[link.badgeKey]}
                    </span>
                  ) : null}
                </>
              )}
            </Link>
          );
        })}
      </nav>

      {/* ── Bottom actions ── */}
      <div className="shrink-0 px-3 pb-4 space-y-1 border-t border-[#1e1e2e] pt-3">
        {bottomLinks.map((link) => {
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn("nav-item", collapsed && "justify-center px-0")}
              title={collapsed ? link.title : undefined}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && <span>{link.title}</span>}
            </Link>
          );
        })}
        <button
          onClick={handleSignOut}
          className={cn(
            "nav-item w-full text-red-400/70 hover:text-red-400 hover:bg-red-500/8",
            collapsed && "justify-center px-0"
          )}
          title={collapsed ? "Sign Out" : undefined}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </aside>
  );
}
