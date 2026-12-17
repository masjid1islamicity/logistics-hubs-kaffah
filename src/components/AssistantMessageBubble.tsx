import React, { useState } from "react";
import {
  Bot,
  User,
  Copy,
  Check,
  Volume2,
  VolumeX,
  CheckCircle2,
  Play,
  AlertCircle,
  Loader2,
  Wrench,
} from "lucide-react";
import { AssistantMessage } from "../types";
import { useLogistics } from "../context/LogisticsContext";
import { useVirtualAssistant } from "../context/VirtualAssistantContext";
import { describeProposedAction } from "../utils/assistantSnapshot";

// Safe inline bold formatter without raw HTML injection
function renderFormattedLine(line: string, lineKey: number) {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return (
    <span key={lineKey}>
      {parts.map((part, idx) => {
        if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
          return (
            <strong key={idx} className="font-semibold">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </span>
  );
}

interface AssistantMessageBubbleProps {
  message: AssistantMessage;
  compact?: boolean;
}

export const AssistantMessageBubble: React.FC<AssistantMessageBubbleProps> = ({
  message,
  compact = false,
}) => {
  const { warehouses, products } = useLogistics();
  const { runActionProposal } = useVirtualAssistant();
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const isUser = message.sender === "user";

  const handleCopy = () => {
    navigator.clipboard.writeText(message.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSpeak = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const cleanText = message.text.replace(/\*\*/g, "");
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = "id-ID";
    utterance.rate = 1.03;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const lines = message.text.split("\n");

  return (
    <div className={`flex items-start gap-2.5 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      {/* Avatar */}
      <div
        className={`h-7 w-7 rounded-xl flex items-center justify-center shrink-0 ${
          isUser
            ? "bg-slate-800 text-white dark:bg-amber-500 dark:text-slate-950"
            : message.isError
            ? "bg-rose-600 text-white"
            : "bg-emerald-600 text-white"
        }`}
      >
        {isUser ? (
          <User className="h-3.5 w-3.5" />
        ) : message.isError ? (
          <AlertCircle className="h-3.5 w-3.5" />
        ) : (
          <Bot className="h-3.5 w-3.5" />
        )}
      </div>

      {/* Bubble */}
      <div
        className={`${compact ? "max-w-[86%]" : "max-w-2xl"} rounded-2xl px-3.5 py-3 text-xs leading-relaxed space-y-2.5 ${
          isUser
            ? "bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 rounded-tr-none font-medium"
            : message.isError
            ? "bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800 rounded-tl-none"
            : "bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700/70 rounded-tl-none"
        }`}
      >
        {/* User uploaded photo thumbnail */}
        {message.attachment?.previewUrl && (
          <div className="rounded-xl overflow-hidden border border-white/20 max-w-[220px]">
            <img
              src={message.attachment.previewUrl}
              alt={message.attachment.fileName || "Lampiran"}
              className="w-full h-auto max-h-40 object-cover"
            />
          </div>
        )}

        {/* Tool traces (proof-of-work) */}
        {!isUser && message.toolTraces && message.toolTraces.length > 0 && (
          <div className="space-y-1 border-b border-slate-200/80 dark:border-slate-700/70 pb-2">
            {message.toolTraces.map((trace) => (
              <div
                key={trace.id}
                className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 font-medium"
              >
                <Wrench className="h-3 w-3 shrink-0" />
                <span>{trace.label}</span>
              </div>
            ))}
          </div>
        )}

        {/* Message Text */}
        {message.text ? (
          <div className="space-y-1">
            {lines.map((line, i) =>
              line.trim() === "" ? (
                <div key={i} className="h-1" />
              ) : (
                <div key={i}>{renderFormattedLine(line, i)}</div>
              )
            )}
          </div>
        ) : message.isStreaming ? (
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
            <span>Menganalisis data logistik & merumuskan jawaban...</span>
          </div>
        ) : null}

        {/* Proposed Executable ERP Actions */}
        {!isUser && message.proposedActions && message.proposedActions.length > 0 && (
          <div className="space-y-2 pt-1">
            {message.proposedActions.map((act) => {
              const info = describeProposedAction(act, warehouses, products);
              return (
                <div
                  key={act.id}
                  className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-white dark:bg-slate-900 space-y-2"
                >
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white text-xs">
                      {info.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {info.subtitle}
                    </div>
                  </div>

                  {act.executed ? (
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>{act.executionResult || "Berhasil dijalankan"}</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => runActionProposal(message.id, act.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold transition-colors"
                    >
                      <Play className="h-3 w-3" />
                      <span>{info.ctaLabel}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Footer actions */}
        <div className="flex items-center justify-between pt-1 border-t border-black/10 dark:border-white/10 text-[10px] opacity-75">
          <span className="font-mono tabular-nums">{message.timestamp}</span>
          {!isUser && !message.isStreaming && message.text && (
            <div className="flex items-center gap-3">
              {typeof window !== "undefined" && "speechSynthesis" in window && (
                <button
                  type="button"
                  onClick={handleSpeak}
                  className="hover:opacity-100 inline-flex items-center gap-1"
                  title={isSpeaking ? "Hentikan suara" : "Bacakan jawaban"}
                >
                  {isSpeaking ? (
                    <>
                      <VolumeX className="h-3 w-3 text-rose-500" />
                      <span>Berhenti</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3 w-3" />
                      <span>Bacakan</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleCopy}
                className="hover:opacity-100 inline-flex items-center gap-1"
                title="Salin jawaban"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-500" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Salin</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
