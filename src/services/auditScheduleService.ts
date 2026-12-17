import {
  Warehouse,
  Product,
  StockOpnameSession,
  StockMovementLog,
  AuditScheduleRule,
  WarehouseAuditHealth,
  InspectionFlagType,
  AuditFrequency,
  NotificationChannel,
  NotificationLog,
} from "../types";

export const INITIAL_AUDIT_SCHEDULE_RULES: AuditScheduleRule[] = [
  {
    id: "rule-01",
    title: "Siklus Bulanan Sembako & Logistik Hub Cilandak",
    warehouseId: "wh-01",
    frequency: "MONTHLY",
    intervalDays: 30,
    activityThresholdMovements: 12,
    targetAuditor: "Ust. Ahmad Fauzan, S.T. & Tim Internal",
    categoryFilter: "ALL",
    autoNotifySupervisor: true,
    notificationChannel: "WHATSAPP",
    lastRunDate: "2026-07-28",
    nextScheduledDate: "2026-08-27",
    isActive: true,
    notes: "Audit periodik komprehensif stok pangan, mushaf, dan logistik inter-island.",
    createdAt: "2026-07-01",
  },
  {
    id: "rule-02",
    title: "Audit Rutin Dwi-Mingguan Hub Masjid Raya Bandung",
    warehouseId: "wh-02",
    frequency: "BIWEEKLY",
    intervalDays: 14,
    activityThresholdMovements: 8,
    targetAuditor: "H. Ridwan Hakim & PIC DKM",
    categoryFilter: "SEMBAKO_PANGAN",
    autoNotifySupervisor: true,
    notificationChannel: "WHATSAPP",
    lastRunDate: "2026-07-31",
    nextScheduledDate: "2026-08-14", // intentionally overdue to demonstrate flagging
    isActive: true,
    notes: "Fokus audit stok zakat beras, sembako dhuafa, dan mushaf Al-Qur'an.",
    createdAt: "2026-07-01",
  },
  {
    id: "rule-03",
    title: "Audit Dinamis Cold & Halal Storage Surabaya",
    warehouseId: "wh-03",
    frequency: "ACTIVITY_DYNAMIC",
    intervalDays: 21,
    activityThresholdMovements: 10,
    targetAuditor: "M. Irfan Santoso, M.M.",
    categoryFilter: "SEMBAKO_PANGAN",
    autoNotifySupervisor: true,
    notificationChannel: "EMAIL",
    lastRunDate: "2026-08-05",
    nextScheduledDate: "2026-08-26",
    isActive: true,
    notes: "Dipicu otomatis bila mutasi keluar/masuk melebihi 10 transaksi kurma & minyak.",
    createdAt: "2026-07-01",
  },
  {
    id: "rule-04",
    title: "Inspeksi Kesiapsiagaan Posko Darurat Bencana Yogya",
    warehouseId: "wh-04",
    frequency: "MONTHLY",
    intervalDays: 30,
    activityThresholdMovements: 6,
    targetAuditor: "dr. Hendra Prasetyo",
    categoryFilter: "LOGISTIK_BANTUAN_MEDIS",
    autoNotifySupervisor: true,
    notificationChannel: "TELEGRAM",
    lastRunDate: "2026-07-15",
    nextScheduledDate: "2026-08-15", // overdue
    isActive: true,
    notes: "Pemeriksaan tanggal kedaluwarsa kit medis darurat dan tenda pengungsian.",
    createdAt: "2026-07-01",
  },
];

/**
 * Calculates the next scheduled audit date based on frequency or interval days
 */
export function calculateNextScheduledDate(
  frequency: AuditFrequency,
  baseDateStr?: string,
  customIntervalDays?: number
): string {
  const base = baseDateStr ? new Date(baseDateStr) : new Date();
  const safeBase = isNaN(base.getTime()) ? new Date() : base;
  const result = new Date(safeBase);

  if (customIntervalDays && customIntervalDays > 0) {
    result.setDate(result.getDate() + customIntervalDays);
  } else {
    switch (frequency) {
      case "WEEKLY":
        result.setDate(result.getDate() + 7);
        break;
      case "BIWEEKLY":
        result.setDate(result.getDate() + 14);
        break;
      case "MONTHLY":
        result.setDate(result.getDate() + 30);
        break;
      case "QUARTERLY":
        result.setDate(result.getDate() + 90);
        break;
      case "ACTIVITY_DYNAMIC":
      default:
        result.setDate(result.getDate() + 21);
        break;
    }
  }

  return result.toISOString().split("T")[0];
}

/**
 * Evaluates audit health, time elapsed, and inventory activity level for a single warehouse
 */
