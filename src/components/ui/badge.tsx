import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default:
          "border-[#6c63ff]/30 bg-[#6c63ff]/12 text-purple-300",
        secondary:
          "border-white/10 bg-white/5 text-slate-300",
        destructive:
          "border-red-500/30 bg-red-500/10 text-red-400",
        success:
          "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
        warning:
          "border-yellow-500/30 bg-yellow-500/10 text-yellow-400",
        accent:
          "border-[#00d4ff]/30 bg-[#00d4ff]/10 text-[#00d4ff]",
        beginner:
          "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
        intermediate:
          "border-blue-500/30 bg-blue-500/10 text-blue-400",
        advanced:
          "border-purple-500/30 bg-purple-500/10 text-purple-400",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
