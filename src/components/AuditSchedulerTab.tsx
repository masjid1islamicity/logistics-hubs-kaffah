import React, { useState, useMemo } from "react";
import { useLogistics } from "../context/LogisticsContext";
import {
  AuditScheduleRule,
  WarehouseAuditHealth,
  InspectionFlagType,
  AuditFrequency,
  Warehouse,
} from "../types";
import {
  evaluateWarehouseAuditHealth,
  getInspectionFlagBadge,
} from "../services/auditScheduleService";
import { formatCurrency, formatNumber } from "../utils/formatters";
import {
  Calendar,
  Clock,
  Building2,
  AlertTriangle,
  Zap,
  CheckCircle2,
  Plus,
  Play,
  Bell,
  Sliders,
  Sparkles,
  Search,
  Filter,
  Trash2,
  Edit2,
  ToggleLeft,
  ToggleRight,
  TrendingUp,
  ShieldCheck,
  Package,
  Layers,
  ArrowRight,
  Check,
} from "lucide-react";
import { AuditSchedulerModal } from "./AuditSchedulerModal";

interface AuditSchedulerTabProps {
  onStartAuditForWarehouse: (warehouseId: string, categoryFilter?: string) => void;
}

export const AuditSchedulerTab: React.FC<AuditSchedulerTabProps> = ({
  onStartAuditForWarehouse,
}) => {
  const {
    warehouses,
    opnames,
    products,
    logs,
    auditScheduleRules,
    toggleAuditScheduleRule,
    deleteAuditScheduleRule,
    triggerAuditFromScheduleOrFlag,
    sendAuditReminder,
  } = useLogistics();

  const [searchFilter, setSearchFilter] = useState("");
  const [selectedFlagFilter, setSelectedFlagFilter] = useState<string>("ALL");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [ruleToEdit, setRuleToEdit] = useState<AuditScheduleRule | null>(null);
  const [selectedWhForNewRule, setSelectedWhForNewRule] = useState<string | undefined>(undefined);
  const [notificationToast, setNotificationToast] = useState<string | null>(null);

  // Compute real-time audit health evaluations for all warehouses
  const warehouseHealthList: WarehouseAuditHealth[] = useMemo(() => {
    return warehouses.map((wh) =>
      evaluateWarehouseAuditHealth(wh, opnames, products, logs, auditScheduleRules)
    );
  }, [warehouses, opnames, products, logs, auditScheduleRules]);

  // High-level Metrics
  const criticalOverdueCount = warehouseHealthList.filter(
    (h) => h.flag === "CRITICAL_OVERDUE"
  ).length;
  const activitySpikeCount = warehouseHealthList.filter(
    (h) => h.flag === "ACTIVITY_SPIKE"
  ).length;
  const dueSoonCount = warehouseHealthList.filter((h) => h.flag === "DUE_SOON").length;
  const healthyCount = warehouseHealthList.filter(
    (h) => h.flag === "HEALTHY_UP_TO_DATE"
  ).length;

  const averageUrgency =
    warehouseHealthList.length > 0
      ? Math.round(
          warehouseHealthList.reduce((acc, h) => acc + h.urgencyScore, 0) /
            warehouseHealthList.length
        )
      : 0;

  // Filtered Warehouse Health List
  const filteredHealthList = warehouseHealthList.filter((h) => {
    const matchesSearch =
      h.warehouseName.toLowerCase().includes(searchFilter.toLowerCase()) ||
      h.warehouseCode.toLowerCase().includes(searchFilter.toLowerCase()) ||
      h.warehouseCity.toLowerCase().includes(searchFilter.toLowerCase());

    const matchesFlag =
      selectedFlagFilter === "ALL" || h.flag === selectedFlagFilter;

    return matchesSearch && matchesFlag;
  });

  const handleSendReminder = (whId: string, whName: string) => {
    const res = sendAuditReminder(whId, "WHATSAPP");
    if (res) {
      setNotificationToast(`Notifikasi pengingat inspeksi untuk ${whName} berhasil dikirim via WhatsApp!`);
      setTimeout(() => setNotificationToast(null), 4000);
    }
  };

  const handleTriggerQuickAudit = (health: WarehouseAuditHealth) => {
    triggerAuditFromScheduleOrFlag(
      health.warehouseId,
      health.matchedRule?.id,
      health.matchedRule?.targetAuditor,
      health.recommendedCategoryFocus !== "ALL" ? health.recommendedCategoryFocus : undefined
    );
    onStartAuditForWarehouse(
      health.warehouseId,
      health.recommendedCategoryFocus !== "ALL" ? health.recommendedCategoryFocus : undefined
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Toast Alert */}
      {notificationToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-700 text-white text-xs px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2 border border-emerald-500 animate-bounce">
          <Check className="h-4 w-4 shrink-0 text-emerald-200" />
          <span>{notificationToast}</span>
        </div>
      )}

      {/* Top Banner & KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Critical Overdue */}
        <div className="bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/60 rounded-2xl p-4 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wider">
              Inspeksi Mendesak
            </span>
            <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-black text-rose-600 dark:text-rose-400">
              {criticalOverdueCount} Gudang
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Melewati batas waktu / belum pernah audit
            </p>
          </div>
          <div className="mt-3 pt-2 border-t border-rose-100 dark:border-rose-900/40 text-[10px] text-rose-600 font-semibold flex items-center gap-1">
            <span>Prioritas pengawasan tertinggi</span>
          </div>
        </div>

        {/* Card 2: Activity Spikes */}
        <div className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-900/60 rounded-2xl p-4 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
              Lonjakan Mutasi
            </span>
            <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400">
              <Zap className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-black text-amber-600 dark:text-amber-400">
              {activitySpikeCount} Gudang
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Trafik transaksi tinggi & potensi selisih fisik
            </p>
          </div>
          <div className="mt-3 pt-2 border-t border-amber-100 dark:border-amber-900/40 text-[10px] text-amber-600 font-semibold flex items-center gap-1">
            <span>Perlu cycle-count bertahap</span>
          </div>
        </div>

        {/* Card 3: Active Policies */}
        <div className="bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-900/60 rounded-2xl p-4 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-700 dark:text-blue-400 uppercase tracking-wider">
              Kebijakan Rutin Aktif
            </span>
            <div className="p-2 rounded-xl bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400">
              <Calendar className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-black text-blue-600 dark:text-blue-400">
              {auditScheduleRules.filter((r) => r.isActive).length} Jadwal
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {dueSoonCount} audit jatuh tempo pekan ini
            </p>
          </div>
          <div className="mt-3 pt-2 border-t border-blue-100 dark:border-blue-900/40 text-[10px] text-blue-600 font-semibold flex items-center gap-1">
            <span>Otomatisasi pengingat SOP</span>
          </div>
        </div>

        {/* Card 4: Audit Health Score */}
        <div className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/60 rounded-2xl p-4 shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
              Tingkat Kepatuhan WMS
            </span>
            <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
              {100 - averageUrgency}%
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {healthyCount} dari {warehouses.length} gudang status aman optimal
            </p>
          </div>
          <div className="mt-3 pt-2 border-t border-emerald-100 dark:border-emerald-900/40 text-[10px] text-emerald-600 font-semibold flex items-center gap-1">
            <span>Rata-rata urgensi: {averageUrgency}/100</span>
          </div>
        </div>
      </div>

      {/* Main Radar: Automated Warehouse Flagging & Health Cards */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-blue-500" />
              Radar Inspeksi Otomatis & Status Urgensi Gudang
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Kalkulasi otomatis berdasarkan waktu berlalu sejak audit terakhir dan volume transaksi mutasi stok aktual
            </p>
          </div>

          <button
            onClick={() => {
              setRuleToEdit(null);
              setSelectedWhForNewRule(undefined);
              setIsModalOpen(true);
            }}
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-sm transition-all self-start sm:self-auto active:scale-95"
          >
            <Plus className="h-4 w-4" />
            <span>+ Buat Kebijakan Jadwal Rutin</span>
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="relative w-full sm:w-72">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Cari nama gudang atau kota..."
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
            {[
              { id: "ALL", label: `Semua (${warehouseHealthList.length})` },
              { id: "CRITICAL_OVERDUE", label: `🚨 Mendesak (${criticalOverdueCount})` },
              { id: "ACTIVITY_SPIKE", label: `⚡ Lonjakan Mutasi (${activitySpikeCount})` },
              { id: "DUE_SOON", label: `📅 Jadwal Segera (${dueSoonCount})` },
              { id: "HEALTHY_UP_TO_DATE", label: `✓ Optimal (${healthyCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSelectedFlagFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl font-semibold whitespace-nowrap text-xs transition-all ${
                  selectedFlagFilter === tab.id
                    ? "bg-slate-900 text-white dark:bg-blue-600 dark:text-white shadow-sm"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Warehouse Health Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredHealthList.map((health) => {
            const flagBadge = getInspectionFlagBadge(health.flag);
            const wh = warehouses.find((w) => w.id === health.warehouseId);

            return (
              <div
                key={health.warehouseId}
                className={`border rounded-2xl p-5 transition-all space-y-4 flex flex-col justify-between ${flagBadge.bgClass} ${flagBadge.borderClass}`}
              >
                <div>
                  {/* Top Bar with Flag Badge & Urgency Score */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          {health.warehouseCode}
                        </span>
                        <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                          {health.warehouseName}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {health.warehouseCity} • PIC: <strong>{wh?.managerName}</strong>
                      </p>
                    </div>

                    <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border shrink-0 ${flagBadge.badgeClass}`}>
                      {flagBadge.label}
                    </span>
                  </div>

                  {/* Urgency Progress Bar */}
                  <div className="mt-3 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-600 dark:text-slate-400 font-medium">
                        Skor Urgensi Audit
                      </span>
                      <span className={`font-bold ${flagBadge.textColor}`}>
                        {health.urgencyScore} / 100
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          health.urgencyScore >= 75
                            ? "bg-rose-500"
                            : health.urgencyScore >= 50
                            ? "bg-amber-500"
                            : health.urgencyScore >= 25
                            ? "bg-blue-500"
                            : "bg-emerald-500"
                        }`}
                        style={{ width: `${health.urgencyScore}%` }}
                      />
                    </div>
                  </div>

                  {/* Operational Metrics: Elapsed Time & Activity */}
                  <div className="grid grid-cols-2 gap-2.5 mt-3.5 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3 rounded-xl text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase font-mono">
                        Audit Terakhir
                      </span>
                      <div className="font-bold text-slate-800 dark:text-slate-200">
                        {health.lastAuditDate ? (
                          <>
                            {health.daysSinceLastAudit} hari lalu
                            <span className="text-[10px] text-slate-400 font-normal block">
                              ({health.lastAuditDate})
                            </span>
                          </>
                        ) : (
                          <span className="text-rose-500 font-bold">Belum Pernah</span>
                        )}
                      </div>
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase font-mono">
                        Aktivitas Mutasi
                      </span>
                      <div className="font-bold text-slate-800 dark:text-slate-200">
                        {health.movementsCountSinceLastAudit} Mutasi
                        <span className="text-[10px] text-slate-400 font-normal block">
                          ({formatNumber(health.unitsMovedSinceLastAudit)} unit bergerak)
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Flag Reason & Recommendation */}
                  <div className="mt-3 text-xs bg-slate-100 dark:bg-slate-800/60 p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-300 space-y-1">
                    <div className="font-semibold flex items-center gap-1.5 text-[11px]">
                      <Sparkles className="h-3.5 w-3.5 text-blue-500" />
                      <span>Diagnosis Sistem:</span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                      {health.flagReason}
                    </p>
                    {health.matchedRule && (
                      <div className="text-[10px] text-blue-600 dark:text-blue-400 font-mono pt-1">
                        📌 Kebijakan: {health.matchedRule.title} (Jadwal: {health.nextScheduledDate || "-"})
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Action Buttons */}
                <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleSendReminder(health.warehouseId, health.warehouseName)}
                      className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors shadow-sm"
                      title="Kirim Notifikasi Pengingat ke WhatsApp Kepala Gudang"
                    >
                      <Bell className="h-3.5 w-3.5 text-amber-500" />
                    </button>

                    <button
                      onClick={() => {
                        setRuleToEdit(health.matchedRule || null);
                        setSelectedWhForNewRule(health.warehouseId);
                        setIsModalOpen(true);
                      }}
                      className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors shadow-sm"
                      title="Konfigurasi Kebijakan Jadwal Gudang Ini"
                    >
                      <Sliders className="h-3.5 w-3.5 text-blue-500" />
                    </button>
                  </div>

                  <button
                    onClick={() => handleTriggerQuickAudit(health)}
                    className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-md transition-all active:scale-95"
                  >
                    <Play className="h-3.5 w-3.5 fill-white" />
                    <span>Mulai Audit Sekarang</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recurring Schedule Rules Manager Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="h-4 w-4 text-blue-500" />
              Daftar Kebijakan & Aturan Jadwal Rutin Terdaftar
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Konfigurasi siklus pengawasan (mingguan/bulanan), batasan lonjakan mutasi, dan PIC auditor
            </p>
          </div>

          <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 self-start sm:self-auto">
            {auditScheduleRules.length} Aturan Terdaftar
          </span>
        </div>

        {/* Rules Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold">
                <th className="py-2.5 px-3">Nama Kebijakan & Target Gudang</th>
                <th className="py-2.5 px-3">Frekuensi & Siklus</th>
                <th className="py-2.5 px-3">Pemicu Lonjakan Mutasi</th>
                <th className="py-2.5 px-3">PIC Auditor</th>
                <th className="py-2.5 px-3">Audit Berikutnya</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {auditScheduleRules.map((rule) => {
                const targetWh = warehouses.find((w) => w.id === rule.warehouseId);
                const isOverdue = new Date(rule.nextScheduledDate) < new Date();

                return (
                  <tr
                    key={rule.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {rule.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                        <Building2 className="h-3 w-3 text-slate-400" />
                        <span>{rule.warehouseId === "ALL" ? "🌐 Semua Gudang" : targetWh?.name}</span>
                        {rule.categoryFilter && rule.categoryFilter !== "ALL" && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-medium">
                            {rule.categoryFilter}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {rule.frequency === "WEEKLY"
                          ? "Mingguan (7 Hari)"
                          : rule.frequency === "BIWEEKLY"
                          ? "Dwi-Mingguan (14 Hari)"
                          : rule.frequency === "MONTHLY"
                          ? "Bulanan (30 Hari)"
                          : rule.frequency === "QUARTERLY"
                          ? "Triwulan (90 Hari)"
                          : "Dinamis Mutasi"}
                      </span>
                      <div className="text-[10px] text-slate-400">
                        Max {rule.intervalDays} hari
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <span className="font-mono text-slate-700 dark:text-slate-300 font-bold flex items-center gap-1">
                        <Zap className="h-3 w-3 text-amber-500" />
                        ≥ {rule.activityThresholdMovements} transaksi
                      </span>
                    </td>

                    <td className="py-3 px-3">
                      <div className="font-medium text-slate-800 dark:text-slate-200">
                        {rule.targetAuditor}
                      </div>
                      {rule.autoNotifySupervisor && (
                        <div className="text-[10px] text-blue-600 dark:text-blue-400 flex items-center gap-1">
                          <Bell className="h-2.5 w-2.5" />
                          <span>Notif via {rule.notificationChannel}</span>
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3">
                      <div
                        className={`font-bold font-mono ${
                          isOverdue
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-slate-900 dark:text-white"
                        }`}
                      >
                        {rule.nextScheduledDate}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {isOverdue ? "⚠️ Lewat Jatuh Tempo" : "Terjadwal"}
                      </div>
                    </td>

                    <td className="py-3 px-3 text-center">
                      <button
                        onClick={() => toggleAuditScheduleRule(rule.id)}
                        className={`p-1 rounded transition-colors ${
                          rule.isActive
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-slate-400"
                        }`}
                        title={rule.isActive ? "Nonaktifkan Kebijakan" : "Aktifkan Kebijakan"}
                      >
                        {rule.isActive ? (
                          <ToggleRight className="h-6 w-6" />
                        ) : (
                          <ToggleLeft className="h-6 w-6" />
                        )}
                      </button>
                    </td>

                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => {
                            setRuleToEdit(rule);
                            setIsModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-blue-600 transition-colors"
                          title="Ubah Kebijakan"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Hapus kebijakan jadwal "${rule.title}"?`)) {
                              deleteAuditScheduleRule(rule.id);
                            }
                          }}
                          className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 transition-colors"
                          title="Hapus Kebijakan"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal for creating or editing audit schedule */}
      <AuditSchedulerModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setRuleToEdit(null);
          setSelectedWhForNewRule(undefined);
        }}
        ruleToEdit={ruleToEdit}
        defaultWarehouseId={selectedWhForNewRule}
      />
    </div>
  );
};