export function evaluateWarehouseAuditHealth(
  warehouse: Warehouse,
  opnames: StockOpnameSession[],
  products: Product[],
  movementLogs: StockMovementLog[],
  scheduleRules: AuditScheduleRule[]
): WarehouseAuditHealth {
  const now = new Date();

  // 1. Find matched rules for this warehouse
  const matchedRule = scheduleRules.find(
    (r) => r.isActive && (r.warehouseId === warehouse.id || r.warehouseId === "ALL")
  );

  // 2. Find historical opname sessions for this warehouse
  const whOpnames = opnames
    .filter((s) => s.warehouseId === warehouse.id)
    .sort((a, b) => new Date(b.auditDate).getTime() - new Date(a.auditDate).getTime());

  const latestOpname = whOpnames[0];
  let daysSinceLastAudit = 999;
  let lastAuditDateStr: string | undefined = undefined;
  let lastAuditDateObj: Date | null = null;

  if (latestOpname && latestOpname.auditDate) {
    lastAuditDateStr = latestOpname.auditDate;
    const parsed = new Date(latestOpname.auditDate);
    if (!isNaN(parsed.getTime())) {
      lastAuditDateObj = parsed;
      const diffMs = now.getTime() - parsed.getTime();
      daysSinceLastAudit = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
    }
  }

  // 3. Movement logs activity analysis since last audit (or within past 30 days if never audited)
  const activityCutoff = lastAuditDateObj
    ? lastAuditDateObj
    : new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const relevantLogs = movementLogs.filter((log) => {
    if (log.warehouseId !== warehouse.id) return false;
    const logDate = new Date(log.timestamp);
    if (isNaN(logDate.getTime())) return true;
    return logDate >= activityCutoff;
  });

  const movementsCountSinceLastAudit = relevantLogs.length;
  const unitsMovedSinceLastAudit = relevantLogs.reduce(
    (acc, log) => acc + Math.abs(log.qtyChanged),
    0
  );

  // 4. Products & inventory totals in this warehouse
  let totalProductsCount = 0;
  let totalStockUnits = 0;
  let totalInventoryValue = 0;
  const categoryActivity: Record<string, number> = {};

  products.forEach((p) => {
    const qty = p.stocks[warehouse.id] || 0;
    if (qty > 0) {
      totalProductsCount += 1;
      totalStockUnits += qty;
      totalInventoryValue += qty * p.unitCost;
      categoryActivity[p.category] = (categoryActivity[p.category] || 0) + qty;
    }
  });

  // Find most prominent category
  let recommendedCategoryFocus = "ALL";
  let maxCatQty = 0;
  Object.entries(categoryActivity).forEach(([cat, qty]) => {
    if (qty > maxCatQty) {
      maxCatQty = qty;
      recommendedCategoryFocus = cat;
    }
  });

  // 5. Activity Thresholds
  const movementThreshold = matchedRule?.activityThresholdMovements || 10;
  const maxIntervalDays = matchedRule?.intervalDays || 30;

  // 6. Urgency Score Calculation (0 - 100)
  let score = 0;

  // Elapsed time component (up to 45 pts)
  if (daysSinceLastAudit >= 999) {
    score += 45; // Never audited
  } else if (daysSinceLastAudit >= maxIntervalDays * 1.5) {
    score += 45;
  } else if (daysSinceLastAudit >= maxIntervalDays) {
    score += 35;
  } else if (daysSinceLastAudit >= maxIntervalDays * 0.75) {
    score += 20;
  } else {
    score += Math.min(15, Math.floor((daysSinceLastAudit / maxIntervalDays) * 15));
  }

  // Inventory Movement Activity component (up to 40 pts)
  if (movementsCountSinceLastAudit >= movementThreshold * 1.5) {
    score += 40;
  } else if (movementsCountSinceLastAudit >= movementThreshold) {
    score += 30;
  } else if (movementsCountSinceLastAudit >= movementThreshold * 0.5) {
    score += 15;
  } else if (movementsCountSinceLastAudit > 0) {
    score += 8;
  }

  // Large quantity shift (up to 15 pts)
  if (unitsMovedSinceLastAudit >= 300) {
    score += 15;
  } else if (unitsMovedSinceLastAudit >= 100) {
    score += 8;
  }

  // Past discrepancy history penalty (up to 10 pts)
  if (latestOpname && latestOpname.totalDiscrepancies > 0) {
    score += 10;
  }

  // Cap score
  const urgencyScore = Math.min(100, Math.max(0, score));

  // 7. Determine Inspection Flag
  let flag: InspectionFlagType = "HEALTHY_UP_TO_DATE";
  let flagReason = "Kondisi audit optimal & pergerakan barang dalam batas wajar.";

  const nextDateStr = matchedRule?.nextScheduledDate;
  const isScheduledOverdue = nextDateStr ? new Date(nextDateStr) < now : false;

  if (
    daysSinceLastAudit >= 999 ||
    daysSinceLastAudit >= maxIntervalDays * 1.3 ||
    (isScheduledOverdue && daysSinceLastAudit >= maxIntervalDays) ||
    urgencyScore >= 75
  ) {
    flag = "CRITICAL_OVERDUE";
    if (daysSinceLastAudit >= 999) {
      flagReason = "Gudang belum pernah diaudit. Diperlukan inspeksi awal segera.";
    } else if (isScheduledOverdue) {
      flagReason = `Jadwal audit telah terlewati (${daysSinceLastAudit} hari lalu) dengan ${movementsCountSinceLastAudit} mutasi barang.`;
    } else {
      flagReason = `Sudah ${daysSinceLastAudit} hari tanpa audit fisik (ambang batas: ${maxIntervalDays} hari).`;
    }
  } else if (movementsCountSinceLastAudit >= movementThreshold || unitsMovedSinceLastAudit >= 250) {
    flag = "ACTIVITY_SPIKE";
    flagReason = `Terdeteksi lonjakan ${movementsCountSinceLastAudit} transaksi mutasi (${unitsMovedSinceLastAudit} unit) sejak audit terakhir. Potensi selisih fisik meningkat.`;
  } else if (
    daysSinceLastAudit >= maxIntervalDays * 0.75 ||
    (nextDateStr &&
      Math.abs(new Date(nextDateStr).getTime() - now.getTime()) / (1000 * 60 * 60 * 24) <= 5)
  ) {
    flag = "DUE_SOON";
    flagReason = `Mendekati jadwal audit berkala (${daysSinceLastAudit}/${maxIntervalDays} hari berjalan).`;
  } else {
    flag = "HEALTHY_UP_TO_DATE";
    flagReason = `Baru diaudit ${daysSinceLastAudit} hari lalu (${movementsCountSinceLastAudit} transaksi mutasi). Kepatuhan terjaga.`;
  }

  return {
    warehouseId: warehouse.id,
    warehouseName: warehouse.name,
    warehouseCode: warehouse.code,
    warehouseCity: warehouse.city,
    warehouseType: warehouse.type,
    lastAuditDate: lastAuditDateStr,
    daysSinceLastAudit,
    lastAuditSessionNumber: latestOpname?.sessionNumber,
    lastAuditDiscrepancies: latestOpname?.totalDiscrepancies,
    movementsCountSinceLastAudit,
    unitsMovedSinceLastAudit,
    totalProductsCount,
    totalStockUnits,
    totalInventoryValue,
    urgencyScore,
    flag,
    flagReason,
    matchedRule,
    nextScheduledDate: matchedRule?.nextScheduledDate,
    recommendedCategoryFocus,
  };
}

