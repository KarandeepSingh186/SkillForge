"use client";

import React, { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { cn, formatFileSize } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Upload,
  File,
  FileText,
  Loader2,
  CheckCircle,
  X,
  AlertCircle,
} from "lucide-react";

export type UploadStatus = "idle" | "uploading" | "success" | "error";

interface DroppedFile {
  file: File;
  status: UploadStatus;
  progress: number;
  error?: string;
}

interface DropzoneProps {
  accept?: Record<string, string[]>;
  maxSize?: number;           // bytes
  multiple?: boolean;
  onUpload: (files: File[]) => Promise<void>;
  label?: string;
  description?: string;
  className?: string;
}

const FILE_ICONS: Record<string, React.ElementType> = {
  "application/pdf": FileText,
  "application/zip": File,
  "application/x-zip-compressed": File,
};

const DEFAULT_ACCEPT = {
  "application/pdf": [".pdf"],
  "application/zip": [".zip"],
  "application/x-zip-compressed": [".zip"],
};

export function Dropzone({
  accept = DEFAULT_ACCEPT,
  maxSize = 50 * 1024 * 1024, // 50MB
  multiple = false,
  onUpload,
  label = "Drop your file here",
  description = "PDF or ZIP — max 50MB",
  className,
}: DropzoneProps) {
  const [droppedFiles, setDroppedFiles] = useState<DroppedFile[]>([]);

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      const newFiles: DroppedFile[] = acceptedFiles.map((f) => ({
        file: f,
        status: "uploading",
        progress: 0,
      }));

      setDroppedFiles((prev) => [...prev, ...newFiles]);

      // Simulate upload progress then call onUpload
      for (const df of newFiles) {
        // Animate progress
        let prog = 0;
        const interval = setInterval(() => {
          prog += Math.random() * 15;
          if (prog >= 95) { clearInterval(interval); prog = 95; }
          setDroppedFiles((prev) =>
            prev.map((f) =>
              f.file === df.file ? { ...f, progress: Math.round(prog) } : f
            )
          );
        }, 120);

        try {
          await onUpload([df.file]);
          clearInterval(interval);
          setDroppedFiles((prev) =>
            prev.map((f) =>
              f.file === df.file ? { ...f, status: "success", progress: 100 } : f
            )
          );
        } catch (err) {
          clearInterval(interval);
          setDroppedFiles((prev) =>
            prev.map((f) =>
              f.file === df.file
                ? { ...f, status: "error", error: (err as Error).message ?? "Upload failed" }
                : f
            )
          );
        }
      }
    },
    [onUpload]
  );

  const { getRootProps, getInputProps, isDragActive, isDragReject, fileRejections } =
    useDropzone({ onDrop, accept, maxSize, multiple });

  function removeFile(file: File) {
    setDroppedFiles((prev) => prev.filter((f) => f.file !== file));
  }

  const hasFiles = droppedFiles.length > 0;

  return (
    <div className={cn("space-y-3", className)}>
      {/* Drop area */}
      <div
        {...getRootProps()}
        className={cn(
          "relative rounded-2xl border-2 border-dashed cursor-pointer",
          "flex flex-col items-center justify-center gap-3 p-8",
          "transition-all duration-200 text-center",
          isDragActive && !isDragReject
            ? "border-[#6c63ff] bg-[#6c63ff]/8 scale-[1.01]"
            : isDragReject
            ? "border-red-500 bg-red-500/8"
            : "border-[#2a2a3d] hover:border-[#6c63ff]/50 hover:bg-white/[0.02] bg-white/[0.01]"
        )}
      >
        <input {...getInputProps()} />

        <div className={cn(
          "p-4 rounded-2xl transition-all duration-200",
          isDragActive && !isDragReject
            ? "bg-[#6c63ff]/20"
            : isDragReject
            ? "bg-red-500/20"
            : "bg-white/5"
        )}>
          <Upload className={cn(
            "w-8 h-8 transition-colors",
            isDragActive && !isDragReject ? "text-[#6c63ff]" : isDragReject ? "text-red-400" : "text-slate-500"
          )} />
        </div>

        <div>
          <p className={cn(
            "font-semibold text-sm transition-colors",
            isDragActive && !isDragReject ? "text-[#6c63ff]" : isDragReject ? "text-red-400" : "text-slate-200"
          )}>
            {isDragActive
              ? isDragReject ? "File type not allowed" : "Release to upload"
              : label
            }
          </p>
          <p className="text-slate-500 text-xs mt-1">{description}</p>
        </div>

        {!isDragActive && (
          <Button type="button" variant="outline" size="sm" className="text-xs">
            Browse files
          </Button>
        )}
      </div>

      {/* File rejection errors */}
      {fileRejections.length > 0 && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <div className="text-red-400 text-xs">
            {fileRejections[0].errors.map((e) => e.message).join(", ")}
          </div>
        </div>
      )}

      {/* Uploaded files list */}
      {hasFiles && (
        <div className="space-y-2">
          {droppedFiles.map((df, i) => {
            const IconComp = FILE_ICONS[df.file.type] ?? File;
            const isSuccess = df.status === "success";
            const isError   = df.status === "error";
            const isUploading = df.status === "uploading";

            return (
              <div
                key={i}
                className={cn(
                  "flex items-center gap-3 p-3.5 rounded-xl border transition-all",
                  isSuccess ? "border-emerald-500/20 bg-emerald-500/5" :
                  isError   ? "border-red-500/20 bg-red-500/5" :
                              "border-[#2a2a3d] bg-white/[0.02]"
                )}
              >
                {/* Icon */}
                <div className={cn(
                  "p-2 rounded-lg shrink-0",
                  isSuccess ? "bg-emerald-500/10 text-emerald-400" :
                  isError   ? "bg-red-500/10 text-red-400" :
                              "bg-[#6c63ff]/10 text-[#6c63ff]"
                )}>
                  {isSuccess ? <CheckCircle className="w-4 h-4" /> :
                   isError   ? <AlertCircle className="w-4 h-4" /> :
                               <IconComp className="w-4 h-4" />
                  }
                </div>

                {/* File info */}
                <div className="flex-1 min-w-0">
                  <p className="text-slate-200 text-sm font-medium truncate">{df.file.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-slate-500 text-xs">{formatFileSize(df.file.size)}</span>
                    {isError && <span className="text-red-400 text-xs">• {df.error}</span>}
                    {isSuccess && <span className="text-emerald-400 text-xs">• Uploaded</span>}
                    {isUploading && (
                      <span className="text-[#6c63ff] text-xs">• {df.progress}%</span>
                    )}
                  </div>
                  {isUploading && (
                    <div className="h-1 bg-white/5 rounded-full mt-1.5 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#6c63ff] to-[#00d4ff] transition-all duration-200"
                        style={{ width: `${df.progress}%` }}
                      />
                    </div>
                  )}
                </div>

                {/* Loading / remove */}
                {isUploading ? (
                  <Loader2 className="w-4 h-4 text-[#6c63ff] animate-spin shrink-0" />
                ) : (
                  <button
                    onClick={() => removeFile(df.file)}
                    className="p-1 rounded-md text-slate-600 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
