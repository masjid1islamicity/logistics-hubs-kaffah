import React, { useState, useMemo } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Product,
  ProductCategory,
  Warehouse,
  StockMovementLog,
  StockTransfer,
} from "../types";
import { formatCurrency, formatNumber, getCategoryLabel } from "../utils/formatters";
import {
  buildInventoryTurnoverSeries,
  buildDailyTransferVolumeSeries,
  TransferVolumeMetric,
  TransferStatusFilter,
} from "../utils/chartDataUtils";
import {
  RefreshCw,
  BarChart3,
  PieChart as PieIcon,
  Truck,
  ArrowRight,
  TrendingUp,
  TrendingDown,
} from "lucide-react";

interface DashboardChartsProps {
  products: Product[];
  warehouses: Warehouse[];
  logs: StockMovementLog[];
  transfers: StockTransfer[];
  activeWarehouseId: string;
  onNavigate?: (tab: string) => void;
}

const WAREHOUSE_COLORS: Record<string, string> = {
  "wh-01": "#10b981",
  "wh-02": "#0ea5e9",
  "wh-03": "#f59e0b",
  "wh-04": "#8b5cf6",
};

const CATEGORY_COLORS = [
  "#10b981",
  "#0ea5e9",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#64748b",
];

type TurnoverRange = "7D" | "14D" | "30D" | "60D";
type TurnoverMode = "VALUE_RATIO" | "UNITS_DIO";
type TransferRange = "7D" | "14D" | "30D";

