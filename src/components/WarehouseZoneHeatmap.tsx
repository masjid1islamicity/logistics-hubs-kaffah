import React, { useEffect, useMemo, useState } from "react";
import { Product, StockMovementLog, StockTransfer, Warehouse } from "../types";
import {
  buildWarehouseHeatmapData,
  HeatmapViewMode,
  PickingLaneSegment,
  RackBinSlot,
  ZoneHeatmapCell,
} from "../utils/warehouseHeatmapUtils";
import { formatCurrency, formatNumber } from "../utils/formatters";
import {
  Activity,
  AlertTriangle,
  ArrowDownUp,
  Filter,
  Flame,
  Forklift,
  Grid2x2,
  Layers,
  Package,
  RotateCcw,
  Truck,
} from "lucide-react";

interface WarehouseZoneHeatmapProps {
  warehouse: Warehouse;
  products: Product[];
  logs: StockMovementLog[];
  transfers: StockTransfer[];
  activeZoneFilterLabel: string | null;
  onFilterTableByZone: (zoneLabel: string | null, productIds: string[] | null) => void;
}

interface HeatStyle {
  surface: string;
  bar: string;
  text: string;
  tierLabel: string;
}

function getHeatStyle(score: number, mode: HeatmapViewMode): HeatStyle {
  if (score >= 82) {
    return {
      surface:
        "bg-rose-50/90 dark:bg-rose-950/35 border-rose-300 dark:border-rose-800/80 hover:border-rose-400 dark:hover:border-rose-600",
      bar: "bg-rose-500",
      text: "text-rose-700 dark:text-rose-300",
      tierLabel:
        mode === "CAPACITY" ? "Kritis Penuh" : mode === "TRAFFIC" ? "Trafik Puncak" : "Bottleneck Tinggi",
    };
  }
  if (score >= 65) {
    return {
      surface:
        "bg-amber-50/85 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800/75 hover:border-amber-400 dark:hover:border-amber-600",
      bar: "bg-amber-500",
      text: "text-amber-700 dark:text-amber-300",
      tierLabel: mode === "CAPACITY" ? "Padat" : mode === "TRAFFIC" ? "Lorong Sibuk" : "Waspada",
    };
  }
  if (score >= 40) {
    return {
      surface:
        "bg-teal-50/80 dark:bg-teal-950/25 border-teal-200 dark:border-teal-800/70 hover:border-teal-400 dark:hover:border-teal-600",
      bar: "bg-teal-500",
      text: "text-teal-700 dark:text-teal-300",
      tierLabel: mode === "CAPACITY" ? "Optimal" : mode === "TRAFFIC" ? "Moderat" : "Terkendali",
    };
  }
  return {
    surface:
      "bg-emerald-50/80 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/70 hover:border-emerald-400 dark:hover:border-emerald-600",
    bar: "bg-emerald-500",
    text: "text-emerald-700 dark:text-emerald-300",
    tierLabel: mode === "CAPACITY" ? "Longgar" : mode === "TRAFFIC" ? "Lancar" : "Aman",
  };
}

function getBinHeatBg(score: number): string {
  if (score >= 82) {
    return "bg-rose-500/20 dark:bg-rose-500/30 border-rose-400/70 dark:border-rose-600 text-rose-900 dark:text-rose-100";
  }
  if (score >= 65) {
    return "bg-amber-500/20 dark:bg-amber-500/30 border-amber-400/70 dark:border-amber-600 text-amber-900 dark:text-amber-100";
  }
  if (score >= 40) {
    return "bg-teal-500/15 dark:bg-teal-500/25 border-teal-400/60 dark:border-teal-700 text-teal-900 dark:text-teal-100";
  }
  return "bg-emerald-500/15 dark:bg-emerald-500/20 border-emerald-300/70 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100";
}

