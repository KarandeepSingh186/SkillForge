"use client";

import React from "react";
import { Bell, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface TopBarProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function TopBar({ title, subtitle, actions }: TopBarProps) {
  return (
    <header className="h-16 border-b border-[#1e1e2e] bg-[#0a0a0f]/80 backdrop-blur-xl flex items-center px-6 gap-4 shrink-0 sticky top-0 z-20">
      {/* Title */}
      <div className="flex-1 min-w-0">
        <h1 className="text-white font-semibold text-lg leading-none">{title}</h1>
        {subtitle && (
          <p className="text-slate-400 text-xs mt-0.5 truncate">{subtitle}</p>
        )}
      </div>

      {/* Search
      <div className="relative hidden md:flex items-center w-64">
        <Search className="absolute left-3 w-4 h-4 text-slate-500 pointer-events-none" />
        <Input
          placeholder="Search courses, students..."
          className="pl-9 h-9 text-xs bg-white/[0.03] border-[#2a2a3d] focus:border-[#6c63ff]/40"
        />
      </div> */}

      {/* Right actions */}
      <div className="flex items-center gap-2">
        {actions}

        {/* Notifications */}
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#6c63ff]">
            <span className="absolute inset-0 rounded-full bg-[#6c63ff] animate-ping opacity-75" />
          </span>
        </Button>

        {/* Dark mode toggle — hidden for now
        <Button variant="ghost" size="icon" className="text-[#6c63ff]">
          <Moon className="w-4 h-4" />
        </Button>
        */}
      </div>
    </header>
  );
}
