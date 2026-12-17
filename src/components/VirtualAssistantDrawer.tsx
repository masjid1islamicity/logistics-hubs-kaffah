import React, { useRef, useState, useEffect } from "react";
import {
  Bot,
  X,
  Send,
  ImagePlus,
  Mic,
  MicOff,
  Maximize2,
  Plus,
  Loader2,
  Sparkles,
} from "lucide-react";
import { useVirtualAssistant } from "../context/VirtualAssistantContext";
import { AssistantAttachment } from "../types";
import { AssistantMessageBubble } from "./AssistantMessageBubble";
import { TabType } from "./Navigation";

const CONTEXT_SUGGESTIONS: Record<TabType, string[]> = {
  dashboard: [
    "Ringkas kondisi kritis seluruh gudang hari ini",
    "Buatkan laporan PDF Valuasi Inventaris",
  ],
  warehouses: [
    "Gudang mana yang okupansinya paling tinggi?",
    "Rekomendasikan pemerataan stok antar gudang",
  ],
  transfers: [
    "Buatkan draf transfer 20 Sak Beras dari Pusat ke Bandung",
    "Cek status pengiriman Surat Jalan yang sedang jalan",
  ],
  opname: [
    "Mulai sesi stok opname baru untuk Gudang Pusat",
    "Evaluasi temuan selisih audit opname terbaru",
  ],
  inventory: [
    "Daftar barang stok menipis & mendekati kedaluwarsa FEFO",
    "Unduh laporan CSV Inventaris saat ini",
  ],
  suppliers: [
    "Evaluasi performa ketepatan waktu (OTD) pemasok halal",
    "Cek daftar Purchase Order yang masih tertunda",
  ],
  movements: [
    "Ringkas aliran mutasi masuk & keluar terbaru",
    "Unduh PDF Kartu Mutasi & Audit Trail",
  ],
  sdgs: [
    "Analisis pilar SDGs dengan gap terbesar & cara meningkatkannya",
    "Catat inisiatif SDGs 12 pencegahan food loss FEFO",
  ],
  ai_advisor: [
    "Evaluasi risiko stok & rantai pasok keseluruhan",
    "Susun prioritas kerja tim logistik minggu ini",
  ],
};

// Helper to compress and encode selected image file into base64
async function fileToAttachment(file: File): Promise<AssistantAttachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const [header, base64] = dataUrl.split(",");
      const mimeMatch = header?.match(/data:(.*?);/);
      resolve({
        mimeType: mimeMatch?.[1] || file.type || "image/jpeg",
        data: base64 || "",
        previewUrl: dataUrl,
        fileName: file.name,
      });
    };
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(file);
  });
}

interface VirtualAssistantDrawerProps {
  onExpandToFullView: () => void;
}

export const VirtualAssistantDrawer: React.FC<VirtualAssistantDrawerProps> = ({
  onExpandToFullView,
}) => {
  const {
    activeSession,
    isDrawerOpen,
    setIsDrawerOpen,
    isStreaming,
    activeTab,
    createNewSession,
    sendMessage,
  } = useVirtualAssistant();

  const [inputText, setInputText] = useState("");
  const [attachment, setAttachment] = useState<AssistantAttachment | null>(null);
  const [isListening, setIsListening] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const endOfMessagesRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (isDrawerOpen) {
      endOfMessagesRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeSession?.messages, isDrawerOpen]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const att = await fileToAttachment(file);
      setAttachment(att);
    } catch {
      // ignore invalid file
    }
    e.target.value = "";
  };

  const toggleVoiceInput = () => {
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) return;

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = "id-ID";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setInputText((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!inputText.trim() && !attachment) || isStreaming) return;
    const msg = inputText;
    const att = attachment;
    setInputText("");
    setAttachment(null);
    await sendMessage(msg, att);
  };

  const speechSupported =
    typeof window !== "undefined" &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  const suggestions = CONTEXT_SUGGESTIONS[activeTab] || CONTEXT_SUGGESTIONS.dashboard;

  return (
    <>
      {/* Floating Launcher Button (visible when drawer is closed and not already on full assistant tab) */}
      {!isDrawerOpen && activeTab !== "ai_advisor" && (
        <button
          type="button"
          onClick={() => setIsDrawerOpen(true)}
          title="Buka Asisten Virtual Cerdas (Alt+A)"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-slate-900 dark:bg-emerald-600 text-white shadow-xl border border-slate-700 dark:border-emerald-500 hover:bg-slate-800 dark:hover:bg-emerald-500 transition-colors"
        >
          <Sparkles className="h-4 w-4 text-emerald-400 dark:text-white shrink-0" />
          <span className="text-xs font-semibold whitespace-nowrap">Asisten Virtual</span>
          <span className="text-[10px] font-mono text-slate-400 dark:text-emerald-100 hidden sm:inline">
            Alt+A
          </span>
        </button>
      )}

      {/* Slide-Over Virtual Assistant Drawer */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 h-full flex flex-col shadow-2xl">
            {/* Drawer Header */}
            <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-900 text-white">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-xl bg-emerald-600 flex items-center justify-center shrink-0">
                  <Bot className="h-4 w-4 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">
                    Asisten Virtual Cerdas
                  </div>
                  <div className="text-[10px] text-emerald-300 truncate">
                    Gemini 4 Hydrogen · Terhubung Data Live WMS
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={createNewSession}
                  title="Percakapan Baru"
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsDrawerOpen(false);
                    onExpandToFullView();
                  }}
                  title="Buka Layar Penuh"
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  title="Tutup Drawer"
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Contextual Quick Prompts */}
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Saran Cepat ({activeTab})
              </div>
              <div className="flex flex-col gap-1.5">
                {suggestions.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={isStreaming}
                    onClick={() => sendMessage(s)}
                    className="text-left text-[11px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors truncate"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Messages Thread */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {activeSession?.messages.map((msg) => (
                <AssistantMessageBubble key={msg.id} message={msg} compact />
              ))}
              <div ref={endOfMessagesRef} />
            </div>

            {/* Attachment Preview */}
            {attachment && (
              <div className="px-4 pt-2 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2 py-1.5">
                  <img
                    src={attachment.previewUrl}
                    alt="Preview"
                    className="h-9 w-9 rounded-lg object-cover border border-slate-300 dark:border-slate-700"
                  />
                  <span className="text-[11px] text-slate-700 dark:text-slate-300 truncate max-w-[200px]">
                    {attachment.fileName || "Foto terlampir"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  className="text-xs text-rose-600 hover:underline"
                >
                  Hapus
                </button>
              </div>
            )}

            {/* Input Form */}
            <form
              onSubmit={handleSubmit}
              className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-1.5"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Unggah foto Surat Jalan atau rak barang"
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-emerald-600 dark:text-slate-400"
              >
                <ImagePlus className="h-4 w-4" />
              </button>

              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  title="Perintah Suara (Bahasa Indonesia)"
                  className={`p-2 rounded-xl border transition-colors ${
                    isListening
                      ? "bg-rose-600 text-white border-rose-600"
                      : "border-slate-200 dark:border-slate-700 text-slate-500 hover:text-emerald-600 dark:text-slate-400"
                  }`}
                >
                  {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
              )}

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Tanya stok, buat transfer, atau ekspor..."
                className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />

              <button
                type="submit"
                disabled={isStreaming || (!inputText.trim() && !attachment)}
                className="p-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white shrink-0"
                title="Kirim"
              >
                {isStreaming ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
