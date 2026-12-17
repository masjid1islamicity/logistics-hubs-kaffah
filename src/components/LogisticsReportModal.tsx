import React, { useState, useMemo, useEffect } from "react";
import { Product, Warehouse, StockMovementLog } from "../types";
import {
  exportInventoryToCSV,
  generateInventoryReportHTML,
  exportStockMovementsToCSV,
  generateStockMovementsReportHTML,
  downloadHTMLReport,
  printOrSavePDF,
} from "../utils/exportUtils";
import {
  exportInventoryValuationPDF,
  exportStockMovementsPDF,
  PdfOrientation,
} from "../utils/pdfReportUtils";
import {
  formatCurrency,
  formatNumber,
  getCategoryLabel,
  getMovementLabel,
} from "../utils/formatters";
import {
  FileText,
  Printer,
  Download,
  X,
  FileSpreadsheet,
  CheckCircle2,
  SlidersHorizontal,
  FileDown,
  ZoomIn,
} from "lucide-react";

export type ReportType = "inventory" | "movements";

interface LogisticsReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  reportType: ReportType;
  // Inventory data
  filteredProducts?: Product[];
  allProducts?: Product[];
  activeWarehouseId?: string;
  // Movements data
  filteredMovements?: StockMovementLog[];
  allMovements?: StockMovementLog[];
  warehouses: Warehouse[];
  movementFilterInfo?: {
    warehouseId: string;
    type: string;
    search: string;
  };
}

