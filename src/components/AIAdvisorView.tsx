import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  Send,
  Plus,
  Trash2,
  ImagePlus,
  Mic,
  MicOff,
  Loader2,
  MessageSquare,
  AlertTriangle,
  Truck,
  Globe,
  PackageSearch,
} from "lucide-react";
import { useLogistics } from "../context/LogisticsContext";
import { useVirtualAssistant } from "../context/VirtualAssistantContext";
import { AssistantAttachment } from "../types";
import { AssistantMessageBubble } from "./AssistantMessageBubble";
import { computeSDGAnalytics } from "../utils/sdgAnalytics";

async function readImageAttachment(file: File): Promise<AssistantAttachment> {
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

const ROLE_PROMPTS = [
  {
    role: "Kepala Gudang",
    title: "Evaluasi Stok Kritis & FEFO",
    prompt:
      "Periksa seluruh stok yang menipis atau mendekati tanggal kedaluwarsa (FEFO) di semua gudang dan sarankan langkah restock atau distribusi prioritas.",
  },
  {
    role: "Operasional Armada",
    title: "Susun Draf Transfer Pemerataan",
    prompt:
      "Analisa ketimpangan stok antar gudang dan siapkan draf Surat Jalan transfer dari Gudang Pusat Cilandak ke gudang yang membutuhkan.",
  },
  {
    role: "Auditor & Opname",
    title: "Audit Opname & Kartu Mutasi",
    prompt:
      "Tinjau hasil stok opname terbaru beserta selisihnya, dan siapkan sesi audit stok opname baru jika ada gudang yang perlu diperiksa ulang.",
  },
  {
    role: "Koordinator SDGs & Pengadaan",
    title: "Kinerja Pemasok Halal & SDGs",
    prompt:
      "Evaluasi ketepatan waktu pemasok (OTD), status Purchase Order aktif, dan capaian 7 pilar SDGs serta usulkan program keberlanjutan baru.",
  },
];

export const AIAdvisorView: React.FC = () => {
  const {
    warehouses,
    products,
    transfers,
    opnames,
    logs,
    suppliers,
    purchaseOrders,
    sdgInitiatives,
    sdgTargets,
    activeWarehouseId,
  } = useLogistics();

  const {
    sessions,
    activeSession,
    isStreaming,
    createNewSession,
    selectSession,
    deleteSession,
    sendMessage,
  } = useVirtualAssistant();

  const [inputQuestion, setInputQuestion] = useState("");
  const [attachment, setAttachment] = useState<AssistantAttachment | null>(null);
  const [isListening, setIsListening] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeSession?.messages]);

  const liveMetrics = useMemo(() => {
    const lowStockCount = products.filter((p) => {
      const qty =
        activeWarehouseId === "ALL"
          ? Object.values(p.stocks).reduce<number>((s, q) => s + Number(q || 0), 0)
          : p.stocks[activeWarehouseId] || 0;
      return qty <= p.minStockAlert;
    }).length;

    const inTransitCount = transfers.filter((t) => t.status === "IN_TRANSIT").length;

    const sdgSummary = computeSDGAnalytics({
      products,
      warehouses,
      logs,
      transfers,
      opnames,
      suppliers,
      purchaseOrders,
      sdgInitiatives,
      sdgTargets,
      activeWarehouseId,
    });

    return {
      lowStockCount,
      inTransitCount,
      sdgScore: sdgSummary.overallScore,
      totalSkus: products.length,
    };
  }, [
    products,
    warehouses,
    logs,
    transfers,
    opnames,
    suppliers,
    purchaseOrders,
    sdgInitiatives,
    sdgTargets,
    activeWarehouseId,
  ]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const att = await readImageAttachment(file);
      setAttachment(att);
    } catch {
      // ignore error
    }
    e.target.value = "";
  };

  const toggleVoice = () => {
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
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setInputQuestion((prev) => (prev ? `${prev} ${transcript}` : transcript));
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
    if ((!inputQuestion.trim() && !attachment) || isStreaming) return;
    const text = inputQuestion;
    const att = attachment;
    setInputQuestion("");
    setAttachment(null);
    await sendMessage(text, att);
  };

  const speechSupported =
    typeof window !== "undefined" &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  return (
    <div className="space-y-6">
      {/* Header & Live Telemetry Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <Bot className="h-4 w-4" />
            <span>Asisten Virtual Cerdas · Model Gemini 4 Hydrogen</span>
            <span>·</span>
            <span className="text-slate-500 dark:text-slate-400">
              Akses cepat di halaman mana pun dengan Alt+A
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight mt-1">
            Pusat Komando Asisten Virtual Logistik & ERP
          </h1>
        </div>

        {/* Unboxed Tabular Live Context Metrics */}
        <div className="flex flex-wrap items-center gap-5 text-xs border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-1.5">
            <PackageSearch className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-slate-500 dark:text-slate-400">SKU:</span>
            <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
              {liveMetrics.totalSkus}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
            <span className="text-slate-500 dark:text-slate-400">Kritis:</span>
            <span className="font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400">
              {liveMetrics.lowStockCount}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Truck className="h-3.5 w-3.5 text-amber-500" />
            <span className="text-slate-500 dark:text-slate-400">In-Transit:</span>
            <span className="font-mono tabular-nums font-bold text-amber-600 dark:text-amber-400">
              {liveMetrics.inTransitCount}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Globe className="h-3.5 w-3.5 text-emerald-500" />
            <span className="text-slate-500 dark:text-slate-400">SDGs:</span>
            <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
              {liveMetrics.sdgScore}%
            </span>
          </div>
        </div>
      </div>

      {/* Role-Based Quick Prompts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {ROLE_PROMPTS.map((item, idx) => (
          <button
            key={idx}
            type="button"
            disabled={isStreaming}
            onClick={() => sendMessage(item.prompt)}
            className="text-left p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-emerald-500 dark:hover:border-emerald-500 transition-colors group"
          >
            <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              {item.role}
            </div>
            <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
              {item.title}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
              {item.prompt}
            </div>
          </button>
        ))}
      </div>

      {/* Main Split Workspace: Sessions Sidebar + Streaming Chat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Session History Sidebar */}
        <div className="lg:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between max-h-[600px]">
          <div className="space-y-3 overflow-y-auto">
            <button
              type="button"
              onClick={createNewSession}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>Percakapan Baru</span>
            </button>

            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 pt-1">
              Riwayat Sesi ({sessions.length})
            </div>

            <div className="space-y-1.5">
              {sessions.map((sess) => {
                const isSelected = sess.id === activeSession?.id;
                return (
                  <div
                    key={sess.id}
                    onClick={() => selectSession(sess.id)}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl cursor-pointer text-xs transition-colors ${
                      isSelected
                        ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold"
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-70" />
                      <span className="truncate">{sess.title}</span>
                    </div>

                    {sessions.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteSession(sess.id);
                        }}
                        className="p-1 text-slate-400 hover:text-rose-500 shrink-0"
                        title="Hapus percakapan"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
            Mendukung perintah suara (ID), analisis foto Surat Jalan/rak, dan eksekusi aksi langsung ke modul WMS.
          </div>
        </div>

        {/* Chat Area */}
        <div className="lg:col-span-9 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col justify-between h-[600px]">
          <div className="flex-1 overflow-y-auto pr-2 space-y-4">
            {activeSession?.messages.map((msg) => (
              <AssistantMessageBubble key={msg.id} message={msg} />
            ))}
            <div ref={endRef} />
          </div>

          {/* Attachment preview if any */}
          {attachment && (
            <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <img
                  src={attachment.previewUrl}
                  alt="Lampiran"
                  className="h-10 w-10 rounded-lg object-cover border border-slate-300 dark:border-slate-700"
                />
                <span className="text-xs text-slate-700 dark:text-slate-300">
                  {attachment.fileName || "Foto siap dianalisis"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                className="text-xs text-rose-600 hover:underline font-medium"
              >
                Hapus Foto
              </button>
            </div>
          )}

          {/* Input Bar */}
          <div className="pt-3 mt-3 border-t border-slate-200 dark:border-slate-800">
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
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
                title="Unggah foto Surat Jalan, nota PO, atau rak barang"
                className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600"
              >
                <ImagePlus className="h-4 w-4" />
              </button>

              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleVoice}
                  title="Dikte suara Bahasa Indonesia"
                  className={`p-2.5 rounded-xl border transition-colors ${
                    isListening
                      ? "bg-rose-600 text-white border-rose-600"
                      : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600"
                  }`}
                >
                  {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
              )}

              <input
                type="text"
                value={inputQuestion}
                onChange={(e) => setInputQuestion(e.target.value)}
                placeholder="Tanya analisis stok, buat draf transfer, mulai opname, catat SDGs, atau unduh laporan..."
                className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />

              <button
                type="submit"
                disabled={isStreaming || (!inputQuestion.trim() && !attachment)}
                className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white px-4 py-2.5 rounded-xl font-semibold text-xs flex items-center gap-1.5 transition-colors shrink-0 whitespace-nowrap"
              >
                {isStreaming ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">Kirim</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
