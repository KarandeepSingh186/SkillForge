import * as React from "react";
import { cn } from "@/lib/utils";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[80px] w-full rounded-lg border border-[#2a2a3d] bg-white/[0.04] px-3 py-2 text-sm text-white",
          "placeholder:text-slate-500 transition-all duration-200 outline-none resize-none",
          "focus:border-[#6c63ff]/50 focus:ring-2 focus:ring-[#6c63ff]/10 focus:bg-white/[0.06]",
          "disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Textarea.displayName = "Textarea";

export { Textarea };
