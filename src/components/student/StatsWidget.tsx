import React from "react";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import type { StatCard } from "@/lib/types";

const ICON_MAP: Record<string, React.ElementType> = {};

const COLOR_MAP = {
  primary: {
    bg: "bg-[#6c63ff]/10",
    icon: "text-[#6c63ff]",
    border: "border-t-[#6c63ff]",
    glow: "shadow-[0_0_20px_rgba(108,99,255,0.15)]",
  },
  accent: {
    bg: "bg-[#00d4ff]/10",
    icon: "text-[#00d4ff]",
    border: "border-t-[#00d4ff]",
    glow: "shadow-[0_0_20px_rgba(0,212,255,0.12)]",
  },
  success: {
    bg: "bg-emerald-500/10",
    icon: "text-emerald-400",
    border: "border-t-emerald-500",
    glow: "shadow-[0_0_20px_rgba(16,185,129,0.12)]",
  },
  warning: {
    bg: "bg-yellow-500/10",
    icon: "text-yellow-400",
    border: "border-t-yellow-500",
    glow: "shadow-[0_0_20px_rgba(245,158,11,0.12)]",
  },
  danger: {
    bg: "bg-red-500/10",
    icon: "text-red-400",
    border: "border-t-red-500",
    glow: "shadow-[0_0_20px_rgba(239,68,68,0.12)]",
  },
};

interface StatCardItemProps {
  stat: StatCard & { iconNode?: React.ReactNode };
  delay?: number;
}

export function StatCardItem({ stat, delay = 0 }: StatCardItemProps) {
  const colorKey = stat.color ?? "primary";
  const colors = COLOR_MAP[colorKey] ?? COLOR_MAP.primary;

  const DeltaIcon =
    stat.deltaType === "positive"
      ? TrendingUp
      : stat.deltaType === "negative"
      ? TrendingDown
      : Minus;

  const deltaColor =
    stat.deltaType === "positive"
      ? "text-emerald-400"
      : stat.deltaType === "negative"
      ? "text-red-400"
      : "text-slate-400";

  return (
    <div
      className={cn(
        "glass-card p-5 border-t-2 animate-fade-in",
        colors.border,
        colors.glow
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <p className="text-slate-400 text-xs font-medium uppercase tracking-wider mb-2">
            {stat.label}
          </p>
          <p className="text-white text-2xl font-bold leading-none mb-2">
            {stat.value}
          </p>
          {stat.delta && (
            <div className={cn("flex items-center gap-1 text-xs font-medium", deltaColor)}>
              <DeltaIcon className="w-3 h-3" />
              <span>{stat.delta}</span>
              <span className="text-slate-500">vs last month</span>
            </div>
          )}
        </div>
        <div className={cn("p-2.5 rounded-xl ml-3", colors.bg)}>
          <div className={cn("w-5 h-5", colors.icon)}>
            {stat.iconNode}
          </div>
        </div>
      </div>
    </div>
  );
}
