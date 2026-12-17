import React, { useState } from "react";
import { useLogistics } from "../context/LogisticsContext";
import { formatCurrency, formatNumber, getTransferStatusBadge, getOpnameStatusBadge, getCategoryLabel } from "../utils/formatters";
import { LowStockAlertBanner } from "./LowStockAlertBanner";
import { DashboardCharts } from "./DashboardCharts";
import { ThresholdManagerModal } from "./ThresholdManagerModal";
import { computeSDGAnalytics } from "../utils/sdgAnalytics";
import {
  Boxes,
  Building2,
  ArrowLeftRight,
  ClipboardCheck,
  AlertTriangle,
  TrendingUp,
  Truck,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  SlidersHorizontal,
  Plus,
  Globe,
} from "lucide-react";

interface DashboardViewProps {
  onNavigate?: (tab: any) => void;
  onNavigateToTab?: (tab: string) => void;
  onOpenTransferModal?: () => void;
  onOpenNewTransfer?: () => void;
  onOpenOpnameModal?: () => void;
  onOpenNewOpname?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigate,
  onNavigateToTab,
  onOpenTransferModal,
  onOpenNewTransfer,
  onOpenOpnameModal,
  onOpenNewOpname,
}) => {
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
    setActiveWarehouseId,
    adjustProductStock,
  } = useLogistics();

  const handleNavigate = (tab: string) => {
    if (onNavigate) onNavigate(tab as any);
    else if (onNavigateToTab) onNavigateToTab(tab);
  };

  const handleOpenTransfer = () => {
    if (onOpenTransferModal) onOpenTransferModal();
    else if (onOpenNewTransfer) onOpenNewTransfer();
  };

  const handleOpenOpname = () => {
    if (onOpenOpnameModal) onOpenOpnameModal();
    else if (onOpenNewOpname) onOpenNewOpname();
  };

  // Total valuation calculation
  const totalValuation = products.reduce((acc, p) => {
    const totalQty = activeWarehouseId === "ALL"
      ? Object.values(p.stocks).reduce<number>((sum, q) => sum + Number(q), 0)
      : p.stocks[activeWarehouseId] || 0;
    return acc + totalQty * p.unitCost;
  }, 0);

  const totalPhysicalUnits = products.reduce((acc, p) => {
    const totalQty = activeWarehouseId === "ALL"
      ? Object.values(p.stocks).reduce<number>((sum, q) => sum + Number(q), 0)
      : p.stocks[activeWarehouseId] || 0;
    return acc + totalQty;
  }, 0);

  const [showThresholdModal, setShowThresholdModal] = useState(false);

  const lowStockItems = products.filter((p) => {
    const stock = activeWarehouseId === "ALL"
      ? Object.values(p.stocks).reduce<number>((sum, q) => sum + Number(q), 0)
      : p.stocks[activeWarehouseId] || 0;
    return stock <= p.minStockAlert;
  });

  const totalDeficitUnits = lowStockItems.reduce((acc, p) => {
    const stock = activeWarehouseId === "ALL"
      ? Object.values(p.stocks).reduce<number>((sum, q) => sum + Number(q), 0)
      : p.stocks[activeWarehouseId] || 0;
    return acc + Math.max(0, p.minStockAlert - stock);
  }, 0);

  const activeTransfers = transfers.filter((t) => t.status === "IN_TRANSIT" || t.status === "READY_FOR_DISPATCH");
  const pendingOpnames = opnames.filter((o) => o.status === "IN_PROGRESS" || o.status === "PENDING_REVIEW");

  const averageOccupancy = Math.round(
    warehouses.reduce((acc, w) => acc + w.currentOccupancyPercent, 0) / (warehouses.length || 1)
  );

  const sdgSummary = React.useMemo(
    () =>
      computeSDGAnalytics({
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
      }),
    [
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
    ]
  );

  const keyDashboardPillars = sdgSummary.goalScores.filter((g) =>
    ["SDG_2", "SDG_4", "SDG_12", "SDG_13"].includes(g.goalId)
  );

  return (
    <div className="space-y-6">
      {/* Top Welcome / Context Bar */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 rounded-2xl p-6 text-white shadow-md border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-semibold">
              Live Cloud ERP & WMS
            </span>
            <span className="text-xs text-slate-300">
              {new Date().toLocaleDateString("id-ID", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Pusat Komando Logistik Islamicity Hub
          </h1>
          <p className="text-sm text-slate-300 mt-1 max-w-2xl">
            {activeWarehouseId === "ALL"
              ? `Mengelola ${warehouses.length} fasilitas gudang fisik terdistribusi, transfer Surat Jalan aktif, dan monitoring stok opname real-time.`
              : `Menampilkan data khusus: ${warehouses.find((w) => w.id === activeWarehouseId)?.name}.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleOpenTransfer}
            className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-xs shadow-md transition-all"
          >
            <ArrowLeftRight className="h-4 w-4" />
            <span>Transfer Stok Baru</span>
          </button>

          <button
            onClick={handleOpenOpname}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-4 py-2 rounded-xl text-xs shadow-md transition-all"
          >
            <ClipboardCheck className="h-4 w-4" />
            <span>Audit Stok Opname</span>
          </button>
        </div>
      </div>

      {/* Automated Early Warning System: Low Stock Alert Banner */}
      <LowStockAlertBanner
        products={products}
        warehouses={warehouses}
        activeWarehouseId={activeWarehouseId}
        onNavigateToTab={handleNavigate}
        onOpenNewTransferWithProduct={(_prodId, _srcWh, _tgtWh) => {
          handleOpenTransfer();
        }}
        onQuickRestockStock={(prodId, whId, qty, refNo, notes) => {
          adjustProductStock(prodId, whId, qty, "INBOUND_PURCHASE", refNo, notes, "Admin Gudang (Alert)");
        }}
        onOpenThresholdManager={() => setShowThresholdModal(true)}
      />

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Valuasi Aset Stok */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Valuasi Stok
            </span>
            <div className="h-9 w-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {formatCurrency(totalValuation)}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
              <span>{formatNumber(totalPhysicalUnits)} unit fisik tersimpan</span>
            </p>
          </div>
        </div>

        {/* Card 2: Multi-Gudang Fisik */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Gudang & Kapasitas
            </span>
            <div className="h-9 w-9 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Building2 className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {warehouses.length} Gudang Fisik
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                <div
                  className={`h-full rounded-full ${averageOccupancy > 80 ? "bg-rose-500" : averageOccupancy > 60 ? "bg-amber-500" : "bg-emerald-500"}`}
                  style={{ width: `${averageOccupancy}%` }}
                />
              </div>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {averageOccupancy}% Rata-rata
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Transfer Antar-Gudang Aktif */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Transfer Sedang Jalan
            </span>
            <div className="h-9 w-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Truck className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              {activeTransfers.length} Surat Jalan
              {activeTransfers.length > 0 && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300">
                  Aktif
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {transfers.filter((t) => t.status === "DELIVERED_COMPLETED").length} pengiriman berhasil diselesaikan
            </p>
          </div>
        </div>

        {/* Card 4: Peringatan Stok Menipis & Ambang Batas */}
        <div
          onClick={() => setShowThresholdModal(true)}
          className={`bg-white dark:bg-slate-900 border rounded-2xl p-5 shadow-sm cursor-pointer transition-all hover:shadow-md ${
            lowStockItems.length > 0
              ? "border-rose-300 dark:border-rose-900 hover:border-rose-500 dark:hover:border-rose-600 ring-2 ring-rose-500/10"
              : "border-slate-200 dark:border-slate-800 hover:border-emerald-400"
          }`}
          title="Klik untuk membuka Konfigurasi Ambang Batas Stok"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <span>Alert Stok Menipis</span>
              {lowStockItems.length > 0 && <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping"></span>}
            </span>
            <div className={`h-9 w-9 rounded-xl flex items-center justify-center ${lowStockItems.length > 0 ? "bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 animate-pulse" : "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"}`}>
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              {lowStockItems.length} SKU
              {lowStockItems.length > 0 && (
                <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300">
                  Perlu Restock
                </span>
              )}
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mt-1">
              <span>
                {lowStockItems.length > 0
                  ? `Defisit: -${formatNumber(totalDeficitUnits)} unit`
                  : "Semua SKU aman"}
              </span>
              <span className="text-indigo-600 dark:text-indigo-400 font-semibold flex items-center gap-0.5 text-[11px] hover:underline">
                <SlidersHorizontal className="h-3 w-3" />
                Atur Ambang Batas
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Real-Time Logistics Data Visualizations (Recharts) */}
      <DashboardCharts
        products={products}
        warehouses={warehouses}
        logs={logs}
        transfers={transfers}
        activeWarehouseId={activeWarehouseId}
        onNavigate={handleNavigate}
      />

      {/* Multi-Warehouse Stock Matrix (Visual Table of Physical Warehouses) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Boxes className="h-5 w-5 text-emerald-500" />
              Matriks Stok Multi-Gudang Fisik Terintegrasi
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Live komparasi stok fisik per lokasi gudang & deteksi otomatis kebutuhan transfer antar-gudang.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleNavigate("inventory")}
              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 flex items-center gap-1"
            >
              <span>Lihat Semua ({products.length} SKU)</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto mt-4">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                <th className="py-3 px-3">Kode SKU & Nama Barang</th>
                <th className="py-3 px-3">Kategori</th>
                <th className="py-3 px-3">Satuan</th>
                {warehouses.map((wh) => (
                  <th key={wh.id} className="py-3 px-3 text-center whitespace-nowrap">
                    <div className="font-semibold text-slate-900 dark:text-white">{wh.name}</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">{wh.city}</div>
                  </th>
                ))}
                <th className="py-3 px-3 text-right font-bold text-slate-900 dark:text-white">Total Fisik</th>
                <th className="py-3 px-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {products.slice(0, 7).map((prod) => {
                const totalStock = Object.values(prod.stocks).reduce<number>((a, b) => a + Number(b), 0);
                const isLow = totalStock <= prod.minStockAlert;

                return (
                  <tr key={prod.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-3 max-w-xs">
                      <div className="font-bold text-slate-900 dark:text-white truncate" title={prod.name}>
                        {prod.name}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        <span className="font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-[10px]">
                          {prod.sku}
                        </span>
                        {prod.isHalalCertified && (
                          <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5 text-[10px] font-semibold">
                            <ShieldCheck className="h-3 w-3" /> Halal
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="text-[11px] text-slate-600 dark:text-slate-300">
                        {getCategoryLabel(prod.category)}
                      </span>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-slate-500 dark:text-slate-400 font-medium">
                      {prod.unit}
                    </td>

                    {warehouses.map((wh) => {
                      const qty = prod.stocks[wh.id] || 0;
                      return (
                        <td key={wh.id} className="py-3 px-3 text-center font-mono">
                          <span
                            className={`inline-block px-2 py-1 rounded-md text-xs font-semibold ${
                              qty === 0
                                ? "bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500"
                                : qty < 10
                                ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200/50"
                                : "bg-slate-100/70 text-slate-800 dark:bg-slate-800/80 dark:text-slate-200"
                            }`}
                          >
                            {formatNumber(qty)}
                          </span>
                        </td>
                      );
                    })}

                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                      {formatNumber(totalStock)}
                    </td>

                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      {isLow ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                          Menipis (Min {prod.minStockAlert})
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                          Aman
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ringkasan Dampak SDGs & Keberlanjutan Logistik */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Globe className="h-5 w-5 text-emerald-500" />
              Kontribusi SDGs & Keberlanjutan Logistik
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Skor kematangan SDGs {sdgSummary.overallScore}% · {formatNumber(sdgSummary.totalBeneficiaries)} penerima manfaat · {formatNumber(sdgSummary.totalWasteReducedKg)} kg susut dicegah · {formatNumber(sdgSummary.totalCo2SavedKg)} kg CO2e dihemat
            </p>
          </div>

          <button
            onClick={() => handleNavigate("sdgs")}
            className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>Buka Pusat SDGs</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          {keyDashboardPillars.map((pillar) => (
            <div
              key={pillar.goalId}
              onClick={() => handleNavigate("sdgs")}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-700 cursor-pointer transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {pillar.code} · {pillar.titleId}
                </span>
                <span className="text-sm font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  {pillar.score}%
                </span>
              </div>

              <div className="mt-2.5 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${pillar.score}%`, backgroundColor: pillar.colorHex }}
                />
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 truncate">
                {pillar.primaryMetricText}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Two Column Section: Active Transfers & Recent Opnames / Movements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Column 1: Active Inter-Warehouse Transfers (Surat Jalan) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <ArrowLeftRight className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    Transfer Antar-Gudang Terkini
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Monitoring Surat Jalan (DO) & status armada ekspedisi
                  </p>
                </div>
              </div>

              <button
                onClick={() => handleNavigate("transfers")}
                className="text-xs font-semibold text-amber-600 hover:text-amber-700 dark:text-amber-400 flex items-center gap-1"
              >
                <span>Buka Transfer</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {transfers.slice(0, 3).map((trf) => {
                const source = warehouses.find((w) => w.id === trf.sourceWarehouseId);
                const target = warehouses.find((w) => w.id === trf.targetWarehouseId);
                const statusBadge = getTransferStatusBadge(trf.status);

                return (
                  <div
                    key={trf.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 hover:border-amber-300 dark:hover:border-amber-700/50 transition-all"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                          {trf.suratJalanNumber}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400">
                          ({trf.transferNumber})
                        </span>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusBadge.color}`}>
                        {statusBadge.label}
                      </span>
                    </div>

                    {/* Route Source -> Target */}
                    <div className="mt-2.5 flex items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {source?.name || "Gudang Asal"}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {target?.name || "Gudang Tujuan"}
                      </span>
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-200/60 dark:border-slate-700/50 pt-2">
                      <span>
                        🚚 Sopir: <strong className="text-slate-700 dark:text-slate-300">{trf.driverName}</strong> ({trf.vehiclePlate})
                      </span>
                      <span>{trf.items.length} jenis item</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Column 2: Active Stock Opnames & Quick Actions */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <ClipboardCheck className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    Audit Stok Opname Terkini
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Pemeriksaan fisik vs catatan WMS & rekonsiliasi selisih
                  </p>
                </div>
              </div>

              <button
                onClick={() => handleNavigate("opname")}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 flex items-center gap-1"
              >
                <span>Buka Opname</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {opnames.slice(0, 2).map((op) => {
                const wh = warehouses.find((w) => w.id === op.warehouseId);
                const statusBadge = getOpnameStatusBadge(op.status);

                return (
                  <div
                    key={op.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 hover:border-blue-300 dark:hover:border-blue-700/50 transition-all"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                        {op.sessionNumber}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusBadge.color}`}>
                        {statusBadge.label}
                      </span>
                    </div>

                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 mt-1">
                      {op.title}
                    </h4>

                    <div className="mt-2 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                      <span>📍 Lokasi: <strong>{wh?.name}</strong></span>
                      <span>📅 {op.auditDate}</span>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-[11px] bg-slate-100 dark:bg-slate-800/80 p-2 rounded-lg">
                      <span>Item Diperiksa: <strong>{op.totalItemsAudited} SKU</strong></span>
                      <span className={op.totalDiscrepancies > 0 ? "text-rose-600 dark:text-rose-400 font-bold" : "text-emerald-600 dark:text-emerald-400 font-bold"}>
                        {op.totalDiscrepancies > 0 ? `⚠️ ${op.totalDiscrepancies} Selisih Fisik` : "✓ 100% Akurat"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* AI Banner */}
          <div className="mt-4 p-3.5 rounded-xl bg-gradient-to-r from-teal-900/30 to-emerald-900/30 border border-teal-700/40 text-teal-900 dark:text-teal-200 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-5 w-5 text-teal-400 shrink-0" />
              <div>
                <div className="text-xs font-bold">Asisten Virtual Cerdas (Gemini 4)</div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  Konsultasi stok, buat draf transfer, analisis selisih opname, dan ekspor laporan langsung via AI.
                </div>
              </div>
            </div>
            <button
              onClick={() => handleNavigate("ai_advisor")}
              className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3 py-1.5 rounded-lg shadow-sm whitespace-nowrap"
            >
              Buka Asisten
            </button>
          </div>
        </div>
      </div>

      {/* Threshold Configuration & Low Stock Management Modal */}
      <ThresholdManagerModal
        isOpen={showThresholdModal}
        onClose={() => setShowThresholdModal(false)}
        onNavigateToTab={handleNavigate}
      />
    </div>
  );
};