export const WarehouseZoneHeatmap: React.FC<WarehouseZoneHeatmapProps> = ({
  warehouse,
  products,
  logs,
  transfers,
  activeZoneFilterLabel,
  onFilterTableByZone,
}) => {
  const [viewMode, setViewMode] = useState<HeatmapViewMode>("CAPACITY");
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [hoveredBin, setHoveredBin] = useState<{ zoneCode: string; bin: RackBinSlot } | null>(null);
  const [selectedBinId, setSelectedBinId] = useState<string | null>(null);

  const heatmap = useMemo(
    () => buildWarehouseHeatmapData({ warehouse, products, logs, transfers }),
    [warehouse, products, logs, transfers]
  );

  // Reset or auto-select the hottest zone when switching warehouses
  useEffect(() => {
    const defaultZone =
      heatmap.summary.hottestPickingZone || heatmap.zones[0] || null;
    setSelectedZoneId(defaultZone ? defaultZone.id : null);
    setSelectedBinId(null);
    setHoveredBin(null);
  }, [warehouse.id, heatmap.summary.hottestPickingZone, heatmap.zones]);

  const selectedZone: ZoneHeatmapCell | null = useMemo(() => {
    return (
      heatmap.zones.find((z) => z.id === selectedZoneId) ||
      heatmap.zones[0] ||
      null
    );
  }, [heatmap.zones, selectedZoneId]);

  const selectedLane: PickingLaneSegment | null = useMemo(() => {
    if (!selectedZone) return null;
    return heatmap.lanes.find((l) => l.zoneId === selectedZone.id) || null;
  }, [heatmap.lanes, selectedZone]);

  const selectedBin: RackBinSlot | null = useMemo(() => {
    if (!selectedZone || !selectedBinId) return null;
    return selectedZone.rackBins.find((b) => b.id === selectedBinId) || null;
  }, [selectedZone, selectedBinId]);

  const getActiveZoneScore = (zone: ZoneHeatmapCell): number => {
    if (viewMode === "CAPACITY") return zone.utilizationPct;
    if (viewMode === "TRAFFIC") return zone.trafficScore;
    return zone.bottleneckScore;
  };

  const getActiveBinScore = (bin: RackBinSlot): number => {
    if (viewMode === "CAPACITY") return bin.occupancyPct;
    if (viewMode === "TRAFFIC") return bin.trafficScore;
    return Math.round(bin.occupancyPct * 0.52 + bin.trafficScore * 0.48);
  };

  const targetFilterLabel = selectedZone
    ? selectedBin && selectedBin.productIds.length > 0
      ? `${selectedZone.label} · ${selectedBin.label}`
      : selectedZone.label
    : null;

  const isZoneTableFiltered =
    targetFilterLabel !== null && activeZoneFilterLabel === targetFilterLabel;

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
      {/* Header & Mode Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <Grid2x2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Peta Panas Zonasi & Lorong Picking: {warehouse.name}
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {warehouse.code} · {warehouse.city} · Luas {formatNumber(warehouse.capacitySqM)} m² · Kapasitas {formatNumber(warehouse.maxPallets)} Pallet
          </p>
        </div>

        {/* Interactive Mode Switcher */}
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label="Mode Visualisasi Heatmap"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "CAPACITY"}
              onClick={() => setViewMode("CAPACITY")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                viewMode === "CAPACITY"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Layers className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Utilisasi Kapasitas</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "TRAFFIC"}
              onClick={() => setViewMode("TRAFFIC")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                viewMode === "TRAFFIC"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Flame className="h-3.5 w-3.5 text-amber-500" />
              <span>Trafik Picking</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "BOTTLENECK"}
              onClick={() => setViewMode("BOTTLENECK")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                viewMode === "BOTTLENECK"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
              <span>Risiko Bottleneck</span>
            </button>
          </div>
        </div>
      </div>

      {/* Summary KPI Telemetry Strip (clean hairline grid, no nested card clutter) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Rata-Rata Utilisasi Zona
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {heatmap.summary.avgUtilizationPct}%
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              / {warehouse.currentOccupancyPercent}% target hub
            </span>
          </div>
        </div>

        <div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Beban Pallet Terpakai
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {formatNumber(heatmap.summary.totalPalletsUsed)}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              / {formatNumber(heatmap.summary.maxPallets)} Pallet
            </span>
          </div>
        </div>

        <div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Lorong Picking Tersibuk
          </div>
          <div className="mt-1 flex items-baseline gap-2 min-w-0">
            <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {heatmap.summary.hottestPickingZone?.label || "-"}
            </span>
            {heatmap.summary.hottestPickingZone && (
              <span className="text-xs font-mono tabular-nums font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                {heatmap.summary.hottestPickingZone.trafficScore}/100
              </span>
            )}
          </div>
        </div>

        <div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Titik Bottleneck Terdeteksi
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={`text-xl font-bold font-mono tabular-nums ${
                heatmap.summary.bottleneckCount > 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {heatmap.summary.bottleneckCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              dari {heatmap.zones.length} zona aktif
            </span>
          </div>
        </div>
      </div>

      {/* Color Scale Legend & Hover Readout */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-slate-600 dark:text-slate-400">
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            Skala Intensitas:
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-emerald-500 inline-block" />
            <span>&lt;40% {viewMode === "CAPACITY" ? "Longgar" : "Lancar"}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-teal-500 inline-block" />
            <span>40–64% {viewMode === "CAPACITY" ? "Optimal" : "Moderat"}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-amber-500 inline-block" />
            <span>65–81% {viewMode === "CAPACITY" ? "Padat" : "Sibuk"}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-rose-500 inline-block" />
            <span>&ge;82% {viewMode === "CAPACITY" ? "Kritis Penuh" : "Puncak"}</span>
          </span>
        </div>

        <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
          {hoveredBin ? (
            <span className="text-slate-800 dark:text-slate-200 font-semibold">
              {hoveredBin.zoneCode} · {hoveredBin.bin.label}: Okupansi {hoveredBin.bin.occupancyPct}% · Trafik {hoveredBin.bin.trafficScore}/100 ({hoveredBin.bin.skuCount} SKU)
            </span>
          ) : (
            <span>Klik zona atau rak bin untuk detail &amp; filter stok</span>
          )}
        </div>
      </div>

      {/* Main Floorplan Blueprint + Side Zone Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* 2D Warehouse Floorplan Grid (8 Cols) */}
        <div className="xl:col-span-8 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
          {/* Staging Area & Loading Dock */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                <Truck className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  Staging Dock &amp; Pintu Muat (Inbound / Outbound)
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
                  {heatmap.stagingMetrics.activeInboundCount} Inbound · {heatmap.stagingMetrics.activeOutboundCount} Outbound · {formatNumber(heatmap.stagingMetrics.stagedUnits)} Unit di Jalur
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tekanan Dock
                </div>
                <div className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {heatmap.stagingMetrics.dockPressurePct}%
                </div>
              </div>
              <div className="w-20 bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    heatmap.stagingMetrics.dockPressurePct >= 80
                      ? "bg-rose-500"
                      : heatmap.stagingMetrics.dockPressurePct >= 60
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                  }`}
                  style={{ width: `${heatmap.stagingMetrics.dockPressurePct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Main Forklift Cross-Aisle Spine */}
          <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 border border-dashed border-slate-300 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-300">
            <div className="flex items-center gap-2 font-semibold">
              <Forklift className="h-3.5 w-3.5 text-slate-600 dark:text-slate-400" />
              <span>Koridor Distribusi Utama (Main Cross-Aisle Forklift)</span>
            </div>
            <div className="flex items-center gap-2 font-mono tabular-nums text-slate-600 dark:text-slate-400">
              <ArrowDownUp className="h-3.5 w-3.5" />
              <span>{heatmap.summary.totalPickingMovements} mutasi tercatat</span>
            </div>
          </div>

          {/* Zone Cells + Picking Lane Corridors */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {heatmap.zones.map((zone, idx) => {
              const score = getActiveZoneScore(zone);
              const style = getHeatStyle(score, viewMode);
              const lane = heatmap.lanes[idx];
              const laneStyle = getHeatStyle(lane.laneTrafficScore, "TRAFFIC");
              const isSelected = selectedZone?.id === zone.id;

              return (
                <div
                  key={zone.id}
                  onClick={() => {
                    setSelectedZoneId(zone.id);
                    setSelectedBinId(null);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedZoneId(zone.id);
                      setSelectedBinId(null);
                    }
                  }}
                  className={`cursor-pointer rounded-xl border p-4 transition-all space-y-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                    style.surface
                  } ${
                    isSelected
                      ? "ring-2 ring-emerald-600 dark:ring-emerald-400"
                      : ""
                  }`}
                >
                  {/* Picking Lane Strip Attached to This Zone */}
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-900/10 dark:border-white/10 text-[11px]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Activity className={`h-3.5 w-3.5 shrink-0 ${laneStyle.text}`} />
                      <span className="font-mono font-bold text-slate-700 dark:text-slate-200 shrink-0">
                        {lane.laneCode}
                      </span>
                      <span className="text-slate-600 dark:text-slate-300 truncate">
                        {lane.name}
                      </span>
                    </div>
                    <span className={`font-mono tabular-nums font-bold shrink-0 ${laneStyle.text}`}>
                      {lane.hourlyPicksEst} pick/jam
                    </span>
                  </div>

                  {/* Zone Identity & Dominant Metric */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {zone.zoneCode} · {zone.areaSqM} m²
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug mt-0.5">
                        {zone.label}
                      </h3>
                    </div>

                    <div className="text-right shrink-0">
                      <div className={`text-lg font-bold font-mono tabular-nums leading-none ${style.text}`}>
                        {score}%
                      </div>
                      <div className={`text-[11px] font-semibold mt-1 ${style.text}`}>
                        {style.tierLabel}
                      </div>
                    </div>
                  </div>

                  {/* Progress Heat Bar */}
                  <div className="w-full h-1.5 rounded-full bg-white/80 dark:bg-slate-900/80 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${style.bar}`}
                      style={{ width: `${score}%` }}
                    />
                  </div>

                  {/* 4 Sub-Rack Bin Heatmap Slots */}
                  <div className="grid grid-cols-4 gap-1.5 pt-1">
                    {zone.rackBins.map((bin) => {
                      const binScore = getActiveBinScore(bin);
                      const isBinSelected = selectedBinId === bin.id;
                      return (
                        <button
                          key={bin.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedZoneId(zone.id);
                            setSelectedBinId(bin.id === selectedBinId ? null : bin.id);
                          }}
                          onMouseEnter={() => setHoveredBin({ zoneCode: zone.zoneCode, bin })}
                          onMouseLeave={() => setHoveredBin(null)}
                          className={`rounded-md border px-2 py-1.5 text-center transition-transform hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${getBinHeatBg(
                            binScore
                          )} ${
                            isBinSelected
                              ? "ring-2 ring-slate-900 dark:ring-white"
                              : ""
                          }`}
                          title={`${bin.label}: Okupansi ${bin.occupancyPct}%, Trafik ${bin.trafficScore}/100`}
                        >
                          <div className="text-[10px] font-mono font-bold leading-none">
                            {bin.code}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums font-semibold mt-1 leading-none">
                            {binScore}%
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Zone Footer Specs */}
                  <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                    <span>
                      {zone.palletsUsed}/{zone.palletsCapacity} Pallet
                    </span>
                    <span>
                      {zone.skuCount} SKU · {formatNumber(zone.stockUnits)} Unit
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Zone & Lane Inspector Panel (4 Cols) */}
        <div className="xl:col-span-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          {selectedZone ? (
            <>
              <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  Inspektor Zona · {selectedZone.zoneCode}
                  {selectedLane ? ` / ${selectedLane.laneCode}` : ""}
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                  {selectedZone.label}
                </h3>
                {selectedBin && (
                  <div className="mt-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    Fokus Bin: {selectedBin.label} ({selectedBin.skuCount} SKU · {formatNumber(selectedBin.stockUnits)} unit)
                  </div>
                )}
              </div>

              {/* Zone Quantitative Telemetry */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="py-1">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Okupansi Ruang
                  </div>
                  <div className="font-bold font-mono tabular-nums text-sm text-slate-900 dark:text-white mt-0.5">
                    {selectedZone.utilizationPct}% ({selectedZone.palletsUsed}/{selectedZone.palletsCapacity} Pal)
                  </div>
                </div>

                <div className="py-1">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Indeks Trafik Picking
                  </div>
                  <div className="font-bold font-mono tabular-nums text-sm text-slate-900 dark:text-white mt-0.5">
                    {selectedZone.trafficScore}/100 ({selectedLane?.hourlyPicksEst || 0} pick/jam)
                  </div>
                </div>

                <div className="py-1">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Total Nilai Aset Zona
                  </div>
                  <div className="font-bold font-mono tabular-nums text-sm text-emerald-700 dark:text-emerald-400 mt-0.5">
                    {formatCurrency(selectedZone.valuation)}
                  </div>
                </div>

                <div className="py-1">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Stok Menipis di Zona
                  </div>
                  <div
                    className={`font-bold font-mono tabular-nums text-sm mt-0.5 ${
                      selectedZone.lowStockCount > 0
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-slate-900 dark:text-white"
                    }`}
                  >
                    {selectedZone.lowStockCount} SKU
                  </div>
                </div>
              </div>

              {/* Top Stored / Fast-Moving SKUs in Zone */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Package className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Barang Prioritas di Zona Ini</span>
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {selectedZone.topProducts.length} SKU
                  </span>
                </div>

                {selectedZone.topProducts.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                    Belum ada SKU yang dipetakan ke zona ini.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {(selectedBin && selectedBin.productIds.length > 0
                      ? selectedZone.topProducts.filter((tp) =>
                          selectedBin.productIds.includes(tp.product.id)
                        )
                      : selectedZone.topProducts.slice(0, 4)
                    ).map((item) => (
                      <div key={item.product.id} className="py-2 flex items-start justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white truncate">
                            {item.product.name}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                            {item.product.sku} · {item.rack}
                          </div>
                        </div>
                        <div className="text-right shrink-0 font-mono tabular-nums">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {formatNumber(item.stockQty)} {item.product.unit}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {item.pickingEvents} mutasi
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Operational Recommendation */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Rekomendasi Penataan &amp; Slotting
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {selectedZone.recommendation}
                </p>
              </div>

              {/* Action Controls Wired to Stock Table */}
              <div className="pt-2 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (isZoneTableFiltered) {
                      onFilterTableByZone(null, null);
                    } else {
                      const ids =
                        selectedBin && selectedBin.productIds.length > 0
                          ? selectedBin.productIds
                          : selectedZone.productIds;
                      const label = selectedBin
                        ? `${selectedZone.label} · ${selectedBin.label}`
                        : selectedZone.label;
                      onFilterTableByZone(label, ids);
                    }
                  }}
                  className={`w-full px-4 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 ${
                    isZoneTableFiltered
                      ? "bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700"
                      : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm"
                  }`}
                >
                  {isZoneTableFiltered ? (
                    <>
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Tampilkan Semua Zona di Tabel</span>
                    </>
                  ) : (
                    <>
                      <Filter className="h-3.5 w-3.5" />
                      <span>Filter Tabel ke Zona Ini</span>
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              Pilih zona pada peta lantai gudang untuk melihat metrik detail.
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
