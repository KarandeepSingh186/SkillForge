"use client";

import { useState, useTransition, useRef, useEffect } from "react";
import { changeUserRole, type UserRole } from "@/lib/actions/admin";
import { ChevronDown, GraduationCap, Briefcase, ShieldCheck, Loader2, Check } from "lucide-react";
import { cn } from "@/lib/utils";

const ROLES: { value: UserRole; label: string; icon: React.ElementType; color: string }[] = [
  { value: "student",   label: "Student",   icon: GraduationCap, color: "text-slate-300"   },
  { value: "corporate", label: "Corporate", icon: Briefcase,     color: "text-[#00d4ff]"   },
  { value: "admin",     label: "Admin",     icon: ShieldCheck,   color: "text-yellow-400"  },
];

interface Props {
  userId: string;
  currentRole: UserRole;
  isSelf: boolean;
}

export function RoleChanger({ userId, currentRole, isSelf }: Props) {
  const [open, setOpen]         = useState(false);
  const [role, setRole]         = useState<UserRole>(currentRole);
  const [done, setDone]         = useState(false);
  const [error, setError]       = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  function handleSelect(newRole: UserRole) {
    setOpen(false);
    if (newRole === role) return;
    setError(null);
    setDone(false);

    startTransition(async () => {
      const result = await changeUserRole(userId, newRole);
      if (result.success) {
        setRole(newRole);
        setDone(true);
        setTimeout(() => setDone(false), 2500);
      } else {
        setError(result.error ?? "Failed to update role");
        setTimeout(() => setError(null), 4000);
      }
    });
  }

  const current = ROLES.find((r) => r.value === role) ?? ROLES[0];
  const CurrentIcon = current.icon;

  if (isSelf) {
    // Don't allow self-demotion — show role as read-only badge
    return (
      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 text-xs text-slate-400 cursor-not-allowed" title="You cannot change your own role">
        <CurrentIcon className={cn("w-3 h-3", current.color)} />
        <span className={cn("font-medium", current.color)}>{current.label}</span>
      </div>
    );
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        disabled={isPending}
        className={cn(
          "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all border",
          "bg-white/[0.03] border-white/[0.08] hover:border-[#6c63ff]/40 hover:bg-[#6c63ff]/5",
          isPending && "opacity-60 cursor-not-allowed"
        )}
      >
        {isPending ? (
          <Loader2 className="w-3 h-3 animate-spin text-slate-400" />
        ) : done ? (
          <Check className="w-3 h-3 text-emerald-400" />
        ) : (
          <CurrentIcon className={cn("w-3 h-3", current.color)} />
        )}
        <span className={cn(done ? "text-emerald-400" : current.color)}>
          {done ? "Updated!" : current.label}
        </span>
        {!isPending && !done && <ChevronDown className={cn("w-3 h-3 text-slate-500 transition-transform", open && "rotate-180")} />}
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute right-0 top-full mt-1.5 w-40 rounded-xl border border-white/10 bg-[#13131f] shadow-xl z-50 overflow-hidden animate-fade-in">
          {ROLES.map((r) => {
            const Icon = r.icon;
            const isActive = r.value === role;
            return (
              <button
                key={r.value}
                onClick={() => handleSelect(r.value)}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3 py-2.5 text-xs transition-colors text-left",
                  isActive
                    ? "bg-[#6c63ff]/10 text-white"
                    : "text-slate-400 hover:bg-white/[0.05] hover:text-white"
                )}
              >
                <Icon className={cn("w-3.5 h-3.5 shrink-0", r.color)} />
                <span className="font-medium">{r.label}</span>
                {isActive && <Check className="w-3 h-3 ml-auto text-[#6c63ff]" />}
              </button>
            );
          })}
        </div>
      )}

      {/* Inline error */}
      {error && (
        <p className="absolute top-full mt-1 right-0 text-[10px] text-red-400 whitespace-nowrap bg-[#13131f] border border-red-500/20 rounded-lg px-2 py-1 z-50">
          {error}
        </p>
      )}
    </div>
  );
}
