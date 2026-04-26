import React from "react";
import { cn, timeAgo, getInitials } from "@/lib/utils";
import { BookOpen, FileText, Award, Star, ArrowRight } from "lucide-react";
import type { ActivityItem } from "@/lib/types";

const ACTIVITY_ICONS: Record<ActivityItem["type"], React.ElementType> = {
  enrollment:    BookOpen,
  submission:    FileText,
  certification: Award,
  review:        Star,
};

const ACTIVITY_COLORS: Record<ActivityItem["type"], string> = {
  enrollment:    "bg-[#6c63ff]/10 text-[#6c63ff]",
  submission:    "bg-blue-500/10 text-blue-400",
  certification: "bg-yellow-500/10 text-yellow-400",
  review:        "bg-emerald-500/10 text-emerald-400",
};

interface ActivityFeedProps {
  activities: ActivityItem[];
}

export function ActivityFeed({ activities }: ActivityFeedProps) {
  if (!activities.length) {
    return (
      <div className="py-8 text-center">
        <p className="text-slate-500 text-sm">No recent activity</p>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {activities.map((activity, i) => {
        const Icon = ACTIVITY_ICONS[activity.type];
        const colorClass = ACTIVITY_COLORS[activity.type];

        return (
          <div
            key={activity.id}
            className="flex items-start gap-3 p-3 rounded-xl hover:bg-white/[0.03] transition-colors cursor-pointer group animate-fade-in"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <div className={cn("p-2 rounded-lg shrink-0 mt-0.5", colorClass)}>
              <Icon className="w-3.5 h-3.5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-slate-300 text-sm leading-snug">{activity.message}</p>
              <p className="text-slate-500 text-xs mt-0.5">{timeAgo(activity.time)}</p>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-slate-400 transition-colors shrink-0 mt-1 opacity-0 group-hover:opacity-100" />
          </div>
        );
      })}
    </div>
  );
}
