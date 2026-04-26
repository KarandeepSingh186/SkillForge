import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-lg border border-[#2a2a3d] bg-white/[0.04] px-3 py-2 text-sm text-white",
          "placeholder:text-slate-500 transition-all duration-200 outline-none",
          "focus:border-[#6c63ff]/50 focus:ring-2 focus:ring-[#6c63ff]/10 focus:bg-white/[0.06]",
          "disabled:cursor-not-allowed disabled:opacity-50",
          "file:border-0 file:bg-transparent file:text-sm file:font-medium",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