export const LogisticsReportModal: React.FC<LogisticsReportModalProps> = ({
  isOpen,
  onClose,
  reportType,
  filteredProducts = [],
  allProducts = [],
  activeWarehouseId = "ALL",
  filteredMovements = [],
  allMovements = [],
  warehouses,
  movementFilterInfo,
}) => {
  // Configuration States (always declare hooks unconditionally before any early return)
  const [useFilteredScope, setUseFilteredScope] = useState(true);
  const [showConfigDrawer, setShowConfigDrawer] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<"90%" | "100%" | "110%">("100%");
  const [orientation, setOrientation] = useState<PdfOrientation>(
    reportType === "inventory" ? "portrait" : "landscape"
  );
  const [includeBreakdown, setIncludeBreakdown] = useState(true);
  const [downloadToast, setDownloadToast] = useState<string | null>(null);

  // Sync orientation default when reportType changes
  useEffect(() => {
    setOrientation(reportType === "inventory" ? "portrait" : "landscape");
  }, [reportType]);

  // Custom Metadata
  const defaultDocNumber = useMemo(() => {
    const prefix = reportType === "inventory" ? "ILH-INV" : "ILH-MUT";
    const dateCode = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randomCode = Math.floor(100 + Math.random() * 900);
    return `${prefix}-${dateCode}-${randomCode}`;
  }, [reportType]);

  const [documentNumber, setDocumentNumber] = useState(defaultDocNumber);
  const [customTitle, setCustomTitle] = useState(
    reportType === "inventory"
      ? "Laporan Master Inventaris & Valuasi Stok Pergudangan"
      : "Laporan Kartu Mutasi & Rekapitulasi Aliran Barang Logistik"
  );
  const [signerPrepared, setSignerPrepared] = useState("Petugas Logistik WMS");
  const [signerVerified, setSignerVerified] = useState("Kepala Gudang / Supervisor");
  const [signerApproved, setSignerApproved] = useState("Manajer Operasional Logistik");
  const [customNotes, setCustomNotes] = useState(
    "Laporan ini dihasilkan secara otomatis oleh Islamicity Logistics Hub dan telah diverifikasi sesuai rekonsiliasi data fisik."
  );

  // Active dataset based on scope
  const targetProducts = useFilteredScope ? filteredProducts : allProducts;
  const targetMovements = useFilteredScope ? filteredMovements : allMovements;

  const activeWarehouse = warehouses.find((w) => w.id === activeWarehouseId);
  const activeWhName = activeWarehouse ? activeWarehouse.name : "Semua Gudang";

  // Inventory KPI & Category Breakdown calculations
  const invAnalytics = useMemo(() => {
    let units = 0;
    let valuation = 0;
    let lowStock = 0;
    let halal = 0;
    const byCategory: Record<
      string,
      { label: string; skuCount: number; units: number; valuation: number }
    > = {};

    targetProducts.forEach((p) => {
      const q =
        activeWarehouseId === "ALL"
          ? Object.values(p.stocks).reduce<number>((a, b) => a + Number(b), 0)
          : p.stocks[activeWarehouseId] || 0;
      const val = q * p.unitCost;
      units += q;
      valuation += val;
      if (q <= p.minStockAlert) lowStock++;
      if (p.isHalalCertified) halal++;

      const label = getCategoryLabel(p.category);
      if (!byCategory[p.category]) {
        byCategory[p.category] = { label, skuCount: 0, units: 0, valuation: 0 };
      }
      byCategory[p.category].skuCount += 1;
      byCategory[p.category].units += q;
      byCategory[p.category].valuation += val;
    });

    const halalPercent =
      targetProducts.length > 0
        ? Math.round((halal / targetProducts.length) * 100)
        : 100;

    return {
      totalSKUs: targetProducts.length,
      totalUnits: units,
      totalValuation: valuation,
      lowStockCount: lowStock,
      halalCount: halal,
      halalPercent,
      categoryRows: Object.values(byCategory).sort((a, b) => b.valuation - a.valuation),
    };
  }, [targetProducts, activeWarehouseId]);

  // Movement KPI & Type Breakdown calculations
  const movAnalytics = useMemo(() => {
    let inbound = 0;
    let outbound = 0;
    let turnoverValuation = 0;
    const byType: Record<
      string,
      { label: string; count: number; totalDelta: number; valuation: number }
    > = {};

    targetMovements.forEach((m) => {
      const prod = allProducts.find((p) => p.id === m.productId || p.sku === m.sku);
      const val = Math.abs(m.qtyChanged) * (prod?.unitCost || 0);
      turnoverValuation += val;

      if (m.qtyChanged > 0) {
        inbound += m.qtyChanged;
      } else {
        outbound += Math.abs(m.qtyChanged);
      }

      const label = getMovementLabel(m.type);
      if (!byType[m.type]) {
        byType[m.type] = { label, count: 0, totalDelta: 0, valuation: 0 };
      }
      byType[m.type].count += 1;
      byType[m.type].totalDelta += m.qtyChanged;
      byType[m.type].valuation += val;
    });

    return {
      totalLogs: targetMovements.length,
      totalInbound: inbound,
      totalOutbound: outbound,
      netFlow: inbound - outbound,
      turnoverValuation,
      typeRows: Object.values(byType),
    };
  }, [targetMovements, allProducts]);

  if (!isOpen) return null;

  const movementFilterSummary = movementFilterInfo
    ? `Gudang: ${
        movementFilterInfo.warehouseId === "ALL"
          ? "Semua Gudang"
          : warehouses.find((w) => w.id === movementFilterInfo.warehouseId)?.name ||
            movementFilterInfo.warehouseId
      } | Tipe: ${
        movementFilterInfo.type === "ALL" ? "Semua" : getMovementLabel(movementFilterInfo.type)
      }${movementFilterInfo.search ? ` | Cari: "${movementFilterInfo.search}"` : ""}`
    : "Seluruh Riwayat Mutasi";

  // Handler: Direct Binary PDF File Download (via jsPDF)
  const handleDownloadPDF = () => {
    let generatedFilename = "";
    if (reportType === "inventory") {
      generatedFilename = exportInventoryValuationPDF(
        targetProducts,
        warehouses,
        activeWarehouseId,
        {
          title: customTitle,
          documentNumber,
          filterDescription: useFilteredScope
            ? `Data Filtered (${targetProducts.length} SKU)`
            : `Seluruh Master Data (${targetProducts.length} SKU)`,
          signerPrepared,
          signerVerified,
          signerApproved,
          notes: customNotes,
          orientation,
          includeCategoryBreakdown: includeBreakdown,
        }
      );
    } else {
      generatedFilename = exportStockMovementsPDF(
        targetMovements,
        warehouses,
        {
          title: customTitle,
          documentNumber,
          filterSummary: useFilteredScope
            ? movementFilterSummary
            : `Seluruh Master Riwayat Mutasi (${targetMovements.length} Log)`,
          activeWhName,
          signerPrepared,
          signerVerified,
          signerApproved,
          notes: customNotes,
          orientation,
          includeTypeBreakdown: includeBreakdown,
        },
        allProducts
      );
    }

    setDownloadToast(`Berkas PDF "${generatedFilename}" berhasil dibuat dan diunduh.`);
    setTimeout(() => setDownloadToast(null), 4500);
  };

  // Handler: Browser Print / Save via Print Dialog
  const handlePrintPDF = () => {
    if (reportType === "inventory") {
      const html = generateInventoryReportHTML(targetProducts, warehouses, activeWarehouseId, {
        title: customTitle,
        documentNumber,
        filterDescription: useFilteredScope
          ? `Data Filtered (${targetProducts.length} SKU) - ${activeWhName}`
          : `Seluruh Master Data (${targetProducts.length} SKU) - ${activeWhName}`,
        signerPrepared,
        signerVerified,
        signerApproved,
        notes: customNotes,
      });
      printOrSavePDF(html);
    } else {
      const html = generateStockMovementsReportHTML(targetMovements, warehouses, {
        title: customTitle,
        documentNumber,
        filterSummary: useFilteredScope ? movementFilterSummary : "Seluruh Master Riwayat Mutasi",
        activeWhName,
        signerPrepared,
        signerVerified,
        signerApproved,
        notes: customNotes,
      });
      printOrSavePDF(html);
    }
  };

  // Handler: Download CSV
  const handleDownloadCSV = () => {
    const dateStr = new Date().toISOString().split("T")[0];
    if (reportType === "inventory") {
      const filename = `Laporan_Inventaris_${activeWhName.replace(/\s+/g, "_")}_${useFilteredScope ? "Filter" : "Semua"}_${dateStr}.csv`;
      exportInventoryToCSV(targetProducts, warehouses, activeWarehouseId, {
        filename,
        filterDescription: useFilteredScope
          ? `Hasil Filter (${targetProducts.length} SKU)`
          : `Seluruh Master Barang (${targetProducts.length} SKU)`,
        warehouseName: activeWhName,
      });
    } else {
      const filename = `Laporan_Mutasi_Stok_${activeWhName.replace(/\s+/g, "_")}_${useFilteredScope ? "Filter" : "Semua"}_${dateStr}.csv`;
      exportStockMovementsToCSV(
        targetMovements,
        warehouses,
        {
          filename,
          activeWhName,
          filterSummary: useFilteredScope
            ? `Hasil Filter (${targetMovements.length} Mutasi)`
            : `Seluruh Riwayat (${targetMovements.length} Mutasi)`,
        },
        allProducts
      );
    }
  };

  // Handler: Download Standalone HTML report
  const handleDownloadHTML = () => {
    const dateStr = new Date().toISOString().split("T")[0];
    if (reportType === "inventory") {
      const html = generateInventoryReportHTML(targetProducts, warehouses, activeWarehouseId, {
        title: customTitle,
        documentNumber,
        filterDescription: useFilteredScope
          ? `Filter (${targetProducts.length} SKU)`
          : `Semua Master Data (${targetProducts.length} SKU)`,
        signerPrepared,
        signerVerified,
        signerApproved,
        notes: customNotes,
      });
      downloadHTMLReport(`Laporan_Inventaris_Resmi_${dateStr}.html`, html);
    } else {
      const html = generateStockMovementsReportHTML(targetMovements, warehouses, {
        title: customTitle,
        documentNumber,
        filterSummary: useFilteredScope
          ? `Hasil Filter (${targetMovements.length} Mutasi)`
          : `Seluruh Riwayat (${targetMovements.length} Mutasi)`,
        activeWhName,
        signerPrepared,
        signerVerified,
        signerApproved,
        notes: customNotes,
      });
      downloadHTMLReport(`Laporan_Mutasi_Resmi_${dateStr}.html`, html);
    }
  };

  const currentDateFormatted = new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const paperWidthClass =
    zoomLevel === "90%"
      ? "max-w-3xl"
      : zoomLevel === "110%"
      ? orientation === "landscape"
        ? "max-w-6xl"
        : "max-w-5xl"
      : orientation === "landscape"
      ? "max-w-5xl"
      : "max-w-4xl";

  const activeRowCount =
    reportType === "inventory" ? targetProducts.length : targetMovements.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-slate-950/70 backdrop-blur-sm overflow-hidden animate-fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-6xl shadow-2xl overflow-hidden max-h-[96vh] flex flex-col">
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-600 text-white rounded-xl shadow-sm">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-sm sm:text-base flex items-center gap-2">
                <span>
                  {reportType === "inventory"
                    ? "Pusat Dokumen Laporan Master Inventaris & Valuasi"
                    : "Pusat Dokumen Laporan Kartu Mutasi & Audit Trail"}
                </span>
                <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                  PDF Resmi A4
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pratinjau & unduh berkas PDF resmi lengkap dengan kop surat, ringkasan KPI, rincian tabel & kolom pengesahan.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowConfigDrawer(!showConfigDrawer)}
              className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border transition-all ${
                showConfigDrawer
                  ? "bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800"
                  : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Sesuaikan Laporan</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Options Bar / Filter Scope & Export Controls */}
        <div className="px-5 py-2.5 bg-slate-100/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-slate-500 dark:text-slate-400 font-medium">
                Cakupan:
              </span>
              <div className="inline-flex rounded-xl p-0.5 bg-slate-200 dark:bg-slate-700/80">
                <button
                  onClick={() => setUseFilteredScope(true)}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-all ${
                    useFilteredScope
                      ? "bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
                  }`}
                >
                  {reportType === "inventory"
                    ? `Filter (${filteredProducts.length} SKU)`
                    : `Filter (${filteredMovements.length} Log)`}
                </button>
                <button
                  onClick={() => setUseFilteredScope(false)}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-all ${
                    !useFilteredScope
                      ? "bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
                  }`}
                >
                  {reportType === "inventory"
                    ? `Semua (${allProducts.length} SKU)`
                    : `Semua (${allMovements.length} Log)`}
                </button>
              </div>
            </div>

            {/* Orientation Toggle */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Kertas A4:</span>
              <div className="inline-flex rounded-xl p-0.5 bg-slate-200 dark:bg-slate-700/80">
                <button
                  onClick={() => setOrientation("portrait")}
                  className={`px-2 py-1 rounded-lg font-semibold transition-all ${
                    orientation === "portrait"
                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  Portrait
                </button>
                <button
                  onClick={() => setOrientation("landscape")}
                  className={`px-2 py-1 rounded-lg font-semibold transition-all ${
                    orientation === "landscape"
                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  Landscape
                </button>
              </div>
            </div>

            {/* Breakdown Toggle */}
            <label className="flex items-center gap-1.5 cursor-pointer select-none text-slate-700 dark:text-slate-300 font-medium">
              <input
                type="checkbox"
                checked={includeBreakdown}
                onChange={(e) => setIncludeBreakdown(e.target.checked)}
                className="rounded text-emerald-600 focus:ring-emerald-500"
              />
              <span>
                {reportType === "inventory" ? "Rekap Kategori" : "Rekap Tipe Mutasi"}
              </span>
            </label>

            {/* Preview Zoom */}
            <div className="hidden lg:flex items-center gap-1 text-slate-500 dark:text-slate-400">
              <ZoomIn className="h-3.5 w-3.5" />
              <select
                value={zoomLevel}
                onChange={(e) => setZoomLevel(e.target.value as "90%" | "100%" | "110%")}
                className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300"
              >
                <option value="90%">90%</option>
                <option value="100%">100%</option>
                <option value="110%">110%</option>
              </select>
            </div>
          </div>

          {/* Quick Action Export Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleDownloadCSV}
              className="flex items-center gap-1.5 bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs transition-colors"
              title="Unduh Data dalam Format CSV / Microsoft Excel"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>CSV</span>
            </button>

            <button
              onClick={handleDownloadHTML}
              className="flex items-center gap-1.5 bg-white dark:bg-slate-800 hover:bg-sky-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs transition-colors"
              title="Unduh Berkas Mandiri Laporan Format HTML"
            >
              <Download className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              <span>HTML</span>
            </button>

            <button
              onClick={handlePrintPDF}
              className="flex items-center gap-1.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs transition-colors"
              title="Cetak Dokumen melalui Dialog Print Browser"
            >
              <Printer className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
              <span>Cetak</span>
            </button>

            <button
              onClick={handleDownloadPDF}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold px-3.5 py-1.5 rounded-xl shadow-sm transition-all"
              title="Buat dan unduh langsung file dokumen .pdf resmi berformat A4"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span>Unduh PDF (.pdf)</span>
            </button>
          </div>
        </div>

        {/* Inline Download Confirmation Toast inside Modal */}
        {downloadToast && (
          <div className="px-5 py-2 bg-emerald-600 text-white text-xs font-semibold flex items-center justify-between animate-fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{downloadToast}</span>
            </div>
            <button
              onClick={() => setDownloadToast(null)}
              className="text-emerald-100 hover:text-white font-bold px-1.5"
            >
              ✕
            </button>
          </div>
        )}

        {/* Collapsible Configuration Drawer */}
        {showConfigDrawer && (
          <div className="p-4 bg-slate-50 dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 text-xs grid grid-cols-1 md:grid-cols-3 gap-3 animate-fade-in">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Judul Dokumen Laporan
              </label>
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                No. Registrasi Dokumen WMS
              </label>
              <input
                type="text"
                value={documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Catatan Kaki Laporan
              </label>
              <input
                type="text"
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Penandatangan 1 (Pembuat)
              </label>
              <input
                type="text"
                value={signerPrepared}
                onChange={(e) => setSignerPrepared(e.target.value)}
                className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Penandatangan 2 (Supervisor / Kepala Gudang)
              </label>
              <input
                type="text"
                value={signerVerified}
                onChange={(e) => setSignerVerified(e.target.value)}
                className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Penandatangan 3 (Manajer Operasional)
              </label>
              <input
                type="text"
                value={signerApproved}
                onChange={(e) => setSignerApproved(e.target.value)}
                className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
              />
            </div>
          </div>
        )}

        {/* Live Preview Paper Container */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-200 dark:bg-slate-950 flex justify-center">
          <div
            className={`w-full ${paperWidthClass} bg-white text-slate-900 shadow-xl rounded-lg p-6 sm:p-10 border border-slate-300 dark:border-slate-800 text-xs flex flex-col justify-between min-h-[960px] transition-all`}
          >
            {/* Kop Surat Resmi */}
            <div>
              <div className="h-1.5 bg-emerald-600 -mx-6 sm:-mx-10 -mt-6 sm:-mt-10 mb-6 rounded-t-lg" />
              <div className="flex items-center justify-between border-b-2 border-slate-900 pb-4 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-black text-xl shadow-sm">
                    ILH
                  </div>
                  <div>
                    <h1 className="text-base sm:text-lg font-black tracking-tight text-slate-900 leading-tight">
                      ISLAMICITY LOGISTICS HUB
                    </h1>
                    <p className="text-[10px] text-slate-600 font-medium">
                      Sistem ERP & WMS Terpadu Logistik In-House & Distribusi Amanah
                    </p>
                    <p className="text-[9px] text-slate-500">
                      Gudang Pusat Distribusi • Telp: (021) 7890-1234 • Email: logistik@islamicityhub.id
                    </p>
                  </div>
                </div>
                <div className="text-right text-[10px] text-slate-600">
                  <div className="font-bold text-emerald-700">
                    DOKUMEN RESMI LOGISTIK (ISO-216)
                  </div>
                  <div>
                    No: <strong className="font-mono text-slate-900">{documentNumber}</strong>
                  </div>
                  <div>Dicetak: {currentDateFormatted}</div>
                </div>
              </div>

              {/* Title & Scope Metadata */}
              <div className="text-center my-3">
                <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wide text-slate-900">
                  {customTitle}
                </h2>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  Cakupan: {useFilteredScope ? "Hasil Filter Terpilih" : "Seluruh Master Data"} • Lokasi: {activeWhName} • Format: A4 {orientation === "portrait" ? "Portrait" : "Landscape"}
                </div>
              </div>

              {/* Summary KPIs Block */}
              {reportType === "inventory" ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4">
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-center">
                    <div className="text-[9px] font-bold text-slate-500 uppercase">
                      Total Master SKU
                    </div>
                    <div className="text-base font-black text-slate-900 mt-0.5">
                      {formatNumber(invAnalytics.totalSKUs)}{" "}
                      <span className="text-[9px] font-normal text-slate-500">Item</span>
                    </div>
                  </div>
                  <div className="bg-emerald-50/60 border border-emerald-200 rounded-lg p-2.5 text-center">
                    <div className="text-[9px] font-bold text-emerald-800 uppercase">
                      Total Unit Fisik
                    </div>
                    <div className="text-base font-black text-emerald-700 mt-0.5">
                      {formatNumber(invAnalytics.totalUnits)}{" "}
                      <span className="text-[9px] font-normal text-emerald-700/70">Unit</span>
                    </div>
                  </div>
                  <div className="bg-sky-50/60 border border-sky-200 rounded-lg p-2.5 text-center">
                    <div className="text-[9px] font-bold text-sky-800 uppercase">
                      Total Valuasi Aset
                    </div>
                    <div className="text-base font-black text-sky-700 mt-0.5">
                      {formatCurrency(invAnalytics.totalValuation)}
                    </div>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-center">
                    <div className="text-[9px] font-bold text-slate-500 uppercase">
                      Kepatuhan Halal & Stok
                    </div>
                    <div className="text-base font-black text-slate-900 mt-0.5">
                      <span className="text-emerald-600">{invAnalytics.halalPercent}%</span>{" "}
                      <span className="text-[9px] font-medium text-rose-600">
                        ({invAnalytics.lowStockCount} Menipis)
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4">
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-center">
                    <div className="text-[9px] font-bold text-slate-500 uppercase">
                      Total Transaksi
                    </div>
                    <div className="text-base font-black text-slate-900 mt-0.5">
                      {formatNumber(movAnalytics.totalLogs)}{" "}
                      <span className="text-[9px] font-normal text-slate-500">Log</span>
                    </div>
                  </div>
                  <div className="bg-emerald-50/60 border border-emerald-200 rounded-lg p-2.5 text-center">
                    <div className="text-[9px] font-bold text-emerald-800 uppercase">
                      Barang Masuk (+)
                    </div>
                    <div className="text-base font-black text-emerald-700 mt-0.5">
                      +{formatNumber(movAnalytics.totalInbound)}{" "}
                      <span className="text-[9px] font-normal text-emerald-700/70">Unit</span>
                    </div>
                  </div>
                  <div className="bg-rose-50/60 border border-rose-200 rounded-lg p-2.5 text-center">
                    <div className="text-[9px] font-bold text-rose-800 uppercase">
                      Barang Keluar (-)
                    </div>
                    <div className="text-base font-black text-rose-700 mt-0.5">
                      -{formatNumber(movAnalytics.totalOutbound)}{" "}
                      <span className="text-[9px] font-normal text-rose-700/70">Unit</span>
                    </div>
                  </div>
                  <div className="bg-sky-50/60 border border-sky-200 rounded-lg p-2.5 text-center">
                    <div className="text-[9px] font-bold text-sky-800 uppercase">
                      Perubahan Bersih (Net)
                    </div>
                    <div className="text-base font-black mt-0.5 text-slate-900">
                      <span
                        className={
                          movAnalytics.netFlow >= 0 ? "text-emerald-700" : "text-rose-700"
                        }
                      >
                        {movAnalytics.netFlow >= 0
                          ? `+${formatNumber(movAnalytics.netFlow)}`
                          : formatNumber(movAnalytics.netFlow)}
                      </span>{" "}
                      <span className="text-[9px] font-normal text-slate-500">Unit</span>
                    </div>
                    {movAnalytics.turnoverValuation > 0 && (
                      <div className="text-[9px] text-sky-700 font-semibold">
                        Perputaran: {formatCurrency(movAnalytics.turnoverValuation)}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Section I: Category / Type Breakdown Summary */}
              {includeBreakdown &&
                reportType === "inventory" &&
                invAnalytics.categoryRows.length > 0 && (
                  <div className="my-4">
                    <div className="text-[10px] font-extrabold text-slate-800 uppercase tracking-wide mb-1.5">
                      I. Rekapitulasi Valuasi per Kategori Barang
                    </div>
                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                      <table className="w-full text-left text-[10px] border-collapse">
                        <thead>
                          <tr className="bg-slate-800 text-white font-semibold">
                            <th className="p-1.5 px-2.5">Kategori Produk</th>
                            <th className="p-1.5 text-center w-24">Jumlah SKU</th>
                            <th className="p-1.5 text-right w-28">Total Kuantitas</th>
                            <th className="p-1.5 text-right w-36">Valuasi Aset (IDR)</th>
                            <th className="p-1.5 text-center w-20">Porsi Nilai</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {invAnalytics.categoryRows.map((cat) => {
                            const share =
                              invAnalytics.totalValuation > 0
                                ? ((cat.valuation / invAnalytics.totalValuation) * 100).toFixed(1)
                                : "0.0";
                            return (
                              <tr key={cat.label} className="bg-white">
                                <td className="p-1.5 px-2.5 font-semibold text-slate-800">
                                  {cat.label}
                                </td>
                                <td className="p-1.5 text-center text-slate-600">
                                  {formatNumber(cat.skuCount)} SKU
                                </td>
                                <td className="p-1.5 text-right text-slate-700 font-mono">
                                  {formatNumber(cat.units)} Unit
                                </td>
                                <td className="p-1.5 text-right font-bold text-slate-900">
                                  {formatCurrency(cat.valuation)}
                                </td>
                                <td className="p-1.5 text-center font-semibold text-emerald-700">
                                  {share}%
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

              {includeBreakdown &&
                reportType === "movements" &&
                movAnalytics.typeRows.length > 0 && (
                  <div className="my-4">
                    <div className="text-[10px] font-extrabold text-slate-800 uppercase tracking-wide mb-1.5">
                      I. Ringkasan Pergerakan Berdasarkan Tipe Transaksi
                    </div>
                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                      <table className="w-full text-left text-[10px] border-collapse">
                        <thead>
                          <tr className="bg-slate-800 text-white font-semibold">
                            <th className="p-1.5 px-2.5">Klasifikasi Tipe Mutasi</th>
                            <th className="p-1.5 text-center w-28">Frekuensi</th>
                            <th className="p-1.5 text-right w-32">Selisih Kuantitas</th>
                            <th className="p-1.5 text-right w-36">Estimasi Valuasi (IDR)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {movAnalytics.typeRows.map((tr) => (
                            <tr key={tr.label} className="bg-white">
                              <td className="p-1.5 px-2.5 font-semibold text-slate-800">
                                {tr.label}
                              </td>
                              <td className="p-1.5 text-center text-slate-600">
                                {formatNumber(tr.count)} Transaksi
                              </td>
                              <td
                                className={`p-1.5 text-right font-bold font-mono ${
                                  tr.totalDelta >= 0 ? "text-emerald-700" : "text-rose-600"
                                }`}
                              >
                                {tr.totalDelta >= 0 ? "+" : ""}
                                {formatNumber(tr.totalDelta)} Unit
                              </td>
                              <td className="p-1.5 text-right font-semibold text-slate-800">
                                {movAnalytics.turnoverValuation > 0
                                  ? formatCurrency(tr.valuation)
                                  : "-"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

              {/* Section II: Detailed Data Table */}
              <div className="text-[10px] font-extrabold text-slate-800 uppercase tracking-wide mt-4 mb-1.5">
                {includeBreakdown
                  ? reportType === "inventory"
                    ? "II. Rincian Valuasi Persediaan per SKU"
                    : "II. Log Kartu Mutasi & Audit Trail Terperinci"
                  : reportType === "inventory"
                  ? "Rincian Valuasi Persediaan per SKU"
                  : "Log Kartu Mutasi & Audit Trail Terperinci"}
              </div>
              <div className="border border-slate-200 rounded-lg overflow-hidden my-2">
                {reportType === "inventory" ? (
                  <table className="w-full text-left text-[10px] border-collapse">
                    <thead>
                      <tr className="bg-slate-900 text-white font-semibold">
                        <th className="p-2 text-center w-8">No</th>
                        <th className="p-2 w-24">SKU</th>
                        <th className="p-2">Nama Barang & Rak</th>
                        <th className="p-2 w-28">Kategori</th>
                        <th className="p-2 text-right w-24">Harga Pokok</th>
                        <th className="p-2 text-center w-20">Stok</th>
                        <th className="p-2 text-right w-24">Valuasi</th>
                        <th className="p-2 text-center w-14">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {targetProducts.slice(0, 100).map((p, idx) => {
                        const totalQty = Object.values(p.stocks).reduce<number>(
                          (a, b) => a + Number(b),
                          0
                        );
                        const qty =
                          activeWarehouseId === "ALL" ? totalQty : p.stocks[activeWarehouseId] || 0;
                        const valuation = qty * p.unitCost;
                        const isZero = qty === 0;
                        const isLow = qty <= p.minStockAlert;

                        return (
                          <tr key={p.id} className={idx % 2 === 1 ? "bg-slate-50/60" : "bg-white"}>
                            <td className="p-2 text-center text-slate-500">{idx + 1}</td>
                            <td className="p-2 font-mono font-bold text-slate-900">{p.sku}</td>
                            <td className="p-2">
                              <div className="font-semibold text-slate-900">{p.name}</div>
                              <div className="text-[9px] text-slate-500">
                                Barcode: {p.barcode} • Rak: {p.defaultRack || "-"}{" "}
                                {p.expiryDate ? `• Exp: ${p.expiryDate}` : ""}
                              </div>
                            </td>
                            <td className="p-2 text-slate-700">{getCategoryLabel(p.category)}</td>
                            <td className="p-2 text-right text-slate-700">
                              {formatCurrency(p.unitCost)}
                            </td>
                            <td className="p-2 text-center font-bold">
                              <span
                                className={
                                  isZero
                                    ? "text-rose-600"
                                    : isLow
                                    ? "text-amber-600"
                                    : "text-emerald-700"
                                }
                              >
                                {formatNumber(qty)} {p.unit}
                              </span>
                            </td>
                            <td className="p-2 text-right font-semibold text-slate-900">
                              {formatCurrency(valuation)}
                            </td>
                            <td className="p-2 text-center">
                              <div
                                className={`font-bold text-[9px] ${
                                  isZero
                                    ? "text-rose-600"
                                    : isLow
                                    ? "text-amber-600"
                                    : "text-emerald-700"
                                }`}
                              >
                                {isZero ? "HABIS" : isLow ? "MENIPIS" : "AMAN"}
                              </div>
                              {p.isHalalCertified && (
                                <div className="text-[8px] text-emerald-600 font-semibold">
                                  Halal
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-[10px]">
                        <td colSpan={5} className="p-2 text-right">
                          TOTAL KONSOLIDASI ({invAnalytics.totalSKUs} SKU):
                        </td>
                        <td className="p-2 text-center text-emerald-700">
                          {formatNumber(invAnalytics.totalUnits)}
                        </td>
                        <td className="p-2 text-right text-sky-800">
                          {formatCurrency(invAnalytics.totalValuation)}
                        </td>
                        <td className="p-2 text-center text-slate-600">
                          {invAnalytics.halalCount}/{invAnalytics.totalSKUs}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                ) : (
                  <table className="w-full text-left text-[10px] border-collapse">
                    <thead>
                      <tr className="bg-slate-900 text-white font-semibold">
                        <th className="p-2 text-center w-8">No</th>
                        <th className="p-2 w-28">Waktu & Ref</th>
                        <th className="p-2 w-24">Gudang</th>
                        <th className="p-2">Barang & SKU</th>
                        <th className="p-2 text-center w-28">Tipe Mutasi</th>
                        <th className="p-2 text-right w-16">Delta</th>
                        <th className="p-2 text-right w-24">Sebelum → Sesudah</th>
                        <th className="p-2 text-right w-24">Valuasi</th>
                        <th className="p-2 w-28">Operator</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {targetMovements.slice(0, 100).map((log, idx) => {
                        const wh = warehouses.find((w) => w.id === log.warehouseId);
                        const prod = allProducts.find(
                          (p) => p.id === log.productId || p.sku === log.sku
                        );
                        const estVal = prod ? Math.abs(log.qtyChanged) * prod.unitCost : 0;
                        const isPositive = log.qtyChanged > 0;

                        return (
                          <tr
                            key={log.id}
                            className={idx % 2 === 1 ? "bg-slate-50/60" : "bg-white"}
                          >
                            <td className="p-2 text-center text-slate-500">{idx + 1}</td>
                            <td className="p-2">
                              <div className="font-mono text-[9px] text-slate-500">
                                {log.timestamp}
                              </div>
                              <div className="font-mono font-bold text-slate-900">
                                {log.referenceNumber}
                              </div>
                            </td>
                            <td className="p-2">
                              <div className="font-semibold text-slate-900">
                                {wh?.name || "Gudang"}
                              </div>
                              <div className="text-[9px] text-slate-500">{wh?.city}</div>
                            </td>
                            <td className="p-2">
                              <div className="font-semibold text-slate-900">{log.productName}</div>
                              <div className="font-mono text-[9px] text-slate-500">{log.sku}</div>
                            </td>
                            <td className="p-2 text-center">
                              <span className="inline-block px-1.5 py-0.5 rounded text-[9px] font-semibold bg-slate-100 text-slate-800">
                                {getMovementLabel(log.type)}
                              </span>
                            </td>
                            <td className="p-2 text-right font-mono font-bold">
                              <span className={isPositive ? "text-emerald-700" : "text-rose-600"}>
                                {isPositive
                                  ? `+${formatNumber(log.qtyChanged)}`
                                  : formatNumber(log.qtyChanged)}
                              </span>
                            </td>
                            <td className="p-2 text-right font-mono text-[9px]">
                              <span>{formatNumber(log.qtyBefore)}</span>
                              <span className="text-slate-400 mx-1">→</span>
                              <strong className="text-slate-900">
                                {formatNumber(log.qtyAfter)}
                              </strong>
                            </td>
                            <td className="p-2 text-right font-semibold text-slate-700">
                              {estVal > 0 ? formatCurrency(estVal) : "-"}
                            </td>
                            <td className="p-2">
                              <div className="font-semibold text-slate-800">{log.operatorName}</div>
                              <div className="text-[8px] text-slate-500 italic">
                                {log.notes || "-"}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-[10px]">
                        <td colSpan={5} className="p-2 text-right">
                          PERUBAHAN BERSIH ({movAnalytics.totalLogs} MUTASI):
                        </td>
                        <td className="p-2 text-right font-mono text-emerald-800">
                          {movAnalytics.netFlow >= 0
                            ? `+${formatNumber(movAnalytics.netFlow)}`
                            : formatNumber(movAnalytics.netFlow)}
                        </td>
                        <td className="p-2 text-right text-slate-600 text-[9px]">
                          +{formatNumber(movAnalytics.totalInbound)} / -
                          {formatNumber(movAnalytics.totalOutbound)}
                        </td>
                        <td className="p-2 text-right text-sky-800">
                          {movAnalytics.turnoverValuation > 0
                            ? formatCurrency(movAnalytics.turnoverValuation)
                            : "-"}
                        </td>
                        <td className="p-2"></td>
                      </tr>
                    </tfoot>
                  </table>
                )}
              </div>

              {activeRowCount > 100 && (
                <div className="mt-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-medium">
                  Pratinjau layar menampilkan 100 baris pertama untuk menjaga kecepatan tampilan. Berkas <strong>.pdf</strong> &amp; <strong>.csv</strong> hasil unduhan memuat seluruh <strong>{formatNumber(activeRowCount)}</strong> baris secara lengkap multi-halaman.
                </div>
              )}

              {/* Notes */}
              <div className="text-[9px] text-slate-500 italic mt-2">
                * Catatan: {customNotes}
              </div>
            </div>

            {/* Official 3-Signatories Block */}
            <div className="mt-8 pt-4 border-t border-slate-200">
              <div className="grid grid-cols-3 gap-6 text-center text-[10px]">
                <div className="border border-slate-200 rounded-lg p-2.5">
                  <div className="text-slate-500 mb-10">Dibuat Oleh (Admin Logistik):</div>
                  <div className="font-bold text-slate-900 border-t border-dashed border-slate-300 pt-1">
                    ( {signerPrepared} )
                  </div>
                </div>

                <div className="border border-slate-200 rounded-lg p-2.5">
                  <div className="text-slate-500 mb-10">Diperiksa (Kepala Gudang):</div>
                  <div className="font-bold text-slate-900 border-t border-dashed border-slate-300 pt-1">
                    ( {signerVerified} )
                  </div>
                </div>

                <div className="border border-slate-200 rounded-lg p-2.5">
                  <div className="text-slate-500 mb-10">Disetujui (Manajer Operasional):</div>
                  <div className="font-bold text-slate-900 border-t border-dashed border-slate-300 pt-1">
                    ( {signerApproved} )
                  </div>
                </div>
              </div>

              <div className="mt-4 text-center text-[9px] text-slate-400">
                Dokumen ini digenerate secara otomatis oleh sistem Islamicity Logistics Hub (ERP & WMS Cerdas).
                Berlaku sah tanpa tanda tangan basah bila disertai verifikasi sistem.
              </div>
            </div>
          </div>
        </div>

        {/* Modal Bottom Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="text-slate-500 dark:text-slate-400">
            Total Data Dokumen:{" "}
            <strong className="text-slate-900 dark:text-white">
              {formatNumber(activeRowCount)}
            </strong>{" "}
            baris data siap diekspor ke PDF A4 ({orientation})
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 font-semibold transition-colors"
            >
              Tutup
            </button>
            <button
              onClick={handlePrintPDF}
              className="flex items-center gap-1.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-semibold px-3.5 py-2 rounded-xl shadow-xs transition-all"
            >
              <Printer className="h-4 w-4" />
              <span>Dialog Cetak</span>
            </button>
            <button
              onClick={handleDownloadPDF}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded-xl shadow-sm transition-all"
            >
              <FileDown className="h-4 w-4" />
              <span>Unduh PDF Resmi (.pdf)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
