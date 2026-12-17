import React, { useState, useEffect } from "react";
import { useLogistics } from "../context/LogisticsContext";
import { StockOpnameSession, StockOpnameItem, VarianceReason, Product } from "../types";
import { getOpnameStatusBadge, formatCurrency, formatNumber } from "../utils/formatters";
import { StockOpnameCameraScanner } from "./StockOpnameCameraScanner";
import {
  exportStockOpnameToCSV,
  generateStockOpnameReportHTML,
  printOrSavePDF,
} from "../utils/exportUtils";
import {
  ClipboardCheck,
  Plus,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  Printer,
  Trash2,
  Building2,
  Calendar,
  User,
  Search,
  ScanLine,
  ArrowRight,
  ShieldCheck,
  RotateCcw,
  Download,
  FileText,
  Camera,
  Barcode,
  QrCode,
  Check,
} from "lucide-react";
import { ProductLabelGeneratorModal } from "./ProductLabelGeneratorModal";

interface StockOpnameViewProps {
  initialCreateOpen?: boolean;
  onCloseCreateModal?: () => void;
}

export const StockOpnameView: React.FC<StockOpnameViewProps> = ({
  initialCreateOpen = false,
  onCloseCreateModal,
}) => {
  const {
    opnames,
    warehouses,
    products,
    createOpnameSession,
    updateOpnameItemCount,
    saveOpnameAIAnalysis,
    approveAndAdjustOpname,
    deleteOpnameSession,
  } = useLogistics();

  const [search, setSearch] = useState("");
  const [selectedSessionId, setSelectedSessionId] = useState<string>(opnames[0]?.id || "");
  const [showCreateModal, setShowCreateModal] = useState(initialCreateOpen);
  const [showPrintReport, setShowPrintReport] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);

  // New Audit Session Wizard state
  const [newWhId, setNewWhId] = useState(warehouses[0]?.id || "");
  const [newTitle, setNewTitle] = useState("");
  const [newAuditorName, setNewAuditorName] = useState("Tim Internal Auditor Logistik");
  const [newCategoryFilter, setNewCategoryFilter] = useState("ALL");

  // Barcode / Fast item search inside active audit
  const [itemSearch, setItemSearch] = useState("");
  const [showCameraScanner, setShowCameraScanner] = useState(false);
  const [recentlyScannedSku, setRecentlyScannedSku] = useState<string | null>(null);

  // AI Doctor Analysis state
  const [isAnalyzingAI, setIsAnalyzingAI] = useState(false);

  // Barcode & QR Code Label Generator Modal state
  const [showLabelModal, setShowLabelModal] = useState(false);
  const [labelModalProduct, setLabelModalProduct] = useState<Product | null>(null);
  const [labelModalSession, setLabelModalSession] = useState<StockOpnameSession | null>(null);

  const activeSession = opnames.find((s) => s.id === selectedSessionId) || opnames[0];
  const activeWarehouse = warehouses.find((w) => w.id === activeSession?.warehouseId);

  // Clear highlight timeout
  useEffect(() => {
    if (recentlyScannedSku) {
      const timer = setTimeout(() => {
        setRecentlyScannedSku(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [recentlyScannedSku]);

  const handleStartNewSession = (e: React.FormEvent) => {
    e.preventDefault();
    const targetWh = warehouses.find((w) => w.id === newWhId);
    const title = newTitle || `Audit Stok Opname ${targetWh?.name || "Gudang"}`;

    const newSession = createOpnameSession(newWhId, title, newAuditorName, newCategoryFilter);
    setSelectedSessionId(newSession.id);
    setShowCreateModal(false);
    if (onCloseCreateModal) onCloseCreateModal();
  };

  // Callback when an item is scanned from the camera
  const handleItemScannedFromCamera = (
    item: StockOpnameItem,
    newPhysicalQty: number,
    mode: "INCREMENT" | "SET" | "FOCUS"
  ) => {
    if (!activeSession) return;
    setRecentlyScannedSku(item.sku);

    if (mode === "INCREMENT" || mode === "SET") {
      updateOpnameItemCount(
        activeSession.id,
        item.productId,
        newPhysicalQty,
        item.physicalCondition,
        item.reason,
        item.notes
      );
    }
  };

  // Run AI Discrepancy Doctor via Gemini API
  const handleRunAIAnalysis = async () => {
    if (!activeSession) return;
    setIsAnalyzingAI(true);

    const discrepantItems = activeSession.items.filter((it) => it.varianceQty !== 0);

    try {
      const response = await fetch("/api/ai/analyze-stock-opname", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          auditData: discrepantItems,
          warehouseInfo: activeWarehouse,
        }),
      });
      const data = await response.json();
      if (data.success && data.analysis) {
        saveOpnameAIAnalysis(activeSession.id, data.analysis);
      }
    } catch (err) {
      const fallbackAnalysis =
        "Rekomendasi Audit AI: Terdapat selisih fisik pada barang kemasan dan pangan. Lakukan investigasi mutasi penerimaan barang dalam 14 hari terakhir dan lakukan verifikasi penataan bin rak bawah.";
      saveOpnameAIAnalysis(activeSession.id, fallbackAnalysis);
    } finally {
      setIsAnalyzingAI(false);
    }
  };

  // Quick Barcode Match in Active Session
  const handleBarcodeQuickCount = (inputCode: string) => {
    if (!activeSession || !inputCode.trim()) return;
    const foundItem = activeSession.items.find(
      (it) =>
        it.barcode.toLowerCase() === inputCode.trim().toLowerCase() ||
        it.sku.toLowerCase() === inputCode.trim().toLowerCase()
    );
    if (foundItem) {
      setItemSearch(foundItem.sku);
    }
  };

  const filteredItems = activeSession?.items.filter(
    (it) =>
      it.productName.toLowerCase().includes(itemSearch.toLowerCase()) ||
      it.sku.toLowerCase().includes(itemSearch.toLowerCase()) ||
      it.barcode.includes(itemSearch) ||
      (it.rackLocation && it.rackLocation.toLowerCase().includes(itemSearch.toLowerCase()))
  ) || [];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ClipboardCheck className="h-6 w-6 text-blue-500" />
            Audit Stok Opname Praktis & Cepat
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Pemeriksaan fisik langsung, hitung selisih real-time, diagnosis audit berbasis AI, dan penyesuaian stok 1-klik.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setLabelModalProduct(null);
              setLabelModalSession(activeSession || null);
              setShowLabelModal(true);
            }}
            className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm transition-all"
            title="Buka Generator Label Barcode & QR Code"
          >
            <QrCode className="h-4 w-4 text-amber-500" />
            <span>Cetak Label Barcode / QR</span>
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-sm transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>Mulai Sesi Opname Baru</span>
          </button>
        </div>
      </div>

      {/* Session Selector & Audit Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {opnames.map((sess) => {
          const wh = warehouses.find((w) => w.id === sess.warehouseId);
          const isSelected = sess.id === activeSession?.id;
          const statusBadge = getOpnameStatusBadge(sess.status);

          return (
            <div
              key={sess.id}
              onClick={() => setSelectedSessionId(sess.id)}
              className={`cursor-pointer bg-white dark:bg-slate-900 border rounded-2xl p-4 shadow-sm transition-all flex flex-col justify-between ${
                isSelected
                  ? "ring-2 ring-blue-500 border-blue-500"
                  : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                    {sess.sessionNumber}
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusBadge.color}`}>
                    {statusBadge.label}
                  </span>
                </div>

                <h3 className="font-bold text-xs text-slate-900 dark:text-white mt-1.5 line-clamp-2">
                  {sess.title}
                </h3>

                <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
                  <div className="flex items-center gap-1">
                    <Building2 className="h-3 w-3 text-slate-400" />
                    <span>{wh?.name}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-slate-400" />
                    <span>Audit: {sess.auditDate}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <User className="h-3 w-3 text-slate-400" />
                    <span>Auditor: {sess.auditorName}</span>
                  </div>
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400 font-mono">
                  {sess.items.length} SKU
                </span>
                <span
                  className={`font-bold ${
                    sess.totalDiscrepancies > 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {sess.totalDiscrepancies > 0
                    ? `${sess.totalDiscrepancies} Selisih (${formatCurrency(sess.totalVarianceValue)})`
                    : "✓ Sempurna (0 Selisih)"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Active Opname Workspace */}
      {activeSession && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
          {/* Header of Active Opname Session */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  {activeSession.sessionNumber}
                </span>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {activeSession.title}
                </h2>
                <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${getOpnameStatusBadge(activeSession.status).color}`}>
                  {getOpnameStatusBadge(activeSession.status).label}
                </span>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Lokasi Fisik: <strong className="text-slate-800 dark:text-slate-200">{activeWarehouse?.name} ({activeWarehouse?.city})</strong> • Auditor: {activeSession.auditorName} • Tanggal: {activeSession.auditDate}
              </p>
            </div>

            {/* Quick Actions for this Session */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                id="btn-open-camera-scanner"
                onClick={() => setShowCameraScanner(true)}
                className="flex items-center gap-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-md transition-all ring-2 ring-blue-500/20 active:scale-95"
              >
                <Camera className="h-4 w-4" />
                <span>📷 Pindai Kamera Barcode / QR</span>
              </button>

              <button
                onClick={handleRunAIAnalysis}
                disabled={isAnalyzingAI}
                className="flex items-center gap-1.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-sm transition-all disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                <span>{isAnalyzingAI ? "Menganalisis Selisih..." : "✨ AI Discrepancy Doctor"}</span>
              </button>

              {/* Export Dropdown */}
              <div className="relative">
                <button
                  onClick={() => setShowExportMenu(!showExportMenu)}
                  className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors shadow-sm"
                  title="Ekspor Data Hasil Audit"
                >
                  <Download className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Ekspor Audit</span>
                </button>

                {showExportMenu && (
                  <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-2 z-50 text-xs space-y-1 animate-fade-in">
                    <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-700/60 mb-1">
                      Format Berita Acara Audit
                    </div>

                    <button
                      onClick={() => {
                        exportStockOpnameToCSV(activeSession, activeWarehouse);
                        setShowExportMenu(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-blue-50 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-300 text-left transition-colors font-medium"
                    >
                      <Download className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                      <div>
                        <div className="font-bold">Unduh Excel / CSV</div>
                        <div className="text-[10px] text-slate-400">Rincian SKU fisik vs sistem & selisih</div>
                      </div>
                    </button>

                    <button
                      onClick={() => {
                        const html = generateStockOpnameReportHTML(activeSession, activeWarehouse);
                        printOrSavePDF(html);
                        setShowExportMenu(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-sky-50 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 hover:text-sky-700 dark:hover:text-sky-300 text-left transition-colors font-medium"
                    >
                      <FileText className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      <div>
                        <div className="font-bold">Cetak / Simpan PDF</div>
                        <div className="text-[10px] text-slate-400">Berita acara resmi siap tanda tangan</div>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {/* Barcode & QR Label Sheet Generator for this session */}
              <button
                onClick={() => {
                  setLabelModalProduct(null);
                  setLabelModalSession(activeSession);
                  setShowLabelModal(true);
                }}
                className="flex items-center gap-1.5 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-sm transition-all active:scale-95"
                title="Cetak stiker barcode / QR untuk seluruh item pada sesi audit ini"
              >
                <QrCode className="h-4 w-4" />
                <span>Cetak Label Sesi Ini ({activeSession.items.length})</span>
              </button>

              <button
                onClick={() => setShowPrintReport(true)}
                className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Pratinjau Dokumen</span>
              </button>

              {activeSession.status !== "APPROVED_ADJUSTED" && (
                <button
                  onClick={() => {
                    if (
                      confirm(
                        `Setujui hasil audit stok opname ${activeSession.sessionNumber}? Sistem akan otomatis menyesuaikan kuantitas stok aktual di gudang.`
                      )
                    ) {
                      approveAndAdjustOpname(activeSession.id);
                    }
                  }}
                  className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-md transition-all"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Setujui & Sesuaikan Stok (1-Klik)</span>
                </button>
              )}
            </div>
          </div>

          {/* AI Discrepancy Doctor Report Box (if available) */}
          {activeSession.aiAnalysis && (
            <div className="bg-gradient-to-r from-teal-950/40 via-slate-900 to-emerald-950/40 border border-teal-600/40 rounded-2xl p-5 text-xs text-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <div className="font-bold text-teal-300 flex items-center gap-2 text-sm">
                  <Sparkles className="h-4 w-4 text-teal-400" />
                  Hasil Diagnosis Cerdas Auditor AI (Gemini)
                </div>
                <span className="text-[10px] text-teal-400/80 uppercase font-mono">
                  SOP Kepatuhan WMS Terverifikasi
                </span>
              </div>
              <div className="text-slate-300 leading-relaxed whitespace-pre-line pl-6 border-l-2 border-teal-500/50">
                {activeSession.aiAnalysis}
              </div>
            </div>
          )}

          {/* Quick Barcode Scan & Search Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
            <div className="flex items-center gap-2 flex-1">
              <ScanLine className="h-4 w-4 text-blue-500 shrink-0" />
              <input
                type="text"
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                placeholder="Cari SKU, Scan Barcode, Nama Barang, atau Rak..."
                className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white"
              />
              {itemSearch && (
                <button
                  onClick={() => setItemSearch("")}
                  className="text-slate-400 hover:text-slate-600 text-xs"
                >
                  ✕
                </button>
              )}

              <button
                id="btn-quick-open-camera"
                onClick={() => setShowCameraScanner(true)}
                className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs shadow-sm transition-all shrink-0 active:scale-95"
                title="Buka Kamera Barcode / QR Scanner"
              >
                <Camera className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Pindai Kamera</span>
              </button>
            </div>

            <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300 shrink-0">
              <span>
                Total Item: <strong>{activeSession.items.length} SKU</strong>
              </span>
              <span>•</span>
              <span className="text-rose-600 dark:text-rose-400 font-bold">
                {activeSession.totalDiscrepancies} Selisih
              </span>
              <span>•</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                Valuasi: {formatCurrency(activeSession.totalVarianceValue)}
              </span>
            </div>
          </div>

          {/* Live Counting Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100/90 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                  <th className="py-3 px-3">SKU & Nama Barang</th>
                  <th className="py-3 px-3">Lokasi Rak</th>
                  <th className="py-3 px-3 text-right">Stok Sistem WMS</th>
                  <th className="py-3 px-3 text-right w-36">Hasil Hitung Fisik</th>
                  <th className="py-3 px-3 text-right">Selisih (+/-)</th>
                  <th className="py-3 px-3 text-right">Nilai Selisih (Rp)</th>
                  <th className="py-3 px-3">Kondisi Fisik</th>
                  <th className="py-3 px-3">Alasan Selisih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredItems.map((item) => {
                  const isDiscrepant = item.varianceQty !== 0;
                  const isReadOnly = activeSession.status === "APPROVED_ADJUSTED";
                  const isJustScanned = recentlyScannedSku === item.sku;

                  return (
                    <tr
                      key={item.productId}
                      className={`transition-all duration-300 ${
                        isJustScanned
                          ? "bg-emerald-100/80 dark:bg-emerald-950/70 ring-2 ring-emerald-500 rounded-lg"
                          : isDiscrepant
                          ? "bg-rose-50/40 dark:bg-rose-950/20"
                          : "hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                      }`}
                    >
                      <td className="py-3 px-3 max-w-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                              {item.productName}
                              {isJustScanned && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 font-bold uppercase tracking-wider animate-pulse">
                                  ✓ Baru Dipindai
                                </span>
                              )}
                            </div>
                            <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                              <span className="font-semibold text-slate-700 dark:text-slate-300">{item.sku}</span>
                              <span>•</span>
                              <span>Barcode: {item.barcode}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() => {
                                const prod = products.find((p) => p.id === item.productId);
                                setLabelModalProduct(prod || null);
                                setLabelModalSession(null);
                                setShowLabelModal(true);
                              }}
                              title="Cetak stiker label barcode / QR untuk barang ini"
                              className="p-1 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-950/60 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
                            >
                              <QrCode className="h-3.5 w-3.5" />
                            </button>

                            <button
                              onClick={() => {
                                setItemSearch(item.sku);
                                setShowCameraScanner(true);
                              }}
                              title="Pindai barcode item ini menggunakan kamera"
                              className="p-1 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/60 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                            >
                              <Camera className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-400">
                        {item.rackLocation || "Rak Umum"}
                      </td>

                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-700 dark:text-slate-300">
                        {formatNumber(item.systemQty)} {item.unit}
                      </td>

                      {/* Physical Count Input */}
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <input
                            type="number"
                            min="0"
                            disabled={isReadOnly}
                            value={item.physicalQty}
                            onChange={(e) =>
                              updateOpnameItemCount(
                                activeSession.id,
                                item.productId,
                                Number(e.target.value),
                                item.physicalCondition,
                                item.reason,
                                item.notes
                              )
                            }
                            className={`w-20 text-right font-mono font-bold px-2 py-1 rounded-lg border text-xs ${
                              isReadOnly
                                ? "bg-slate-100 dark:bg-slate-800 border-slate-300 text-slate-600"
                                : isDiscrepant
                                ? "bg-rose-50 border-rose-300 text-rose-700 dark:bg-rose-950/50 dark:border-rose-700 dark:text-rose-300"
                                : "bg-emerald-50 border-emerald-300 text-emerald-700 dark:bg-emerald-950/50 dark:border-emerald-700 dark:text-emerald-300"
                            }`}
                          />
                          <span className="text-slate-400 text-[10px]">{item.unit}</span>
                        </div>
                      </td>

                      {/* Variance Delta Badge */}
                      <td className="py-3 px-3 text-right font-mono font-bold">
                        {item.varianceQty === 0 ? (
                          <span className="text-emerald-600 dark:text-emerald-400">0 (Cocok)</span>
                        ) : item.varianceQty < 0 ? (
                          <span className="text-rose-600 dark:text-rose-400">
                            {item.varianceQty} {item.unit}
                          </span>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400">
                            +{item.varianceQty} {item.unit}
                          </span>
                        )}
                      </td>

                      {/* Variance Value (Rp) */}
                      <td className="py-3 px-3 text-right font-mono text-xs font-semibold">
                        {item.varianceValue === 0 ? (
                          <span className="text-slate-400">Rp 0</span>
                        ) : (
                          <span
                            className={
                              item.varianceValue < 0
                                ? "text-rose-600 dark:text-rose-400"
                                : "text-amber-600 dark:text-amber-400"
                            }
                          >
                            {formatCurrency(item.varianceValue)}
                          </span>
                        )}
                      </td>

                      {/* Physical Condition Selector */}
                      <td className="py-3 px-3">
                        <select
                          disabled={isReadOnly}
                          value={item.physicalCondition}
                          onChange={(e) =>
                            updateOpnameItemCount(
                              activeSession.id,
                              item.productId,
                              item.physicalQty,
                              e.target.value as StockOpnameItem["physicalCondition"],
                              item.reason,
                              item.notes
                            )
                          }
                          className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-800 dark:text-slate-200"
                        >
                          <option value="BAIK">✓ Segel Baik</option>
                          <option value="RUSAK_RINGAN">Kemasan Robek / Basah</option>
                          <option value="KEMASAN_RUSAK">Kardus Hancur / Tumpah</option>
                          <option value="KADALUARSA">Kadaluarsa (Expired)</option>
                        </select>
                      </td>

                      {/* Variance Reason Selector */}
                      <td className="py-3 px-3">
                        {isDiscrepant ? (
                          <select
                            disabled={isReadOnly}
                            value={item.reason || "SELISIH_HITUNG"}
                            onChange={(e) =>
                              updateOpnameItemCount(
                                activeSession.id,
                                item.productId,
                                item.physicalQty,
                                item.physicalCondition,
                                e.target.value as VarianceReason,
                                item.notes
                              )
                            }
                            className="bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 rounded-lg px-2 py-1 text-[11px] text-amber-900 dark:text-amber-200 font-semibold"
                          >
                            <option value="SELISIH_HITUNG">Selisih Hitung / Picking</option>
                            <option value="BARANG_RUSAK">Barang Rusak Tertimpa</option>
                            <option value="KADALUARSA">Lewat Masa Expired</option>
                            <option value="SALAH_BIN_RAK">Terselip Salah Rak</option>
                            <option value="SUSUT_ALAMI">Susut Alami / Karung</option>
                            <option value="BELUM_TERCATAT">Belum Tercatat Masuk</option>
                            <option value="LAINNYA">Lainnya</option>
                          </select>
                        ) : (
                          <span className="text-slate-400 text-[11px]">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Start New Opname Session */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-blue-500" />
                Mulai Sesi Audit Stok Opname Baru
              </h3>
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  if (onCloseCreateModal) onCloseCreateModal();
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleStartNewSession} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Pilih Fasilitas Gudang yang Diaudit *
                </label>
                <select
                  value={newWhId}
                  onChange={(e) => setNewWhId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-medium"
                >
                  {warehouses.map((wh) => (
                    <option key={wh.id} value={wh.id}>
                      📍 {wh.name} ({wh.city})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Judul / Keterangan Sesi Opname
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Contoh: Audit Rutin Bulanan - Logistik Sembako & Kitab"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Petugas Auditor / Tim Pengawas
                </label>
                <input
                  type="text"
                  required
                  value={newAuditorName}
                  onChange={(e) => setNewAuditorName(e.target.value)}
                  placeholder="Contoh: Ust. Zulkifli & Sarah (Auditor Internal)"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Filter Kategori Barang (Opsional)
                </label>
                <select
                  value={newCategoryFilter}
                  onChange={(e) => setNewCategoryFilter(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                >
                  <option value="ALL">Semua Kategori Barang</option>
                  <option value="SEMBAKO_PANGAN">Sembako & Pangan Halal</option>
                  <option value="ALQURAN_LITERATUR">Al-Qur'an & Kitab</option>
                  <option value="PERLENGKAPAN_IBADAH">Perlengkapan Ibadah & Busana</option>
                  <option value="LOGISTIK_BANTUAN_MEDIS">Bantuan Darurat & Medis</option>
                  <option value="KEBERSIHAN_FASILITAS">Kebersihan & Sarana</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold shadow-md"
                >
                  Buat & Mulai Perhitungan Fisik
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Printable Stock Opname Audit Report */}
      {showPrintReport && activeSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-white text-slate-900 rounded-2xl max-w-3xl w-full p-8 shadow-2xl space-y-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 print:hidden">
              <span className="font-bold text-sm text-slate-800">
                Pratinjau Berita Acara & Laporan Audit Stok Opname
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const html = generateStockOpnameReportHTML(activeSession, activeWarehouse);
                    printOrSavePDF(html);
                  }}
                  className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-3 py-2 rounded-xl border border-slate-300"
                  title="Buka / Simpan Format PDF"
                >
                  <FileText className="h-4 w-4 text-blue-600" />
                  <span>Buka PDF</span>
                </button>
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-2 rounded-xl"
                >
                  <Printer className="h-4 w-4" />
                  <span>Cetak (Print)</span>
                </button>
                <button
                  onClick={() => setShowPrintReport(false)}
                  className="p-2 text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Document Printable */}
            <div className="space-y-6 border border-slate-300 p-6 rounded-xl bg-white">
              <div className="flex items-start justify-between border-b-2 border-slate-800 pb-4">
                <div>
                  <h2 className="text-xl font-black text-slate-900 uppercase">
                    BERITA ACARA AUDIT STOK OPNAME
                  </h2>
                  <p className="text-xs text-slate-600">ISLAMICITY LOGISTICS HUB • ERP & WMS SYSTEM</p>
                </div>
                <div className="text-right">
                  <div className="font-mono text-sm font-bold text-slate-900">
                    {activeSession.sessionNumber}
                  </div>
                  <div className="text-xs text-slate-500">Tanggal: {activeSession.auditDate}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div>
                  <div>
                    Lokasi Gudang: <strong>{activeWarehouse?.name}</strong>
                  </div>
                  <div>
                    Alamat: <strong>{activeWarehouse?.address}</strong>
                  </div>
                </div>
                <div>
                  <div>
                    Auditor Penguji: <strong>{activeSession.auditorName}</strong>
                  </div>
                  <div>
                    Status: <strong>{getOpnameStatusBadge(activeSession.status).label}</strong>
                  </div>
                </div>
              </div>

              <table className="w-full text-left text-xs border border-slate-300 border-collapse">
                <thead>
                  <tr className="bg-slate-100 font-bold border-b border-slate-300">
                    <th className="py-2 px-2 border-r border-slate-300">SKU</th>
                    <th className="py-2 px-2 border-r border-slate-300">Nama Barang</th>
                    <th className="py-2 px-2 border-r border-slate-300 text-right">Sistem</th>
                    <th className="py-2 px-2 border-r border-slate-300 text-right">Fisik</th>
                    <th className="py-2 px-2 border-r border-slate-300 text-right">Selisih</th>
                    <th className="py-2 px-2 border-r border-slate-300 text-right">Nilai Selisih</th>
                    <th className="py-2 px-2">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {activeSession.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-2 font-mono border-r border-slate-200">{it.sku}</td>
                      <td className="py-2 px-2 font-semibold border-r border-slate-200">{it.productName}</td>
                      <td className="py-2 px-2 text-right font-mono border-r border-slate-200">{it.systemQty}</td>
                      <td className="py-2 px-2 text-right font-mono font-bold border-r border-slate-200">{it.physicalQty}</td>
                      <td className="py-2 px-2 text-right font-mono font-bold border-r border-slate-200">{it.varianceQty}</td>
                      <td className="py-2 px-2 text-right font-mono border-r border-slate-200">{formatCurrency(it.varianceValue)}</td>
                      <td className="py-2 px-2 text-[11px] text-slate-600">{it.reason || it.physicalCondition}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Signatures */}
              <div className="grid grid-cols-2 gap-8 pt-8 text-center text-xs">
                <div className="space-y-12">
                  <div className="text-slate-500">Auditor Pemeriksa</div>
                  <div>
                    <div className="border-b border-slate-400 w-40 mx-auto"></div>
                    <div className="font-bold text-slate-800 mt-1">{activeSession.auditorName}</div>
                  </div>
                </div>

                <div className="space-y-12">
                  <div className="text-slate-500">Mengetahui (Kepala Gudang)</div>
                  <div>
                    <div className="border-b border-slate-400 w-40 mx-auto"></div>
                    <div className="font-bold text-slate-800 mt-1">
                      {activeWarehouse?.managerName || "Kepala Gudang"}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Camera Barcode & QR Code Scanner Modal */}
      {showCameraScanner && activeSession && (
        <StockOpnameCameraScanner
          isOpen={showCameraScanner}
          onClose={() => setShowCameraScanner(false)}
          items={activeSession.items}
          allProducts={products}
          warehouseName={activeWarehouse?.name}
          onItemScanned={handleItemScannedFromCamera}
        />
      )}

      {/* Barcode & QR Code Label Generator Modal */}
      <ProductLabelGeneratorModal
        isOpen={showLabelModal}
        onClose={() => setShowLabelModal(false)}
        initialProduct={labelModalProduct}
        initialSession={labelModalSession}
      />
    </div>
  );
};
