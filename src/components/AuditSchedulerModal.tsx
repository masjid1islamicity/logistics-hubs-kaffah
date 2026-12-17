import React, { useState } from "react";
import { useLogistics } from "../context/LogisticsContext";
import {
  AuditScheduleRule,
  AuditFrequency,
  ProductCategory,
  NotificationChannel,
} from "../types";
import { calculateNextScheduledDate } from "../services/auditScheduleService";
import {
  Calendar,
  Clock,
  Building2,
  User,
  Zap,
  Bell,
  Layers,
  X,
  Check,
  HelpCircle,
} from "lucide-react";

interface AuditSchedulerModalProps {
  isOpen: boolean;
  onClose: () => void;
  ruleToEdit?: AuditScheduleRule | null;
  defaultWarehouseId?: string;
}

export const AuditSchedulerModal: React.FC<AuditSchedulerModalProps> = ({
  isOpen,
  onClose,
  ruleToEdit,
  defaultWarehouseId,
}) => {
  const { warehouses, addAuditScheduleRule, updateAuditScheduleRule } = useLogistics();

  const [title, setTitle] = useState(
    ruleToEdit?.title ||
      (defaultWarehouseId
        ? `Jadwal Rutin ${warehouses.find((w) => w.id === defaultWarehouseId)?.name || "Gudang"}`
        : "Jadwal Audit Rutin Siklus WMS")
  );
  const [warehouseId, setWarehouseId] = useState(
    ruleToEdit?.warehouseId || defaultWarehouseId || "ALL"
  );
  const [frequency, setFrequency] = useState<AuditFrequency>(
    ruleToEdit?.frequency || "MONTHLY"
  );
  const [intervalDays, setIntervalDays] = useState(ruleToEdit?.intervalDays || 30);
  const [activityThresholdMovements, setActivityThresholdMovements] = useState(
    ruleToEdit?.activityThresholdMovements || 10
  );
  const [targetAuditor, setTargetAuditor] = useState(
    ruleToEdit?.targetAuditor || "Tim Auditor Internal Logistik"
  );
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | "ALL">(
    ruleToEdit?.categoryFilter || "ALL"
  );
  const [autoNotifySupervisor, setAutoNotifySupervisor] = useState(
    ruleToEdit?.autoNotifySupervisor ?? true
  );
  const [notificationChannel, setNotificationChannel] = useState<NotificationChannel>(
    ruleToEdit?.notificationChannel || "WHATSAPP"
  );
  const [notes, setNotes] = useState(ruleToEdit?.notes || "");
  const [nextScheduledDate, setNextScheduledDate] = useState(
    ruleToEdit?.nextScheduledDate || calculateNextScheduledDate(frequency, undefined, intervalDays)
  );

  if (!isOpen) return null;

  const handleFrequencyChange = (newFreq: AuditFrequency) => {
    setFrequency(newFreq);
    let defaultDays = 30;
    let defaultMovements = 10;
    if (newFreq === "WEEKLY") {
      defaultDays = 7;
      defaultMovements = 5;
    } else if (newFreq === "BIWEEKLY") {
      defaultDays = 14;
      defaultMovements = 8;
    } else if (newFreq === "MONTHLY") {
      defaultDays = 30;
      defaultMovements = 12;
    } else if (newFreq === "QUARTERLY") {
      defaultDays = 90;
      defaultMovements = 25;
    } else if (newFreq === "ACTIVITY_DYNAMIC") {
      defaultDays = 21;
      defaultMovements = 8;
    }
    setIntervalDays(defaultDays);
    setActivityThresholdMovements(defaultMovements);
    setNextScheduledDate(calculateNextScheduledDate(newFreq, undefined, defaultDays));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    if (ruleToEdit) {
      updateAuditScheduleRule(ruleToEdit.id, {
        title,
        warehouseId,
        frequency,
        intervalDays,
        activityThresholdMovements,
        targetAuditor,
        categoryFilter,
        autoNotifySupervisor,
        notificationChannel,
        nextScheduledDate,
        notes,
      });
    } else {
      addAuditScheduleRule({
        title,
        warehouseId,
        frequency,
        intervalDays,
        activityThresholdMovements,
        targetAuditor,
        categoryFilter,
        autoNotifySupervisor,
        notificationChannel,
        nextScheduledDate,
        isActive: true,
        notes,
      });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-5 border border-slate-200 dark:border-slate-800 my-8">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                {ruleToEdit ? "Ubah Kebijakan Jadwal Audit" : "Buat Jadwal Audit Rutin Baru"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Otomatisasi pengawasan fisik stok berdasarkan interval waktu & volume transaksi barang
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Title */}
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nama / Judul Kebijakan Jadwal
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Audit Bulanan Sembako & Beras Zakat"
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Warehouse Target */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-blue-500" />
                <span>Target Lokasi Gudang</span>
              </label>
              <select
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2.5 text-slate-900 dark:text-white"
              >
                <option value="ALL">🌐 Seluruh Gudang (Kebijakan Global)</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.city})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-amber-500" />
                <span>Fokus Kategori Produk</span>
              </label>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as any)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2.5 text-slate-900 dark:text-white"
              >
                <option value="ALL">Semua Kategori (Full Master Catalog)</option>
                <option value="SEMBAKO_PANGAN">Sembako & Pangan</option>
                <option value="ALQURAN_LITERATUR">Al-Qur'an & Literatur</option>
                <option value="PERLENGKAPAN_IBADAH">Perlengkapan Ibadah</option>
                <option value="LOGISTIK_BANTUAN_MEDIS">Bantuan & Medis</option>
                <option value="KEBERSIHAN_FASILITAS">Kebersihan Fasilitas</option>
                <option value="PERLENGKAPAN_UMUM">Perlengkapan Umum</option>
              </select>
            </div>
          </div>

          {/* Cadence & Frequency */}
          <div className="space-y-2 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <label className="block font-bold text-slate-800 dark:text-slate-200 mb-1 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-blue-500" />
              <span>Frekuensi & Siklus Jadwal</span>
            </label>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { id: "WEEKLY", label: "Mingguan", desc: "Tiap 7 Hari" },
                { id: "BIWEEKLY", label: "Dwi-Mingguan", desc: "Tiap 14 Hari" },
                { id: "MONTHLY", label: "Bulanan", desc: "Tiap 30 Hari" },
                { id: "QUARTERLY", label: "Triwulan", desc: "Tiap 90 Hari" },
                { id: "ACTIVITY_DYNAMIC", label: "Dinamis Mutasi", desc: "Berdasarkan Turnover" },
              ].map((f) => (
                <button
                  type="button"
                  key={f.id}
                  onClick={() => handleFrequencyChange(f.id as AuditFrequency)}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    frequency === f.id
                      ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                      : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300"
                  }`}
                >
                  <div className="font-bold text-xs">{f.label}</div>
                  <div className={`text-[10px] ${frequency === f.id ? "text-blue-100" : "text-slate-400"}`}>
                    {f.desc}
                  </div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div>
                <label className="text-[11px] text-slate-600 dark:text-slate-400 font-semibold mb-1 block">
                  Interval Maksimum (Hari):
                </label>
                <input
                  type="number"
                  min="1"
                  max="365"
                  value={intervalDays}
                  onChange={(e) => {
                    const val = parseInt(e.target.value) || 30;
                    setIntervalDays(val);
                    setNextScheduledDate(calculateNextScheduledDate(frequency, undefined, val));
                  }}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-600 dark:text-slate-400 font-semibold mb-1 flex items-center justify-between">
                  <span>Pemicu Lonjakan Mutasi:</span>
                  <span className="text-[10px] text-amber-600 dark:text-amber-400">Auto-Flag</span>
                </label>
                <input
                  type="number"
                  min="1"
                  max="500"
                  value={activityThresholdMovements}
                  onChange={(e) => setActivityThresholdMovements(parseInt(e.target.value) || 10)}
                  placeholder="Misal: 10 transaksi mutasi"
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-1">
              <Zap className="h-3 w-3 text-amber-500" />
              Sistem akan otomatis menandai bendera (flagging) jika transaksi mutasi mencapai {activityThresholdMovements} transaksi sebelum {intervalDays} hari.
            </p>
          </div>

          {/* Target Auditor & Next Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-slate-500" />
                <span>Auditor PIC Penanggung Jawab</span>
              </label>
              <input
                type="text"
                required
                value={targetAuditor}
                onChange={(e) => setTargetAuditor(e.target.value)}
                placeholder="Nama auditor / tim pemeriksaan"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-slate-500" />
                <span>Tanggal Audit Berikutnya</span>
              </label>
              <input
                type="date"
                required
                value={nextScheduledDate}
                onChange={(e) => setNextScheduledDate(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          {/* Notification Alert Settings */}
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoNotifySupervisor}
                  onChange={(e) => setAutoNotifySupervisor(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4"
                />
                <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                  <Bell className="h-3.5 w-3.5 text-amber-500" />
                  Kirim Notifikasi Otomatis ke PIC Kepala Gudang
                </span>
              </label>

              {autoNotifySupervisor && (
                <div className="flex items-center gap-2">
                  <select
                    value={notificationChannel}
                    onChange={(e) => setNotificationChannel(e.target.value as any)}
                    className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="WHATSAPP">WhatsApp</option>
                    <option value="EMAIL">Email</option>
                    <option value="TELEGRAM">Telegram</option>
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Catatan SOP / Instruksi Khusus
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Instruksi khusus, checklist APD, atau verifikasi segel Halal..."
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white text-xs"
            />
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-md transition-all active:scale-95"
            >
              <Check className="h-4 w-4" />
              <span>{ruleToEdit ? "Simpan Perubahan" : "Simpan & Aktifkan Jadwal"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
