"use client";

import { useState } from "react";
import { AlertCircle, RotateCcw, BadgeCheck, Sparkles, Search } from "lucide-react";
import Header from "@/components/Header";
import FileUpload from "@/components/FileUpload";
import ScoreCard from "@/components/ScoreCard";
import FindingsList from "@/components/FindingsList";
import LoadingSkeleton from "@/components/LoadingSkeleton";
import { auditDocument, auditFile, AuditAPIError } from "@/lib/api";
import type { AuditResponse, AuditState } from "@/lib/types";

export default function Home() {
  const [state, setState] = useState<AuditState>({ status: "idle" });

  const handleTextSubmit = async (text: string) => {
    setState({ status: "loading" });
    try {
      const result = await auditDocument(text);
      setState({ status: "success", data: result });
    } catch (err) {
      const msg =
        err instanceof AuditAPIError
          ? err.message
          : "An unexpected error occurred during the audit.";
      setState({ status: "error", message: msg });
    }
  };

  const handleFileSubmit = async (file: File) => {
    setState({ status: "loading" });
    try {
      const result = await auditFile(file);
      setState({ status: "success", data: result });
    } catch (err) {
      const msg =
        err instanceof AuditAPIError
          ? err.message
          : "An unexpected error occurred during the audit.";
      setState({ status: "error", message: msg });
    }
  };

  const reset = () => setState({ status: "idle" });

  return (
    <div className="relative min-h-screen bg-[#0a1410]">
      <Header />

      <main className="relative z-10 mx-auto max-w-5xl px-6 py-8">
        {/* Title section */}
        <div className="mb-8 text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-brand-700/30 bg-brand-900/20 px-3 py-1">
            <Sparkles className="h-3 w-3 text-gold-400" />
            <span className="text-xs font-medium text-brand-200/70">
              Autonomous Deep Agent • Real-time Analysis
            </span>
          </div>
          <h1 className="text-3xl font-bold gradient-text md:text-4xl">
            PDPL Compliance Audit
          </h1>
          <p className="mt-2 mx-auto max-w-xl text-sm text-brand-100/40">
            Upload your privacy policy or data governance document. Our
            autonomous agent cross-references every clause against Saudi PDPL
            articles and returns a verified compliance report.
          </p>
        </div>

        {/* Upload / Input */}
        <div className="mb-8">
          <FileUpload
            onTextSubmit={handleTextSubmit}
            onFileSubmit={handleFileSubmit}
            isLoading={state.status === "loading"}
          />
        </div>

        {/* Results / States */}
        {state.status === "loading" && <LoadingSkeleton />}

        {state.status === "error" && (
          <div className="glass-card flex flex-col items-center justify-center rounded-2xl px-6 py-16 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/10">
              <AlertCircle className="h-7 w-7 text-red-400" />
            </div>
            <p className="text-sm font-medium text-white/70">Audit Failed</p>
            <p className="mt-1 max-w-md text-xs text-white/40">
              {state.message}
            </p>
            <button
              onClick={reset}
              className="mt-6 flex items-center gap-2 rounded-xl border border-brand-700/30 bg-brand-900/20 px-4 py-2 text-sm text-brand-200/60 transition-colors hover:bg-brand-800/30 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Try Again
            </button>
          </div>
        )}

        {state.status === "success" && (
          <ResultsView data={state.data} onReset={reset} />
        )}

        {state.status === "idle" && <EmptyState />}

        {/* Footer */}
        <footer className="mt-16 border-t border-brand-900/20 pt-6 text-center">
          <p className="text-xs text-brand-100/20">
            Thiqah AI (ثقة) — Autonomous PDPL Compliance • Powered by deepagents
          </p>
        </footer>
      </main>
    </div>
  );
}

function ResultsView({
  data,
  onReset,
}: {
  data: AuditResponse;
  onReset: () => void;
}) {
  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BadgeCheck className="h-5 w-5 text-brand-400" />
          <h2 className="text-lg font-semibold text-white">Audit Report</h2>
        </div>
        <button
          onClick={onReset}
          className="flex items-center gap-2 rounded-xl border border-brand-700/30 bg-brand-900/20 px-4 py-2 text-sm text-brand-200/60 transition-colors hover:bg-brand-800/30 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          New Audit
        </button>
      </div>

      <ScoreCard data={data} />

      <div>
        <h3 className="mb-3 text-sm font-semibold text-brand-100/50">
          Detailed Findings ({data.findings.length})
        </h3>
        <FindingsList findings={data.findings} />
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-brand-900/20 px-6 py-12 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-900/20">
        <Search className="h-8 w-8 text-brand-700/50" strokeWidth={1.5} />
      </div>
      <p className="text-sm font-medium text-brand-100/40">
        No audit results yet
      </p>
      <p className="mt-1 max-w-sm text-xs text-brand-100/25">
        Upload a document or paste policy text above, then click{" "}
        <span className="text-brand-300/50">Run PDPL Compliance Audit</span> to
        generate a compliance report.
      </p>
    </div>
  );
}
