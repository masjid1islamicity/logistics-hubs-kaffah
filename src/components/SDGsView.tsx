import React, { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
} from "recharts";
import {
  Globe,
  Plus,
  FileText,
  Download,
  Leaf,
  Users,
  ShieldCheck,
  TrendingUp,
  Search,
  Trash2,
  X,
  Clock,
  CheckCircle2,
  Minus,
} from "lucide-react";
import { useLogistics } from "../context/LogisticsContext";
import { SDGGoalId, SDGInitiativeStatus } from "../types";
import {
  SDG_GOALS_META,
  computeSDGAnalytics,
  exportSDGImpactCSV,
} from "../utils/sdgAnalytics";
import { exportSDGImpactPDF } from "../utils/pdfReportUtils";
import { formatCurrency, formatNumber } from "../utils/formatters";

const STATUS_LABEL_MAP: Record<SDGInitiativeStatus, string> = {
  PLANNED: "Terjadwal",
  ACTIVE: "Berjalan",
  COMPLETED: "Selesai",
};

const STATUS_STYLE_MAP: Record<SDGInitiativeStatus, string> = {
  PLANNED: "text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60",
  ACTIVE: "text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/50",
  COMPLETED: "text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50",
};

export const SDGsView: React.FC = () => {
  const {
    warehouses,
    products,
    logs,
    transfers,
    opnames,
    suppliers,
    purchaseOrders,
    sdgInitiatives,
    sdgTargets,
    activeWarehouseId,
    addSdgInitiative,
    updateSdgInitiative,
    deleteSdgInitiative,
    updateSdgTarget,
  } = useLogistics();

  const [selectedGoalFilter, setSelectedGoalFilter] = useState<SDGGoalId | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<SDGInitiativeStatus | "ALL">("ALL");
  const [searchText, setSearchText] = useState("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Modal state for creating new initiative
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formGoalId, setFormGoalId] = useState<SDGGoalId>("SDG_2");
  const [formTitle, setFormTitle] = useState("");
  const [formWarehouseId, setFormWarehouseId] = useState<string>(
    activeWarehouseId !== "ALL" ? activeWarehouseId : warehouses[0]?.id || "wh-01"
  );
  const [formDate, setFormDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [formBeneficiaries, setFormBeneficiaries] = useState<string>("150");
  const [formWasteKg, setFormWasteKg] = useState<string>("45");
  const [formCo2Kg, setFormCo2Kg] = useState<string>("60");
  const [formStatus, setFormStatus] = useState<SDGInitiativeStatus>("ACTIVE");
  const [formPic, setFormPic] = useState("");
  const [formNotes, setFormNotes] = useState("");

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const analytics = useMemo(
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

  const scopedInitiatives = useMemo(() => {
    return sdgInitiatives
      .filter((item) => {
        if (activeWarehouseId !== "ALL" && item.warehouseId !== activeWarehouseId) return false;
        if (selectedGoalFilter !== "ALL" && item.sdgGoalId !== selectedGoalFilter) return false;
        if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
        if (searchText.trim()) {
          const q = searchText.toLowerCase();
          const whName = warehouses.find((w) => w.id === item.warehouseId)?.name.toLowerCase() || "";
          const match =
            item.title.toLowerCase().includes(q) ||
            item.picName.toLowerCase().includes(q) ||
            (item.notes || "").toLowerCase().includes(q) ||
            whName.includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [sdgInitiatives, activeWarehouseId, selectedGoalFilter, statusFilter, searchText, warehouses]);

  const attainmentChartData = useMemo(
    () =>
      analytics.goalScores.map((g) => ({
        code: g.code,
        titleId: g.titleId,
        Realisasi: g.score,
        Target: g.targetScore,
        colorHex: g.colorHex,
      })),
    [analytics.goalScores]
  );

  const valuationChartData = useMemo(
    () =>
      analytics.goalScores.map((g) => ({
        code: g.code,
        titleId: g.titleId,
        nilaiJuta: g.stockValueMillions,
        unitCount: g.stockUnits,
        colorHex: g.colorHex,
      })),
    [analytics.goalScores]
  );

  const handleOpenNewModal = (presetGoal?: SDGGoalId, presetTitle?: string, presetNotes?: string) => {
    setFormGoalId(presetGoal || (selectedGoalFilter !== "ALL" ? selectedGoalFilter : "SDG_2"));
    setFormTitle(presetTitle || "");
    setFormWarehouseId(
      activeWarehouseId !== "ALL" ? activeWarehouseId : warehouses[0]?.id || "wh-01"
    );
    setFormDate(new Date().toISOString().split("T")[0]);
    setFormBeneficiaries("150");
    setFormWasteKg("45");
    setFormCo2Kg("60");
    setFormStatus("ACTIVE");
    setFormPic("Tim Operasional Logistik");
    setFormNotes(presetNotes || "");
    setIsModalOpen(true);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    addSdgInitiative({
      sdgGoalId: formGoalId,
      title: formTitle.trim(),
      warehouseId: formWarehouseId,
      date: formDate,
      beneficiariesCount: Math.max(0, Number(formBeneficiaries) || 0),
      wasteReducedKg: Math.max(0, Number(formWasteKg) || 0),
      co2SavedKg: Math.max(0, Number(formCo2Kg) || 0),
      status: formStatus,
      picName: formPic.trim() || "Petugas Logistik Hub",
      notes: formNotes.trim() || undefined,
    });

    setIsModalOpen(false);
    showToast("Inisiatif SDGs berhasil dicatat dan skor pilar diperbarui.");
  };

  const handleExportPDF = () => {
    const filename = exportSDGImpactPDF(
      analytics,
      scopedInitiatives,
      warehouses,
      activeWarehouseId
    );
    showToast(`Laporan PDF ${filename} berhasil diunduh.`);
  };

  const handleExportCSV = () => {
    exportSDGImpactCSV(analytics, scopedInitiatives, warehouses);
    showToast("Laporan Dampak SDGs (CSV) berhasil diunduh.");
  };

  return (
    <div className="space-y-6">
      {/* Feedback Toast */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 bg-slate-900 text-white border border-emerald-500/40 px-4 py-3 rounded-xl shadow-lg text-xs font-medium">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header Action Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
            <Globe className="h-4 w-4" />
            <span>Sustainable Development Goals (UN SDGs) & ESG Telemetry</span>
            <span>·</span>
            <span className="text-slate-500 dark:text-slate-400">{analytics.activeWarehouseLabel}</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight mt-1">
            Pusat Dampak SDGs & Logistik Berkelanjutan
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Pemetaan langsung stok kemanusiaan, akurasi audit FEFO zero-waste, konsolidasi emisi armada, dan kemitraan pemasok Halal terhadap 7 tujuan pembangunan berkelanjutan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            <Download className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>Unduh CSV</span>
          </button>

          <button
            onClick={handleExportPDF}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            <FileText className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            <span>Unduh PDF</span>
          </button>

          <button
            onClick={() => handleOpenNewModal()}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>Catat Inisiatif SDGs</span>
          </button>
        </div>
      </div>

      {/* 4-Column Unboxed Tabular KPI Summary Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="pt-2 sm:pt-0 sm:pr-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Skor Kematangan SDGs</span>
              <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {analytics.overallScore}%
              </span>
              <span className="text-xs font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">
                Target {analytics.targetOverallScore}%
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Kepatuhan Halal {analytics.halalCompliancePct}% · Akurasi Opname {analytics.opnameAccuracyPct}%
            </p>
          </div>

          <div className="pt-4 sm:pt-0 sm:px-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Penerima Manfaat Langsung</span>
              <Users className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {formatNumber(analytics.totalBeneficiaries)}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">Jiwa</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Dari {sdgInitiatives.length} program kemanusiaan & wakaf terdata
            </p>
          </div>

          <div className="pt-4 sm:pt-0 sm:px-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Susut & Limbah Dihindari</span>
              <ShieldCheck className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {formatNumber(analytics.totalWasteReducedKg)}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">Kg</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Pencegahan food loss FEFO & kemasan daur ulang
            </p>
          </div>

          <div className="pt-4 sm:pt-0 sm:pl-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Emisi Karbon Dihemat</span>
              <Leaf className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {formatNumber(analytics.totalCo2SavedKg)}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">Kg CO2e</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Konsolidasi rute antar-gudang & pemasok lokal ({analytics.supplierOnTimePct}% OTD)
            </p>
          </div>
        </div>
      </div>

      {/* Recharts Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Goal Attainment vs Target */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Realisasi Skor vs Target 7 Pilar SDGs (%)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Perbandingan skor capaian aktual WMS terhadap target tata kelola tiap tujuan
              </p>
            </div>
          </div>

          <div className="h-72 mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={attainmentChartData} margin={{ top: 10, right: 12, left: -16, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.18} />
                <XAxis
                  dataKey="code"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={{ stroke: "#cbd5e1" }}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={{ stroke: "#cbd5e1" }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "0.75rem",
                    color: "#f8fafc",
                    fontSize: "12px",
                  }}
                  formatter={(value: unknown, name: string) => [`${value}%`, name]}
                  labelFormatter={(label, payload) => {
                    const row = payload?.[0]?.payload;
                    return row ? `${label} — ${row.titleId}` : label;
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="Realisasi" name="Realisasi Skor (%)" radius={[6, 6, 0, 0]} maxBarSize={32}>
                  {attainmentChartData.map((entry) => (
                    <Cell key={entry.code} fill={entry.colorHex} />
                  ))}
                </Bar>
                <Bar
                  dataKey="Target"
                  name="Target (%)"
                  fill="#94a3b8"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={24}
                  opacity={0.45}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Logistic Asset & Procurement Impact Valuation per SDG */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Nilai Aset & Volume Logistik per Pilar SDGs (Juta IDR)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Alokasi valuasi inventaris, transfer antar-gudang, dan pengadaan pemasok halal
              </p>
            </div>
          </div>

          <div className="h-72 mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={valuationChartData} margin={{ top: 10, right: 12, left: -8, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.18} />
                <XAxis
                  dataKey="code"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={{ stroke: "#cbd5e1" }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={{ stroke: "#cbd5e1" }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "0.75rem",
                    color: "#f8fafc",
                    fontSize: "12px",
                  }}
                  formatter={(value: unknown) => [`Rp ${formatNumber(Number(value))} Juta`, "Valuasi Terkait"]}
                  labelFormatter={(label, payload) => {
                    const row = payload?.[0]?.payload;
                    return row
                      ? `${label} — ${row.titleId} (${formatNumber(row.unitCount)} unit/mitra)`
                      : label;
                  }}
                />
                <Bar dataKey="nilaiJuta" name="Valuasi Logistik (Juta IDR)" radius={[6, 6, 0, 0]} maxBarSize={38}>
                  {valuationChartData.map((entry) => (
                    <Cell key={entry.code} fill={entry.colorHex} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 7-Pillar Interactive Scorecard */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Scorecard 7 Pilar SDGs & Konfigurasi Target
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Klik salah satu pilar untuk memfilter log inisiatif di bawah, atau sesuaikan target skor tiap tujuan.
            </p>
          </div>

          {selectedGoalFilter !== "ALL" && (
            <button
              onClick={() => setSelectedGoalFilter("ALL")}
              className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0"
            >
              Tampilkan Semua 7 Pilar
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mt-4">
          {analytics.goalScores.map((goal) => {
            const isSelected = selectedGoalFilter === goal.goalId;
            const reachedTarget = goal.score >= goal.targetScore;

            return (
              <div
                key={goal.goalId}
                onClick={() =>
                  setSelectedGoalFilter((prev) => (prev === goal.goalId ? "ALL" : goal.goalId))
                }
                className={`p-4 rounded-xl border cursor-pointer transition-colors flex flex-col justify-between ${
                  isSelected
                    ? "border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20"
                    : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-7 w-7 rounded-lg text-white font-mono font-bold text-xs flex items-center justify-center shrink-0"
                        style={{ backgroundColor: goal.colorHex }}
                      >
                        {goal.code.replace("SDG ", "")}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {goal.code} · {goal.titleId}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {goal.pillar}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                        {goal.score}%
                      </div>
                      <div
                        className={`text-[10px] font-mono font-semibold ${
                          reachedTarget
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {goal.gapToTarget >= 0 ? `+${goal.gapToTarget}%` : `${goal.gapToTarget}%`} vs target
                      </div>
                    </div>
                  </div>

                  {/* Dual progress bar: actual score with target marker */}
                  <div className="mt-3 relative h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${goal.score}%`, backgroundColor: goal.colorHex }}
                    />
                  </div>

                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-3">
                    {goal.primaryMetricText}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {goal.metricBreakdown}
                  </p>
                </div>

                {/* Inline Target Editor & Meta Footer */}
                <div
                  className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="text-slate-500 dark:text-slate-400">
                    {goal.initiativesCount} program ({goal.completedInitiativesCount} selesai)
                  </span>

                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-500 dark:text-slate-400">Target:</span>
                    <button
                      type="button"
                      onClick={() => updateSdgTarget(goal.goalId, goal.targetScore - 5)}
                      className="h-6 w-6 rounded border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                      title="Turunkan target 5%"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200 w-9 text-center">
                      {goal.targetScore}%
                    </span>
                    <button
                      type="button"
                      onClick={() => updateSdgTarget(goal.goalId, goal.targetScore + 5)}
                      className="h-6 w-6 rounded border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                      title="Naikkan target 5%"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SDG 12 FEFO Expiry & Waste Prevention Monitor */}
      {analytics.expiryRiskItems.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <span>Monitor Pencegahan Susut & Kedaluwarsa FEFO (SDG 12 & SDG 2)</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Daftar SKU memiliki tanggal kedaluwarsa yang diprioritaskan penyalurannya sebelum melewati masa konsumsi.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto mt-4">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-2.5 pr-4">SKU & Nama Barang</th>
                  <th className="py-2.5 px-3">Tgl Kedaluwarsa</th>
                  <th className="py-2.5 px-3 text-right">Sisa Hari</th>
                  <th className="py-2.5 px-3 text-right">Stok Siap Salur</th>
                  <th className="py-2.5 px-3 text-right">Potensi Nilai Terselamatkan</th>
                  <th className="py-2.5 pl-3 text-right">Tindakan FEFO</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {analytics.expiryRiskItems.map((item) => (
                  <tr key={item.productId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-slate-900 dark:text-white">{item.name}</div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {item.sku}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {item.expiryDate}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-bold">
                      <span
                        className={
                          item.urgencyLevel === "KRITIS"
                            ? "text-rose-600 dark:text-rose-400"
                            : item.urgencyLevel === "PERHATIAN"
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-emerald-600 dark:text-emerald-400"
                        }
                      >
                        {item.daysRemaining} hari
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-white font-semibold">
                      {formatNumber(item.stockQty)} {item.unit}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {formatCurrency(item.estimatedValue)}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        onClick={() =>
                          handleOpenNewModal(
                            item.category === "SEMBAKO_PANGAN" ? "SDG_2" : "SDG_12",
                            `Penyaluran Prioritas FEFO: ${item.name}`,
                            `Pencegahan food loss / kedaluwarsa untuk ${formatNumber(item.stockQty)} ${item.unit} (Exp: ${item.expiryDate}).`
                          )
                        }
                        className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
                      >
                        Catat Penyaluran Cepat
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Initiatives Log & Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Log Inisiatif & Program Keberlanjutan ({scopedInitiatives.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pantau, perbarui status pelaksanaan, dan dokumentasikan dampak sosial maupun lingkungan tiap gudang.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Cari program atau PIC..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <select
              value={selectedGoalFilter}
              onChange={(e) => setSelectedGoalFilter(e.target.value as SDGGoalId | "ALL")}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
            >
              <option value="ALL">Semua Pilar SDGs</option>
              {SDG_GOALS_META.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.code} — {g.titleId}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as SDGInitiativeStatus | "ALL")}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
            >
              <option value="ALL">Semua Status</option>
              <option value="ACTIVE">Berjalan</option>
              <option value="COMPLETED">Selesai</option>
              <option value="PLANNED">Terjadwal</option>
            </select>
          </div>
        </div>

        {scopedInitiatives.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            Belum ada program SDGs yang cocok dengan filter aktif. Klik{" "}
            <button
              onClick={() => handleOpenNewModal()}
              className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline"
            >
              Catat Inisiatif SDGs
            </button>{" "}
            untuk menambahkan program baru.
          </div>
        ) : (
          <div className="overflow-x-auto mt-4">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold">
                  <th className="py-2.5 pr-3">Pilar</th>
                  <th className="py-2.5 px-3">Program & Gudang</th>
                  <th className="py-2.5 px-3">Tanggal</th>
                  <th className="py-2.5 px-3 text-right">Penerima</th>
                  <th className="py-2.5 px-3 text-right">Susut Dicegah</th>
                  <th className="py-2.5 px-3 text-right">CO2e Dihemat</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {scopedInitiatives.map((init) => {
                  const meta = SDG_GOALS_META.find((g) => g.id === init.sdgGoalId);
                  const whName =
                    warehouses.find((w) => w.id === init.warehouseId)?.name || init.warehouseId;

                  return (
                    <tr key={init.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 pr-3 whitespace-nowrap">
                        <span
                          className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-bold text-white"
                          style={{ backgroundColor: meta?.colorHex || "#059669" }}
                        >
                          {meta?.code || init.sdgGoalId}
                        </span>
                      </td>
                      <td className="py-3 px-3 max-w-md">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {init.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {whName} · PIC: {init.picName}
                        </div>
                        {init.notes && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                            {init.notes}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {init.date}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        {formatNumber(init.beneficiariesCount)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400 font-semibold">
                        {formatNumber(init.wasteReducedKg)} kg
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                        {formatNumber(init.co2SavedKg)} kg
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <select
                          aria-label={`Status ${init.title}`}
                          value={init.status}
                          onChange={(e) => {
                            updateSdgInitiative(init.id, {
                              status: e.target.value as SDGInitiativeStatus,
                            });
                            showToast(`Status program diubah menjadi ${STATUS_LABEL_MAP[e.target.value as SDGInitiativeStatus]}.`);
                          }}
                          className={`px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${STATUS_STYLE_MAP[init.status]}`}
                        >
                          <option value="PLANNED">Terjadwal</option>
                          <option value="ACTIVE">Berjalan</option>
                          <option value="COMPLETED">Selesai</option>
                        </select>
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        {confirmDeleteId === init.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => {
                                deleteSdgInitiative(init.id);
                                setConfirmDeleteId(null);
                                showToast("Inisiatif SDGs dihapus.");
                              }}
                              className="px-2 py-1 rounded bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-500"
                            >
                              Hapus
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDeleteId(init.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                            title="Hapus Inisiatif"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Catat Inisiatif SDGs Baru */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Globe className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Catat Inisiatif Keberlanjutan & SDGs
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tujuan Pembangunan Berkelanjutan (SDG)
                </label>
                <select
                  value={formGoalId}
                  onChange={(e) => setFormGoalId(e.target.value as SDGGoalId)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  {SDG_GOALS_META.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.code} — {g.titleId} ({g.titleEn})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Judul Program / Aksi Lapangan
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Contoh: Penyaluran Beras Zakat Kemasan Ramah Lingkungan"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Lokasi Gudang / Hub
                  </label>
                  <select
                    value={formWarehouseId}
                    onChange={(e) => setFormWarehouseId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    {warehouses.map((wh) => (
                      <option key={wh.id} value={wh.id}>
                        {wh.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tanggal Pelaksanaan
                  </label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Penerima (Jiwa)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formBeneficiaries}
                    onChange={(e) => setFormBeneficiaries(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Susut Dicegah (Kg)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formWasteKg}
                    onChange={(e) => setFormWasteKg(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Emisi CO2e (Kg)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formCo2Kg}
                    onChange={(e) => setFormCo2Kg(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Status Pelaksanaan
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as SDGInitiativeStatus)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="PLANNED">Terjadwal</option>
                    <option value="ACTIVE">Berjalan</option>
                    <option value="COMPLETED">Selesai</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Penanggung Jawab (PIC)
                  </label>
                  <input
                    type="text"
                    required
                    value={formPic}
                    onChange={(e) => setFormPic(e.target.value)}
                    placeholder="Nama Koordinator / PIC"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Catatan & Bukti Dampak (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Rincian rute konsolidasi, metode FEFO, atau penerima manfaat..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                >
                  Simpan Inisiatif SDGs
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
