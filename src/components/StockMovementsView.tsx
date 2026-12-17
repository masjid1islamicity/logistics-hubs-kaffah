import React, { useState, useMemo } from "react";
import { useLogistics } from "../context/LogisticsContext";
import { StockMovementLog, MovementType } from "../types";
import { formatNumber, getMovementLabel } from "../utils/formatters";
import {
  exportStockMovementsToCSV,
  generateStockMovementsReportHTML,
  printOrSavePDF,
} from "../utils/exportUtils";
import { exportStockMovementsPDF } from "../utils/pdfReportUtils";
import {
  History,
  Search,
  Filter,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowLeftRight,
  ClipboardCheck,
  Building2,
  FileSpreadsheet,
  Download,
  FileText,
  Printer,
  Sparkles,
  ChevronDown,
  CheckCircle2,
  FileDown,
} from "lucide-react";
import { LogisticsReportModal } from "./LogisticsReportModal";

export const StockMovementsView: React.FC = () => {
  const { movementLogs, warehouses, products } = useLogistics();

  const [search, setSearch] = useState("");
  const [selectedWh, setSelectedWh] = useState("ALL");
  const [selectedType, setSelectedType] = useState("ALL");
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [csvToast, setCsvToast] = useState<string | null>(null);

  const filteredLogs = useMemo(() => {
    return movementLogs.filter((log) => {
      const matchSearch =
        log.productName.toLowerCase().includes(search.toLowerCase()) ||
        log.sku.toLowerCase().includes(search.toLowerCase()) ||
        log.referenceNumber.toLowerCase().includes(search.toLowerCase()) ||
        log.operatorName.toLowerCase().includes(search.toLowerCase());

      const matchWh = selectedWh === "ALL" || log.warehouseId === selectedWh;
      const matchType = selectedType === "ALL" || log.type === selectedType;

      return matchSearch && matchWh && matchType;
    });
  }, [movementLogs, search, selectedWh, selectedType]);

  // Live KPI Summary
  const kpis = useMemo(() => {
    let inbound = 0;
    let outbound = 0;

    filteredLogs.forEach((m) => {
      if (m.qtyChanged > 0) {
        inbound += m.qtyChanged;
      } else {
        outbound += Math.abs(m.qtyChanged);
      }
    });

    return {
      totalLogs: filteredLogs.length,
      totalInbound: inbound,
      totalOutbound: outbound,
      netFlow: inbound - outbound,
    };
  }, [filteredLogs]);

  const activeWhObj = warehouses.find((w) => w.id === selectedWh);
  const activeWhName = activeWhObj ? activeWhObj.name : "Semua Gudang";

  const getMovementIcon = (type: MovementType) => {
    switch (type) {
      case "TRANSFER_IN":
      case "INBOUND_PURCHASE":
      case "INBOUND_DONATION":
        return <ArrowDownLeft className="h-4 w-4 text-emerald-500" />;
      case "TRANSFER_OUT":
      case "OUTBOUND_DISTRIBUTION":
      case "OUTBOUND_DISPOSAL":
      case "DAMAGED_WRITE_OFF":
        return <ArrowUpRight className="h-4 w-4 text-rose-500" />;
      case "STOCK_OPNAME_ADJUSTMENT":
      case "OPNAME_ADJUSTMENT":
        return <ClipboardCheck className="h-4 w-4 text-blue-500" />;
      default:
        return <ArrowLeftRight className="h-4 w-4 text-amber-500" />;
    }
  };

  const handleQuickCSV = (scope: "filtered" | "all") => {
    const targetLogs = scope === "filtered" ? filteredLogs : movementLogs;
    const dateStr = new Date().toISOString().split("T")[0];
    const filename = `Mutasi_Stok_${activeWhName.replace(/\s+/g, "_")}_${scope === "filtered" ? "Filter" : "Lengkap"}_${dateStr}.csv`;

    exportStockMovementsToCSV(
      targetLogs,
      warehouses,
      {
        filename,
        activeWhName,
        filterSummary:
          scope === "filtered"
            ? `Hasil Filter (${filteredLogs.length} Mutasi) - Gudang: ${activeWhName} | Tipe: ${selectedType}`
            : `Seluruh Riwayat Mutasi (${movementLogs.length} Log)`,
      },
      products
    );

    setCsvToast(
      `Berkas CSV mutasi stok (${targetLogs.length} transaksi) berhasil diunduh untuk audit & analisis offline.`
    );
    setTimeout(() => setCsvToast(null), 4000);
    setShowExportMenu(false);
  };

  const handleQuickPDF = (scope: "filtered" | "all") => {
    const targetLogs = scope === "filtered" ? filteredLogs : movementLogs;
    const filterSummary =
      scope === "filtered"
        ? `Gudang: ${activeWhName} | Tipe: ${
            selectedType === "ALL" ? "Semua" : getMovementLabel(selectedType)
          }${search ? ` | Cari: "${search}"` : ""}`
        : `Seluruh Riwayat Mutasi (${movementLogs.length} Log)`;

    const filename = exportStockMovementsPDF(
      targetLogs,
      warehouses,
      {
        filterSummary,
        activeWhName,
        includeTypeBreakdown: true,
      },
      products
    );

    setCsvToast(
      `Laporan PDF Kartu Mutasi "${filename}" (${targetLogs.length} log) berhasil dibuat dan diunduh.`
    );
    setTimeout(() => setCsvToast(null), 4500);
    setShowExportMenu(false);
  };

  const handleQuickPrint = () => {
    const html = generateStockMovementsReportHTML(filteredLogs, warehouses, {
      filterSummary: `Gudang: ${activeWhName} | Tipe: ${selectedType === "ALL" ? "Semua" : getMovementLabel(selectedType)} ${search ? `| Cari: "${search}"` : ""}`,
      activeWhName,
    });
    printOrSavePDF(html);
    setShowExportMenu(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <History className="h-6 w-6 text-amber-500" />
            Kartu Mutasi & Riwayat Audit Trail
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Rekam jejak setiap pergerakan fisik barang, transfer masuk/keluar, dan penyesuaian otomatis.
          </p>
        </div>

        {/* Action Buttons & Prominent Download PDF / CSV Buttons */}
        <div className="flex flex-wrap items-center gap-2 relative">
          <button
            onClick={() => handleQuickPDF("filtered")}
            className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-sm transition-all"
            title="Unduh Laporan Kartu Mutasi & Audit Trail berformat PDF resmi (.pdf)"
          >
            <FileDown className="h-4 w-4" />
            <span>Unduh PDF</span>
          </button>

          <div className="relative inline-flex items-center shadow-sm rounded-xl">
            <button
              onClick={() => handleQuickCSV("filtered")}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 rounded-l-xl transition-all"
              title="Unduh log mutasi saat ini langsung ke CSV (Excel / Spreadsheet)"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Unduh CSV</span>
            </button>
            <button
              onClick={() => setShowExportMenu(!showExportMenu)}
              className="bg-emerald-700 hover:bg-emerald-600 active:bg-emerald-800 text-white text-xs px-2 py-2 rounded-r-xl border-l border-emerald-500/60 transition-all"
              title="Pilihan ekspor CSV dan laporan PDF"
            >
              <ChevronDown className="h-4 w-4" />
            </button>

            {showExportMenu && (
              <div className="absolute right-0 top-full mt-2 w-76 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-2 z-50 text-xs space-y-1 animate-fade-in">
                <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-700/60 mb-1 flex items-center justify-between">
                  <span>Laporan Resmi Mutasi</span>
                  <span className="text-emerald-600 font-mono">
                    {filteredLogs.length} / {movementLogs.length} Log
                  </span>
                </div>

                <div className="pt-0.5 pb-0.5 px-2 text-[10px] font-semibold text-slate-400 uppercase">
                  Laporan PDF Resmi (.pdf)
                </div>

                <button
                  onClick={() => handleQuickPDF("filtered")}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-indigo-50/70 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/60 text-indigo-900 dark:text-indigo-300 text-left transition-colors font-medium border border-indigo-200/60 dark:border-indigo-800/60"
                >
                  <FileDown className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <div>
                    <div className="font-bold flex items-center gap-1">
                      <span>Unduh PDF Mutasi (Hasil Filter)</span>
                      <span className="text-[10px] bg-indigo-200 dark:bg-indigo-800 px-1.5 py-0.2 rounded-full font-mono">{filteredLogs.length}</span>
                    </div>
                    <div className="text-[10px] text-indigo-600 dark:text-indigo-400">
                      Kop resmi, KPI arus stok, ringkasan tipe &amp; audit trail A4
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => handleQuickPDF("all")}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-left transition-colors"
                >
                  <FileDown className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                  <div>
                    <div className="font-semibold flex items-center gap-1">
                      <span>Unduh PDF Mutasi (Seluruh Riwayat)</span>
                      <span className="text-[10px] bg-slate-200 dark:bg-slate-700 px-1.5 py-0.2 rounded-full font-mono">{movementLogs.length}</span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Seluruh {movementLogs.length} log mutasi lengkap dalam berkas .pdf
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setShowExportMenu(false);
                    setShowReportModal(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-left transition-colors"
                >
                  <FileText className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <div>
                    <div className="font-semibold flex items-center gap-1.5">
                      <span>Pratinjau &amp; Kustomisasi PDF</span>
                      <Sparkles className="h-3 w-3 text-indigo-500" />
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Atur orientasi, penandatangan &amp; pratinjau dokumen
                    </div>
                  </div>
                </button>

                <button
                  onClick={handleQuickPrint}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-sky-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 hover:text-sky-700 text-left transition-colors"
                >
                  <Printer className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                  <div>
                    <div className="font-semibold">Cetak via Dialog Browser</div>
                    <div className="text-[10px] text-slate-400">Buka langsung dialog cetak dokumen</div>
                  </div>
                </button>

                <div className="border-t border-slate-100 dark:border-slate-700/60 my-1"></div>

                <div className="pt-0.5 pb-0.5 px-2 text-[10px] font-semibold text-slate-400 uppercase">
                  Format Spreadsheet / CSV
                </div>

                <button
                  onClick={() => handleQuickCSV("filtered")}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-emerald-50/70 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-left transition-colors font-medium border border-emerald-200/60 dark:border-emerald-800/60"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600 shrink-0" />
                  <div>
                    <div className="font-bold flex items-center gap-1">
                      <span>Unduh CSV (Hasil Filter Saat Ini)</span>
                      <span className="text-[10px] bg-emerald-200 dark:bg-emerald-800 px-1.5 py-0.2 rounded-full font-mono">{filteredLogs.length}</span>
                    </div>
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                      {filteredLogs.length} mutasi sesuai kriteria pencarian
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => handleQuickCSV("all")}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-left transition-colors"
                >
                  <Download className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                  <div>
                    <div className="font-semibold flex items-center gap-1">
                      <span>Unduh CSV (Seluruh Riwayat Mutasi)</span>
                      <span className="text-[10px] bg-slate-200 dark:bg-slate-700 px-1.5 py-0.2 rounded-full font-mono">{movementLogs.length}</span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Semua {movementLogs.length} riwayat log lengkap
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* KPI Cards Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 rounded-2xl shadow-xs">
          <div className="text-[10px] font-bold text-slate-400 uppercase">
            Total Transaksi
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
            {formatNumber(kpis.totalLogs)}{" "}
            <span className="text-xs font-normal text-slate-400">Mutasi</span>
          </div>
        </div>

        <div className="bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/50 p-3.5 rounded-2xl shadow-xs">
          <div className="text-[10px] font-bold text-emerald-800 dark:text-emerald-400 uppercase">
            Barang Masuk (Inbound)
          </div>
          <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
            +{formatNumber(kpis.totalInbound)}{" "}
            <span className="text-xs font-normal text-emerald-700/60 dark:text-emerald-500">Unit</span>
          </div>
        </div>

        <div className="bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/50 p-3.5 rounded-2xl shadow-xs">
          <div className="text-[10px] font-bold text-rose-800 dark:text-rose-400 uppercase">
            Barang Keluar (Outbound)
          </div>
          <div className="text-xl font-bold text-rose-600 dark:text-rose-400 mt-0.5">
            -{formatNumber(kpis.totalOutbound)}{" "}
            <span className="text-xs font-normal text-rose-700/60 dark:text-rose-500">Unit</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 rounded-2xl shadow-xs">
          <div className="text-[10px] font-bold text-slate-400 uppercase">
            Perubahan Bersih (Net)
          </div>
          <div className="text-xl font-bold mt-0.5">
            <span
              className={
                kpis.netFlow >= 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400"
              }
            >
              {kpis.netFlow >= 0 ? `+${formatNumber(kpis.netFlow)}` : formatNumber(kpis.netFlow)}
            </span>{" "}
            <span className="text-xs font-normal text-slate-400">Unit</span>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari SKU, No Ref, atau Operator..."
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <select
            value={selectedWh}
            onChange={(e) => setSelectedWh(e.target.value)}
            className="bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-1.5 text-slate-900 dark:text-white font-medium"
          >
            <option value="ALL">Semua Gudang</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>

          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-1.5 text-slate-900 dark:text-white font-medium"
          >
            <option value="ALL">Semua Tipe Mutasi</option>
            <option value="TRANSFER_OUT">Transfer Keluar</option>
            <option value="TRANSFER_IN">Transfer Masuk</option>
            <option value="INBOUND_PURCHASE">Penerimaan Pembelian</option>
            <option value="INBOUND_DONATION">Inbound Donasi / Masuk</option>
            <option value="OUTBOUND_DISTRIBUTION">Penyaluran Keluar</option>
            <option value="OUTBOUND_DISPOSAL">Pemusnahan / Kadaluarsa</option>
            <option value="STOCK_OPNAME_ADJUSTMENT">Penyesuaian Opname</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="text-slate-500 dark:text-slate-400 font-mono">
            Total: <strong>{filteredLogs.length}</strong> Riwayat
          </div>

          <button
            onClick={() => handleQuickPDF("filtered")}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-semibold rounded-lg border border-indigo-200/80 dark:border-indigo-800/80 transition-colors shadow-2xs active:scale-95"
            title="Unduh laporan PDF mutasi stok sesuai filter saat ini"
          >
            <FileDown className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>Unduh PDF</span>
          </button>

          <button
            onClick={() => handleQuickCSV("filtered")}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 font-semibold rounded-lg border border-emerald-200/80 dark:border-emerald-800/80 transition-colors shadow-2xs active:scale-95"
            title="Unduh log mutasi saat ini langsung ke CSV untuk audit eksternal"
          >
            <Download className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Unduh CSV</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                <th className="py-3 px-4">Waktu & Ref</th>
                <th className="py-3 px-3">Gudang</th>
                <th className="py-3 px-3">Barang & SKU</th>
                <th className="py-3 px-3">Tipe Mutasi</th>
                <th className="py-3 px-3 text-right">Perubahan Qty</th>
                <th className="py-3 px-3 text-right">Stok Sebelum → Sesudah</th>
                <th className="py-3 px-3">Operator & Catatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredLogs.map((log) => {
                const wh = warehouses.find((w) => w.id === log.warehouseId);
                const isPositive = log.qtyChanged > 0;

                return (
                  <tr key={log.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {log.timestamp}
                      </div>
                      <div className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                        {log.referenceNumber}
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5 text-slate-400" />
                        <span>{wh?.name || "Gudang"}</span>
                      </div>
                      <div className="text-[10px] text-slate-400">{wh?.city}</div>
                    </td>

                    <td className="py-3 px-3 max-w-xs">
                      <div className="font-bold text-slate-900 dark:text-white">{log.productName}</div>
                      <div className="font-mono text-[10px] text-slate-400">{log.sku}</div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium">
                        {getMovementIcon(log.type)}
                        <span>{getMovementLabel(log.type)}</span>
                      </span>
                    </td>

                    <td className="py-3 px-3 text-right font-mono font-bold whitespace-nowrap">
                      <span
                        className={
                          isPositive
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }
                      >
                        {isPositive ? `+${formatNumber(log.qtyChanged)}` : formatNumber(log.qtyChanged)}
                      </span>
                    </td>

                    <td className="py-3 px-3 text-right font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      <span>{formatNumber(log.qtyBefore)}</span>
                      <span className="mx-1.5 text-slate-400">→</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {formatNumber(log.qtyAfter)}
                      </span>
                    </td>

                    <td className="py-3 px-3 text-slate-600 dark:text-slate-400">
                      <div className="font-medium text-slate-800 dark:text-slate-200">
                        {log.operatorName}
                      </div>
                      <div className="text-[11px] italic text-slate-500">{log.notes || "-"}</div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Official Logistics Movement & Audit Trail Report Modal */}
      <LogisticsReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        reportType="movements"
        allProducts={products}
        filteredMovements={filteredLogs}
        allMovements={movementLogs}
        warehouses={warehouses}
        movementFilterInfo={{
          warehouseId: selectedWh,
          type: selectedType,
          search,
        }}
      />

      {/* Floating CSV Download Notification */}
      {csvToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 bg-slate-900 text-white dark:bg-white dark:text-slate-900 px-4 py-3 rounded-xl shadow-2xl border border-emerald-500/50 text-xs animate-fade-in max-w-md">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
          <span className="font-medium flex-1">{csvToast}</span>
          <button
            onClick={() => setCsvToast(null)}
            className="text-slate-400 hover:text-white dark:hover:text-slate-900 transition-colors ml-1 font-bold text-sm"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
};