/**
 * Returns visual styling and labels for each inspection flag
 */
export function getInspectionFlagBadge(flag: InspectionFlagType): {
  label: string;
  badgeClass: string;
  bgClass: string;
  borderClass: string;
  dotColor: string;
  textColor: string;
  iconName: string;
} {
  switch (flag) {
    case "CRITICAL_OVERDUE":
      return {
        label: "🚨 Inspeksi Mendesak (Overdue)",
        badgeClass: "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200 dark:border-rose-800",
        bgClass: "bg-rose-50/70 dark:bg-rose-950/20",
        borderClass: "border-rose-300 dark:border-rose-800/80",
        dotColor: "bg-rose-500",
        textColor: "text-rose-700 dark:text-rose-400",
        iconName: "AlertTriangle",
      };
    case "ACTIVITY_SPIKE":
      return {
        label: "⚡ Lonjakan Aktivitas Mutasi",
        badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800",
        bgClass: "bg-amber-50/70 dark:bg-amber-950/20",
        borderClass: "border-amber-300 dark:border-amber-800/80",
        dotColor: "bg-amber-500",
        textColor: "text-amber-700 dark:text-amber-400",
        iconName: "Zap",
      };
    case "DUE_SOON":
      return {
        label: "📅 Jadwal Segera (Due Soon)",
        badgeClass: "bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300 border-blue-200 dark:border-blue-800",
        bgClass: "bg-blue-50/50 dark:bg-blue-950/20",
        borderClass: "border-blue-200 dark:border-blue-800/60",
        dotColor: "bg-blue-500",
        textColor: "text-blue-700 dark:text-blue-400",
        iconName: "Clock",
      };
    case "HEALTHY_UP_TO_DATE":
    default:
      return {
        label: "✓ Optimal & Terverifikasi",
        badgeClass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
        bgClass: "bg-emerald-50/40 dark:bg-emerald-950/10",
        borderClass: "border-emerald-200 dark:border-emerald-800/50",
        dotColor: "bg-emerald-500",
        textColor: "text-emerald-700 dark:text-emerald-400",
        iconName: "CheckCircle2",
      };
  }
}