export const DashboardCharts: React.FC<DashboardChartsProps> = ({
  products,
  warehouses,
  logs,
  transfers,
  activeWarehouseId,
  onNavigate,
}) => {
  // Chart 1: Inventory Turnover Controls
  const [turnoverRange, setTurnoverRange] = useState<TurnoverRange>("14D");
  const [turnoverMode, setTurnoverMode] = useState<TurnoverMode>("VALUE_RATIO");
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | "ALL">("ALL");
  const [hiddenTurnoverSeries, setHiddenTurnoverSeries] = useState<Record<string, boolean>>({});

  // Chart 2: Daily Transfer Volumes Controls
  const [transferRange, setTransferRange] = useState<TransferRange>("14D");
  const [transferMetric, setTransferMetric] = useState<TransferVolumeMetric>("UNITS");
  const [transferStatusFilter, setTransferStatusFilter] = useState<TransferStatusFilter>("ALL");
  const [hiddenTransferSeries, setHiddenTransferSeries] = useState<Record<string, boolean>>({});

  // Chart 3: Warehouse Valuation View Mode
  const [chartViewMode, setChartViewMode] = useState<"VALUATION" | "CAPACITY">("VALUATION");

  const activeWarehouseName =
    activeWarehouseId === "ALL"
      ? "Seluruh Gudang Terdistribusi"
      : warehouses.find((w) => w.id === activeWarehouseId)?.name || "Gudang Terpilih";

  // 1. Inventory Turnover Time-Series
  const turnoverData = useMemo(() => {
    const daysCount =
      turnoverRange === "7D"
        ? 7
        : turnoverRange === "14D"
        ? 14
        : turnoverRange === "30D"
        ? 30
        : 60;

    return buildInventoryTurnoverSeries({
      products,
      logs,
      activeWarehouseId,
      daysCount,
      categoryFilter,
    });
  }, [products, logs, activeWarehouseId, turnoverRange, categoryFilter]);

  // 2. Daily Transfer Volume Time-Series
  const transferVolumeData = useMemo(() => {
    const daysCount = transferRange === "7D" ? 7 : transferRange === "14D" ? 14 : 30;
    return buildDailyTransferVolumeSeries({
      transfers,
      products,
      activeWarehouseId,
      daysCount,
      metric: transferMetric,
      statusFilter: transferStatusFilter,
      warehouseCount: warehouses.length,
    });
  }, [
    transfers,
    products,
    activeWarehouseId,
    transferRange,
    transferMetric,
    transferStatusFilter,
    warehouses.length,
  ]);

  // 3. Warehouse Valuation & Units
  const warehouseValuationData = useMemo(() => {
    return warehouses.map((wh) => {
      let totalValue = 0;
      let totalUnits = 0;
      let skuCount = 0;

      products.forEach((prod) => {
        const qty = prod.stocks[wh.id] || 0;
        if (qty > 0) {
          totalUnits += qty;
          totalValue += qty * prod.unitCost;
          skuCount++;
        }
      });

      return {
        id: wh.id,
        code: wh.code,
        name: wh.name,
        shortName: wh.name.replace("Gudang ", "").replace("Depot ", "").replace("Hub ", ""),
        city: wh.city,
        type: wh.type,
        totalValue,
        formattedValue: formatCurrency(totalValue),
        totalUnits,
        skuCount,
        maxPallets: wh.maxPallets,
        occupancyPercent: wh.currentOccupancyPercent,
        color: WAREHOUSE_COLORS[wh.id] || "#10b981",
      };
    });
  }, [products, warehouses]);

  // 4. Category Distribution
  const categoryDistributionData = useMemo(() => {
    const map = new Map<string, { category: string; value: number; units: number }>();

    products.forEach((prod) => {
      const stock =
        activeWarehouseId === "ALL"
          ? Object.values(prod.stocks).reduce<number>((s, q) => s + Number(q || 0), 0)
          : prod.stocks[activeWarehouseId] || 0;

      if (stock > 0) {
        const cat = prod.category;
        const current = map.get(cat) || { category: cat, value: 0, units: 0 };
        current.value += stock * prod.unitCost;
        current.units += stock;
        map.set(cat, current);
      }
    });

    return Array.from(map.values())
      .map((item, index) => ({
        name: getCategoryLabel(item.category as ProductCategory),
        category: item.category,
        value: item.value,
        units: item.units,
        formattedValue: formatCurrency(item.value),
        color: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
      }))
      .sort((a, b) => b.value - a.value);
  }, [products, activeWarehouseId]);

  const totalConsolidatedValuation = useMemo(() => {
    return warehouseValuationData.reduce((acc, curr) => acc + curr.totalValue, 0);
  }, [warehouseValuationData]);

  const toggleTurnoverSeries = (key: string) => {
    setHiddenTurnoverSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleTransferSeries = (key: string) => {
    setHiddenTransferSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Custom Tooltip: Inventory Turnover
  const TurnoverTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    const pt = payload[0].payload;
    return (
      <div className="bg-slate-900/95 text-white p-3.5 rounded-xl border border-slate-700/80 shadow-2xl text-xs backdrop-blur-md min-w-[240px]">
        <div className="flex items-center justify-between border-b border-slate-700/80 pb-1.5 mb-2">
          <span className="font-bold text-slate-100">{pt.date}</span>
          <span className="text-[10px] font-mono tabular-nums text-slate-400">
            {pt.fullDate} {pt.hasLiveData ? "· Log Aktual" : "· Tren Historis"}
          </span>
        </div>
        <div className="space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-300">Rasio Turnover (3-Hari):</span>
            <span className="font-mono tabular-nums font-bold text-emerald-400">
              {pt.rollingTurnoverRatio.toFixed(2)}x / thn
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-300">Rasio Harian (Spot):</span>
            <span className="font-mono tabular-nums font-semibold text-slate-200">
              {pt.turnoverRatio.toFixed(2)}x
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-300">Umur Stok (DIO):</span>
            <span className="font-mono tabular-nums font-semibold text-amber-300">
              {pt.dioDays} hari
            </span>
          </div>
          <div className="border-t border-slate-800 pt-1.5 mt-1.5 space-y-1">
            <div className="flex items-center justify-between gap-4">
              <span className="text-rose-300">Konsumsi / Keluar:</span>
              <span className="font-mono tabular-nums font-bold text-white">
                {formatCurrency(pt.outboundValue)} ({formatNumber(pt.outboundUnits)} unit)
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-sky-300">Penambahan / Masuk:</span>
              <span className="font-mono tabular-nums font-bold text-white">
                {formatCurrency(pt.inboundValue)} ({formatNumber(pt.inboundUnits)} unit)
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-400">Rata-rata Nilai Stok:</span>
              <span className="font-mono tabular-nums text-slate-300">
                {formatCurrency(pt.avgInventoryValue)}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Custom Tooltip: Daily Transfer Volumes
  const TransferVolumeTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    const pt = payload[0].payload;
    const suffix =
      transferMetric === "UNITS"
        ? "unit"
        : transferMetric === "VALUE"
        ? "Jt Rp"
        : "DO";

    return (
      <div className="bg-slate-900/95 text-white p-3.5 rounded-xl border border-slate-700/80 shadow-2xl text-xs backdrop-blur-md min-w-[240px]">
        <div className="flex items-center justify-between border-b border-slate-700/80 pb-1.5 mb-2">
          <span className="font-bold text-slate-100">{pt.date}</span>
          <span className="text-[10px] font-mono tabular-nums text-slate-400">
            {pt.fullDate} {pt.hasLiveData ? "· Data Aktual" : "· Tren Historis"}
          </span>
        </div>
        <div className="space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between gap-4">
            <span className="text-emerald-300">Selesai Diterima:</span>
            <span className="font-mono tabular-nums font-bold text-white">
              {formatNumber(pt.completed)} {suffix}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-amber-300">Dalam Perjalanan:</span>
            <span className="font-mono tabular-nums font-bold text-white">
              {formatNumber(pt.inTransit)} {suffix}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-sky-300">Siap Kirim / Draft:</span>
            <span className="font-mono tabular-nums font-bold text-white">
              {formatNumber(pt.scheduled)} {suffix}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 border-t border-slate-800 pt-1.5 mt-1">
            <span className="text-slate-300">Rata-rata 3 Hari:</span>
            <span className="font-mono tabular-nums font-semibold text-indigo-300">
              {formatNumber(pt.movingAvg)} {suffix}
            </span>
          </div>
          <div className="border-t border-slate-800 pt-1.5 mt-1 space-y-0.5 text-[10px] text-slate-400">
            <div className="flex items-center justify-between">
              <span>Total Unit Fisik:</span>
              <span className="font-mono tabular-nums text-slate-200">
                {formatNumber(pt.totalUnits)} unit ({pt.totalDocs} Surat Jalan)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Estimasi Nilai Muatan:</span>
              <span className="font-mono tabular-nums text-emerald-400 font-semibold">
                {formatCurrency(pt.totalValue)}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Custom Tooltip: Warehouse Valuation
  const CustomValuationTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    const data = payload[0].payload;
    return (
      <div className="bg-slate-900/95 text-white p-3.5 rounded-xl border border-slate-700/80 shadow-2xl text-xs backdrop-blur-md min-w-[220px]">
        <div className="font-bold text-white border-b border-slate-700/80 pb-1.5 mb-2">
          <div>{data.name}</div>
          <div className="text-[10px] text-slate-400 font-normal mt-0.5">
            {data.city} · Kode {data.code}
          </div>
        </div>
        <div className="space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="text-slate-300">Total Valuasi Stok:</span>
            <span className="font-bold text-emerald-400 font-mono tabular-nums">
              {data.formattedValue}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-300">Total Kuantitas Fisik:</span>
            <span className="font-bold text-white font-mono tabular-nums">
              {formatNumber(data.totalUnits)} unit
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-300">Varian SKU Tersimpan:</span>
            <span className="font-bold text-sky-400 font-mono tabular-nums">
              {data.skuCount} SKU
            </span>
          </div>
          <div className="flex items-center justify-between border-t border-slate-800 pt-1 mt-1">
            <span className="text-slate-400">Okupansi Gudang:</span>
            <span className="font-bold text-amber-400 font-mono tabular-nums">
              {data.occupancyPercent}%
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* 1. Inventory Turnover Trend Chart */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm">
        {/* Header & Interactive Controls */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <RefreshCw className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                  Tren Perputaran Persediaan (Inventory Turnover)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeWarehouseName} · Rasio perputaran stok tahunan terhadap nilai keluar &amp; penambahan barang
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Category Filter */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as ProductCategory | "ALL")}
              aria-label="Filter kategori perputaran inventaris"
              className="bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <option value="ALL">Semua Kategori</option>
              <option value="SEMBAKO_PANGAN">Sembako &amp; Pangan Halal</option>
              <option value="ALQURAN_LITERATUR">Al-Qur&apos;an &amp; Literatur</option>
              <option value="PERLENGKAPAN_IBADAH">Perlengkapan Ibadah</option>
              <option value="LOGISTIK_BANTUAN_MEDIS">Bantuan Darurat &amp; Medis</option>
              <option value="KEBERSIHAN_FASILITAS">Kebersihan &amp; Sarana</option>
              <option value="PERLENGKAPAN_UMUM">Perlengkapan Umum / Aset</option>
            </select>

            {/* Metric View Toggle */}
            <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex items-center gap-1 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setTurnoverMode("VALUE_RATIO")}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  turnoverMode === "VALUE_RATIO"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Nilai &amp; Rasio (x)
              </button>
              <button
                type="button"
                onClick={() => setTurnoverMode("UNITS_DIO")}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  turnoverMode === "UNITS_DIO"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Unit &amp; Umur Stok
              </button>
            </div>

            {/* Timeframe Selector */}
            <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex items-center gap-1 border border-slate-200 dark:border-slate-700">
              {(["7D", "14D", "30D", "60D"] as const).map((range) => (
                <button
                  key={range}
                  type="button"
                  onClick={() => setTurnoverRange(range)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    turnoverRange === range
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {range === "7D" ? "7H" : range === "14D" ? "14H" : range === "30D" ? "30H" : "60H"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Clean Unboxed KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-4 border-b border-slate-100 dark:border-slate-800/80">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Rasio Turnover Tahunan
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {turnoverData.summary.annualizedTurnoverRate.toFixed(2)}x
              </span>
              <span
                className={`inline-flex items-center gap-0.5 text-xs font-mono tabular-nums font-semibold ${
                  turnoverData.summary.trendDeltaPct >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {turnoverData.summary.trendDeltaPct >= 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {turnoverData.summary.trendDeltaPct >= 0 ? "+" : ""}
                {turnoverData.summary.trendDeltaPct}%
              </span>
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Rata-rata Umur Stok (DIO)
            </div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {turnoverData.summary.avgDIO}{" "}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">hari</span>
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Konsumsi Periode ({turnoverRange})
            </div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {turnoverMode === "VALUE_RATIO"
                ? formatCurrency(turnoverData.summary.totalOutboundValue)
                : `${formatNumber(turnoverData.summary.totalOutboundUnits)} unit`}
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Valuasi Stok Terfilter
            </div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-sky-600 dark:text-sky-400">
              {formatCurrency(turnoverData.summary.currentStockValuation)}
            </div>
          </div>
        </div>

        {/* Interactive Series Visibility Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 pb-1 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => toggleTurnoverSeries("outbound")}
              className={`flex items-center gap-1.5 font-medium transition-opacity whitespace-nowrap shrink-0 ${
                hiddenTurnoverSeries.outbound ? "opacity-40 line-through" : "opacity-100"
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 shrink-0" />
              <span className="text-slate-700 dark:text-slate-300">
                {turnoverMode === "VALUE_RATIO" ? "Nilai Keluar (IDR)" : "Unit Keluar"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleTurnoverSeries("inbound")}
              className={`flex items-center gap-1.5 font-medium transition-opacity whitespace-nowrap shrink-0 ${
                hiddenTurnoverSeries.inbound ? "opacity-40 line-through" : "opacity-100"
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-sm bg-sky-500 shrink-0" />
              <span className="text-slate-700 dark:text-slate-300">
                {turnoverMode === "VALUE_RATIO" ? "Nilai Masuk (IDR)" : "Unit Masuk"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleTurnoverSeries("rate")}
              className={`flex items-center gap-1.5 font-medium transition-opacity whitespace-nowrap shrink-0 ${
                hiddenTurnoverSeries.rate ? "opacity-40 line-through" : "opacity-100"
              }`}
            >
              <span className="w-3 h-0.5 bg-emerald-500 shrink-0" />
              <span className="text-slate-700 dark:text-slate-300">
                {turnoverMode === "VALUE_RATIO" ? "Rasio Turnover (3H)" : "Umur Stok DIO (Hari)"}
              </span>
            </button>
          </div>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate("movements")}
              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>Buka Kartu Mutasi</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Recharts ComposedChart: Area + Line */}
        <div className="h-72 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={turnoverData.series}
              margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
            >
              <defs>
                <linearGradient id="turnoverOutboundGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="turnoverInboundGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.0} />
                </linearGradient>
              </defs>

              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
              />

              <XAxis
                dataKey="date"
                stroke="currentColor"
                className="text-slate-400 text-[10px]"
                tickLine={false}
                axisLine={{ stroke: "#94a3b8", opacity: 0.3 }}
                minTickGap={16}
              />

              <YAxis
                yAxisId="left"
                stroke="currentColor"
                className="text-slate-400 text-[10px] font-mono"
                tickLine={false}
                axisLine={{ stroke: "#94a3b8", opacity: 0.3 }}
                tickFormatter={(val) =>
                  turnoverMode === "VALUE_RATIO"
                    ? val >= 1_000_000
                      ? `${(val / 1_000_000).toFixed(1)}Jt`
                      : `${Math.round(val / 1000)}rb`
                    : formatNumber(val)
                }
              />

              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="currentColor"
                className="text-emerald-500 text-[10px] font-mono"
                tickLine={false}
                axisLine={{ stroke: "#10b981", opacity: 0.25 }}
                tickFormatter={(val) =>
                  turnoverMode === "VALUE_RATIO" ? `${Number(val).toFixed(1)}x` : `${val}h`
                }
              />

              <Tooltip content={<TurnoverTooltip />} />

              {!hiddenTurnoverSeries.rate && turnoverMode === "VALUE_RATIO" && (
                <ReferenceLine
                  yAxisId="right"
                  y={4.5}
                  stroke="#10b981"
                  strokeDasharray="4 4"
                  strokeOpacity={0.45}
                />
              )}

              {!hiddenTurnoverSeries.inbound && (
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey={turnoverMode === "VALUE_RATIO" ? "inboundValue" : "inboundUnits"}
                  name="inbound"
                  stroke="#0ea5e9"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#turnoverInboundGrad)"
                />
              )}

              {!hiddenTurnoverSeries.outbound && (
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey={turnoverMode === "VALUE_RATIO" ? "outboundValue" : "outboundUnits"}
                  name="outbound"
                  stroke="#f43f5e"
                  strokeWidth={2.2}
                  fillOpacity={1}
                  fill="url(#turnoverOutboundGrad)"
                />
              )}

              {!hiddenTurnoverSeries.rate && (
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey={turnoverMode === "VALUE_RATIO" ? "rollingTurnoverRatio" : "dioDays"}
                  name="rate"
                  stroke="#10b981"
                  strokeWidth={2.5}
                  dot={{ r: 2.5, fill: "#10b981", strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: "#10b981", stroke: "#ffffff", strokeWidth: 2 }}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 2. Daily Transfer Volumes Over Time Chart */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm">
        {/* Header & Interactive Controls */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Truck className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                Volume Transfer Antar-Gudang Harian
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeWarehouseName} · Distribusi volume pengiriman berdasarkan status Surat Jalan &amp; rata-rata bergerak 3 hari
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Status Filter */}
            <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex items-center gap-1 border border-slate-200 dark:border-slate-700">
              {(
                [
                  { id: "ALL", label: "Semua" },
                  { id: "DELIVERED_COMPLETED", label: "Selesai" },
                  { id: "ACTIVE", label: "Berjalan" },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setTransferStatusFilter(st.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    transferStatusFilter === st.id
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {/* Metric Selector */}
            <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex items-center gap-1 border border-slate-200 dark:border-slate-700">
              {(
                [
                  { id: "UNITS", label: "Unit" },
                  { id: "VALUE", label: "Nilai (Jt)" },
                  { id: "DOCS", label: "Surat Jalan" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTransferMetric(m.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    transferMetric === m.id
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Timeframe Selector */}
            <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex items-center gap-1 border border-slate-200 dark:border-slate-700">
              {(["7D", "14D", "30D"] as const).map((range) => (
                <button
                  key={range}
                  type="button"
                  onClick={() => setTransferRange(range)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    transferRange === range
                      ? "bg-amber-500 text-slate-950 shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {range === "7D" ? "7H" : range === "14D" ? "14H" : "30H"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Clean Unboxed KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-4 border-b border-slate-100 dark:border-slate-800/80">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Volume ({transferRange})
            </div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {formatNumber(transferVolumeData.summary.totalUnits)}{" "}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                unit · {transferVolumeData.summary.totalDocs} DO
              </span>
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Estimasi Nilai Mutasi
            </div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatCurrency(transferVolumeData.summary.totalValue)}
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Rata-rata Harian
            </div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {formatNumber(transferVolumeData.summary.avgDailyVolume)}{" "}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                {transferMetric === "UNITS"
                  ? "unit / hari"
                  : transferMetric === "VALUE"
                  ? "Jt Rp / hari"
                  : "DO / hari"}
              </span>
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Puncak Harian &amp; Penyelesaian
            </div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {formatNumber(transferVolumeData.summary.peakVolume)}{" "}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                pada {transferVolumeData.summary.peakDate} · {transferVolumeData.summary.completionRatePct}% selesai
              </span>
            </div>
          </div>
        </div>

        {/* Interactive Legend Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 pb-1 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => toggleTransferSeries("completed")}
              className={`flex items-center gap-1.5 font-medium transition-opacity whitespace-nowrap shrink-0 ${
                hiddenTransferSeries.completed ? "opacity-40 line-through" : "opacity-100"
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 shrink-0" />
              <span className="text-slate-700 dark:text-slate-300">Selesai Diterima</span>
            </button>

            <button
              type="button"
              onClick={() => toggleTransferSeries("inTransit")}
              className={`flex items-center gap-1.5 font-medium transition-opacity whitespace-nowrap shrink-0 ${
                hiddenTransferSeries.inTransit ? "opacity-40 line-through" : "opacity-100"
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 shrink-0" />
              <span className="text-slate-700 dark:text-slate-300">Dalam Perjalanan</span>
            </button>

            <button
              type="button"
              onClick={() => toggleTransferSeries("scheduled")}
              className={`flex items-center gap-1.5 font-medium transition-opacity whitespace-nowrap shrink-0 ${
                hiddenTransferSeries.scheduled ? "opacity-40 line-through" : "opacity-100"
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-sm bg-sky-500 shrink-0" />
              <span className="text-slate-700 dark:text-slate-300">Siap Kirim / Draft</span>
            </button>

            <button
              type="button"
              onClick={() => toggleTransferSeries("movingAvg")}
              className={`flex items-center gap-1.5 font-medium transition-opacity whitespace-nowrap shrink-0 ${
                hiddenTransferSeries.movingAvg ? "opacity-40 line-through" : "opacity-100"
              }`}
            >
              <span className="w-3 h-0.5 bg-indigo-500 shrink-0" />
              <span className="text-slate-700 dark:text-slate-300">Rata-rata 3 Hari</span>
            </button>
          </div>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate("transfers")}
              className="text-xs font-semibold text-amber-600 hover:text-amber-700 dark:text-amber-400 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>Kelola Transfer</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Recharts Stacked Bar + Moving Average ComposedChart */}
        <div className="h-72 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={transferVolumeData.series}
              margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="currentColor"
                className="text-slate-200 dark:text-slate-800"
              />
              <XAxis
                dataKey="date"
                stroke="currentColor"
                className="text-slate-400 text-[10px]"
                tickLine={false}
                axisLine={{ stroke: "#94a3b8", opacity: 0.3 }}
                minTickGap={14}
              />
              <YAxis
                stroke="currentColor"
                className="text-slate-400 text-[10px] font-mono"
                tickLine={false}
                axisLine={{ stroke: "#94a3b8", opacity: 0.3 }}
                tickFormatter={(val) =>
                  transferMetric === "VALUE" ? `Rp ${val}Jt` : formatNumber(val)
                }
              />
              <Tooltip content={<TransferVolumeTooltip />} />

              {!hiddenTransferSeries.completed && (
                <Bar
                  dataKey="completed"
                  name="Selesai Diterima"
                  stackId="transferVol"
                  fill="#10b981"
                  radius={[0, 0, 0, 0]}
                  maxBarSize={28}
                />
              )}
              {!hiddenTransferSeries.inTransit && (
                <Bar
                  dataKey="inTransit"
                  name="Dalam Perjalanan"
                  stackId="transferVol"
                  fill="#f59e0b"
                  radius={[0, 0, 0, 0]}
                  maxBarSize={28}
                />
              )}
              {!hiddenTransferSeries.scheduled && (
                <Bar
                  dataKey="scheduled"
                  name="Siap Kirim / Draft"
                  stackId="transferVol"
                  fill="#0ea5e9"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              )}
              {!hiddenTransferSeries.movingAvg && (
                <Line
                  type="monotone"
                  dataKey="movingAvg"
                  name="Rata-rata 3 Hari"
                  stroke="#6366f1"
                  strokeWidth={2.2}
                  strokeDasharray="4 4"
                  dot={false}
                  activeDot={{ r: 4, fill: "#6366f1" }}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 3. Warehouse Valuation Comparison & Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Real-Time Valuation per Physical Warehouse (2 cols) */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <BarChart3 className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                    Valuasi &amp; Alokasi Stok Per Fasilitas Gudang
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Komparasi nilai rupiah aset barang dan kapasitas per hub logistik
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setChartViewMode("VALUATION")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    chartViewMode === "VALUATION"
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  Valuasi (IDR)
                </button>
                <button
                  type="button"
                  onClick={() => setChartViewMode("CAPACITY")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    chartViewMode === "CAPACITY"
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  Unit Fisik
                </button>
              </div>
            </div>

            {/* Recharts Bar Chart */}
            <div className="h-64 w-full pt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={warehouseValuationData}
                  margin={{ top: 10, right: 10, left: 10, bottom: 16 }}
                  barSize={38}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="currentColor"
                    className="text-slate-200 dark:text-slate-800"
                  />
                  <XAxis
                    dataKey="shortName"
                    stroke="currentColor"
                    className="text-slate-500 dark:text-slate-400 text-[11px] font-medium"
                    tickLine={false}
                    interval={0}
                  />
                  <YAxis
                    stroke="currentColor"
                    className="text-slate-400 text-[10px] font-mono"
                    tickLine={false}
                    axisLine={{ stroke: "#94a3b8", opacity: 0.3 }}
                    tickFormatter={(val) =>
                      chartViewMode === "VALUATION"
                        ? `Rp ${(val / 1_000_000).toFixed(0)} Jt`
                        : `${formatNumber(val)}`
                    }
                  />
                  <Tooltip content={<CustomValuationTooltip />} />

                  <Bar
                    dataKey={chartViewMode === "VALUATION" ? "totalValue" : "totalUnits"}
                    name={chartViewMode === "VALUATION" ? "Valuasi Stok (IDR)" : "Total Unit Fisik"}
                    radius={[6, 6, 0, 0]}
                  >
                    {warehouseValuationData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Flat Warehouse Summary Grid (no nested card borders) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            {warehouseValuationData.map((wh) => (
              <div key={wh.id} className="text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: wh.color }} />
                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {wh.shortName}
                  </span>
                </div>
                <div className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                  {wh.formattedValue}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {formatNumber(wh.totalUnits)} unit · {wh.skuCount} SKU
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Category Valuation Breakdown (Donut Chart) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="h-8 w-8 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <PieIcon className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                  Komposisi Kategori
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Distribusi proporsi aset logistik
                </p>
              </div>
            </div>

            {/* Donut Chart */}
            <div className="h-52 w-full relative flex items-center justify-center mt-2">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryDistributionData}
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {categoryDistributionData.map((entry, index) => (
                      <Cell key={`cat-cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: any) => [formatCurrency(Number(value)), "Valuasi"]}
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "#334155",
                      borderRadius: "0.75rem",
                      color: "#fff",
                      fontSize: "11px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>

              {/* Center Donut Label */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                <span className="text-[10px] font-semibold text-slate-400">Total Aset</span>
                <span className="text-xs font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                  {formatCurrency(totalConsolidatedValuation)}
                </span>
              </div>
            </div>

            {/* Category Legend List */}
            <div className="space-y-1.5 mt-2 max-h-40 overflow-y-auto pr-1">
              {categoryDistributionData.map((cat, idx) => {
                const percent = Math.round((cat.value / (totalConsolidatedValuation || 1)) * 100);
                return (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-xs p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <div className="flex items-center gap-2 truncate max-w-[165px]">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                      <span className="text-slate-700 dark:text-slate-300 truncate font-medium">
                        {cat.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 font-mono tabular-nums">
                      <span className="text-slate-500 dark:text-slate-400 text-[11px]">{percent}%</span>
                      <span className="font-bold text-slate-900 dark:text-white text-[11px]">
                        {formatCurrency(cat.value)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
