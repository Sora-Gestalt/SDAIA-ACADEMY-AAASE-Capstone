"use client";

import { useCallback, useRef, useState } from "react";
import {
  UploadCloud,
  FileText,
  X,
  AlertCircle,
  Loader2,
  Search,
} from "lucide-react";
import clsx from "clsx";

interface FileUploadProps {
  onTextSubmit: (text: string) => void;
  onFileSubmit: (file: File) => void;
  isLoading: boolean;
}

const ACCEPTED_TYPES = [".txt", ".md", ".pdf", ".csv", ".json", "text/plain"];
const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB

export default function FileUpload({
  onTextSubmit,
  onFileSubmit,
  isLoading,
}: FileUploadProps) {
  const [dragActive, setDragActive] = useState(false);
  const [textContent, setTextContent] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const validateFile = (file: File): string | null => {
    if (file.size > MAX_FILE_SIZE) {
      return `File too large. Maximum size is ${(MAX_FILE_SIZE / 1024 / 1024).toFixed(0)} MB.`;
    }
    return null;
  };

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDragActive(false);
      setError(null);

      const file = e.dataTransfer.files?.[0];
      if (file) {
        const err = validateFile(file);
        if (err) {
          setError(err);
          return;
        }
        setSelectedFile(file);
      }
    },
    [],
  );

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (file) {
      const err = validateFile(file);
      if (err) {
        setError(err);
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleSubmit = () => {
    setError(null);
    if (selectedFile) {
      onFileSubmit(selectedFile);
    } else if (textContent.trim().length > 50) {
      onTextSubmit(textContent);
    } else {
      setError("Please upload a file or paste at least 50 characters of policy text.");
    }
  };

  const clearFile = () => {
    setSelectedFile(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="space-y-4">
      {/* Drag & Drop Zone */}
      <div
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={() => !isLoading && inputRef.current?.click()}
        className={clsx(
          "relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 transition-all duration-300",
          dragActive
            ? "border-brand-400 bg-brand-500/10 scale-[1.01]"
            : "border-brand-900/30 bg-white/[0.02] hover:border-brand-700/40 hover:bg-brand-900/10",
          isLoading && "pointer-events-none opacity-50",
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_TYPES.join(",")}
          onChange={handleFileSelect}
          className="hidden"
          disabled={isLoading}
        />

        <div
          className={clsx(
            "mb-4 flex h-16 w-16 items-center justify-center rounded-2xl transition-all duration-300",
            dragActive
              ? "bg-brand-500/20 scale-110"
              : "bg-brand-900/20",
          )}
        >
          <UploadCloud
            className={clsx(
              "h-8 w-8 transition-colors",
              dragActive ? "text-brand-300" : "text-brand-600/60",
            )}
            strokeWidth={1.5}
          />
        </div>

        {selectedFile ? (
          <div className="flex items-center gap-3 rounded-xl border border-brand-800/30 bg-brand-900/20 px-4 py-2.5">
            <FileText className="h-5 w-5 text-brand-300" />
            <div className="text-left">
              <p className="text-sm font-medium text-white">
                {selectedFile.name}
              </p>
              <p className="text-xs text-white/40">
                {(selectedFile.size / 1024).toFixed(1)} KB
              </p>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                clearFile();
              }}
              className="ml-2 rounded-lg p-1 text-white/40 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <>
            <p className="text-sm font-medium text-white/80">
              Drop your policy document here
            </p>
            <p className="mt-1 text-xs text-white/40">
              or click to browse — supports .txt, .md, .pdf (max 2 MB)
            </p>
          </>
        )}
      </div>

      {/* Divider */}
      <div className="flex items-center gap-4">
        <div className="h-px flex-1 bg-brand-900/20" />
        <span className="text-xs text-white/30">or paste text manually</span>
        <div className="h-px flex-1 bg-brand-900/20" />
      </div>

      {/* Textarea */}
      <textarea
        value={textContent}
        onChange={(e) => setTextContent(e.target.value)}
        disabled={isLoading || !!selectedFile}
        placeholder="Paste your privacy policy, data processing agreement, or any PDPL-relevant document text here..."
        className="h-32 w-full resize-none rounded-xl border border-brand-900/20 bg-white/[0.02] px-4 py-3 text-sm text-white/80 placeholder-white/25 outline-none transition-colors focus:border-brand-500/40 focus:bg-brand-900/5 disabled:opacity-40"
      />

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-2.5">
          <AlertCircle className="h-4 w-4 flex-shrink-0 text-red-400" />
          <p className="text-xs text-red-300">{error}</p>
        </div>
      )}

      {/* Submit Button */}
      <button
        onClick={handleSubmit}
        disabled={isLoading}
        className={clsx(
          "flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold transition-all duration-300",
          isLoading
            ? "cursor-not-allowed bg-white/5 text-white/40"
            : "bg-gradient-to-r from-brand-600 to-brand-500 text-white shadow-lg shadow-brand-900/30 hover:shadow-xl hover:shadow-brand-900/40 hover:brightness-110",
        )}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Auditing against PDPL articles...
          </>
        ) : (
          <>
            <Search className="h-4 w-4" />
            Run PDPL Compliance Audit
          </>
        )}
      </button>
    </div>
  );
}
