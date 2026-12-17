import {
  Product,
  Warehouse,
  StockMovementLog,
  StockTransfer,
  StockOpnameSession,
  Supplier,
  PurchaseOrder,
  SDGGoalId,
  SDGInitiative,
  SDGTargetConfig,
} from "../types";
import { downloadCSV } from "./exportUtils";
import { formatCurrency, formatNumber } from "./formatters";

export interface SDGGoalMeta {
  id: SDGGoalId;
  code: string;
  number: number;
  titleId: string;
  titleEn: string;
  pillar: "Sosial & Kemanusiaan" | "Tata Kelola & Ekonomi Hijau" | "Kemitraan & Iklim";
  description: string;
  colorHex: string;
  formulaLabel: string;
}

export const SDG_GOALS_META: SDGGoalMeta[] = [
  {
    id: "SDG_2",
    code: "SDG 2",
    number: 2,
    titleId: "Tanpa Kelaparan",
    titleEn: "Zero Hunger",
    pillar: "Sosial & Kemanusiaan",
    description:
      "Ketahanan cadangan sembako & pangan halal, penyaluran paket dhuafa, serta kesiapan stok beras/minyak.",
    colorHex: "#DDA63A",
    formulaLabel: "Kecukupan stok sembako + distribusi pangan + program SDG 2",
  },
  {
    id: "SDG_3",
    code: "SDG 3",
    number: 3,
    titleId: "Kehidupan Sehat & Sejahtera",
    titleEn: "Good Health & Well-Being",
    pillar: "Sosial & Kemanusiaan",
    description:
      "Kesiapsiagaan kit medis tanggap bencana, obat-obatan halal, dan logistik kesehatan posko.",
    colorHex: "#4C9F38",
    formulaLabel: "Rasio aman stok medis + respons logistik kesehatan + program SDG 3",
  },
  {
    id: "SDG_4",
    code: "SDG 4",
    number: 4,
    titleId: "Pendidikan Berkualitas",
    titleEn: "Quality Education",
    pillar: "Sosial & Kemanusiaan",
    description:
      "Distribusi wakaf Mushaf Al-Qur'an, buku dakwah, dan sarana literasi pesantren & majelis taklim.",
    colorHex: "#C5192D",
    formulaLabel: "Volume stok & penyaluran literasi dakwah + program SDG 4",
  },
  {
    id: "SDG_6",
    code: "SDG 6",
    number: 6,
    titleId: "Air Bersih & Sanitasi Layak",
    titleEn: "Clean Water & Sanitation",
    pillar: "Sosial & Kemanusiaan",
    description:
      "Ketersediaan sarana sanitasi masjid, pembersih tempat wudhu bebas najis, dan program refill jerigen.",
    colorHex: "#26BDE2",
    formulaLabel: "Ketersediaan item sanitasi fasilitas + program SDG 6",
  },
  {
    id: "SDG_12",
    code: "SDG 12",
    number: 12,
    titleId: "Konsumsi & Produksi Bertanggung Jawab",
    titleEn: "Responsible Consumption & Production",
    pillar: "Tata Kelola & Ekonomi Hijau",
    description:
      "Kepatuhan sertifikasi Halal, akurasi stok opname, pencegahan barang rusak/kadaluarsa (FEFO), & minimasi susut.",
    colorHex: "#BF8B2E",
    formulaLabel: "Sertifikasi Halal + akurasi opname + rasio zero write-off & FEFO",
  },
  {
    id: "SDG_13",
    code: "SDG 13",
    number: 13,
    titleId: "Penanganan Perubahan Iklim",
    titleEn: "Climate Action",
    pillar: "Kemitraan & Iklim",
    description:
      "Konsolidasi pengiriman antar-gudang, efisiensi rute armada, dan penghematan emisi karbon (kg CO2e).",
    colorHex: "#3F7E44",
    formulaLabel: "Efisiensi transfer tuntas + reduksi emisi CO2 inisiatif logistik",
  },
  {
    id: "SDG_17",
    code: "SDG 17",
    number: 17,
    titleId: "Kemitraan untuk Mencapai Tujuan",
    titleEn: "Partnerships for the Goals",
    pillar: "Kemitraan & Iklim",
    description:
      "Kemitraan pemasok lokal & bersertifikat Halal, ketepatan waktu pengiriman PO (OTD), dan kolaborasi multi-hub.",
    colorHex: "#19486A",
    formulaLabel: "Rasio pemasok aktif & halal + On-Time Delivery Rate PO + program SDG 17",
  },
];

export interface SDGGoalScore {
  goalId: SDGGoalId;
  code: string;
  titleId: string;
  titleEn: string;
  pillar: SDGGoalMeta["pillar"];
  description: string;
  colorHex: string;
  score: number; // 0 - 100
  targetScore: number; // 0 - 100
  gapToTarget: number;
  stockUnits: number;
  stockValue: number;
  stockValueMillions: number;
  outboundUnits: number;
  initiativesCount: number;
  completedInitiativesCount: number;
  activeInitiativesCount: number;
  beneficiaries: number;
  wasteReducedKg: number;
  co2SavedKg: number;
  primaryMetricText: string;
  metricBreakdown: string;
}

export interface ExpiryRiskItem {
  productId: string;
  sku: string;
  name: string;
  category: string;
  expiryDate: string;
  daysRemaining: number;
  stockQty: number;
  unit: string;
  estimatedValue: number;
  urgencyLevel: "KRITIS" | "PERHATIAN" | "TERKONTROL";
}

export interface SDGAnalyticsSummary {
  overallScore: number;
  targetOverallScore: number;
  totalBeneficiaries: number;
  totalWasteReducedKg: number;
  totalCo2SavedKg: number;
  halalCompliancePct: number;
  opnameAccuracyPct: number;
  supplierOnTimePct: number;
  totalImpactValuation: number;
  goalScores: SDGGoalScore[];
  expiryRiskItems: ExpiryRiskItem[];
  activeWarehouseLabel: string;
}

function getStockQty(product: Product, activeWarehouseId: string): number {
  if (activeWarehouseId === "ALL") {
    return Object.values(product.stocks).reduce<number>((sum, q) => sum + Number(q || 0), 0);
  }
  return Number(product.stocks[activeWarehouseId] || 0);
}

function clampScore(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function computeSDGAnalytics(params: {
  products: Product[];
  warehouses: Warehouse[];
  logs: StockMovementLog[];
  transfers: StockTransfer[];
  opnames: StockOpnameSession[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  sdgInitiatives: SDGInitiative[];
  sdgTargets: SDGTargetConfig[];
  activeWarehouseId: string;
}): SDGAnalyticsSummary {
  const {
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
  } = params;

  const activeWh = warehouses.find((w) => w.id === activeWarehouseId);
  const activeWarehouseLabel = activeWh
    ? `${activeWh.name} (${activeWh.city})`
    : `Konsolidasi ${warehouses.length} Gudang Hub`;

  // Scoped records
  const scopedLogs =
    activeWarehouseId === "ALL"
      ? logs
      : logs.filter((l) => l.warehouseId === activeWarehouseId);

  const scopedTransfers =
    activeWarehouseId === "ALL"
      ? transfers
      : transfers.filter(
          (t) =>
            t.sourceWarehouseId === activeWarehouseId ||
            t.targetWarehouseId === activeWarehouseId
        );

  const scopedOpnames =
    activeWarehouseId === "ALL"
      ? opnames
      : opnames.filter((o) => o.warehouseId === activeWarehouseId);

  const scopedInitiatives =
    activeWarehouseId === "ALL"
      ? sdgInitiatives
      : sdgInitiatives.filter((i) => i.warehouseId === activeWarehouseId);

  const scopedPOs =
    activeWarehouseId === "ALL"
      ? purchaseOrders
      : purchaseOrders.filter((po) => po.destinationWarehouseId === activeWarehouseId);

  // Build product lookup
  const productMap = new Map<string, Product>();
  products.forEach((p) => {
    productMap.set(p.id, p);
    productMap.set(p.sku, p);
  });

  // Global operational compliance metrics
  const halalCertifiedCount = products.filter((p) => p.isHalalCertified).length;
  const halalCompliancePct =
    products.length > 0 ? Math.round((halalCertifiedCount / products.length) * 100) : 100;

  let totalAuditedItems = 0;
  let totalDiscrepancies = 0;
  scopedOpnames.forEach((op) => {
    totalAuditedItems += op.totalItemsAudited || op.items.length || 0;
    totalDiscrepancies += op.totalDiscrepancies || 0;
  });
  const opnameAccuracyPct =
    totalAuditedItems > 0
      ? clampScore(((totalAuditedItems - totalDiscrepancies) / totalAuditedItems) * 100)
      : 95;

  const activeSuppliers = suppliers.filter(
    (s) => s.status === "ACTIVE" || s.status === "PREFERRED_PARTNER"
  );
  const supplierOnTimePct =
    activeSuppliers.length > 0
      ? Math.round(
          activeSuppliers.reduce((acc, s) => acc + (s.onTimeDeliveryRate || 0), 0) /
            activeSuppliers.length
        )
      : 90;

  // Map products & movements by category
  const getCategoryStats = (categories: Product["category"][]) => {
    const catProducts = products.filter((p) => categories.includes(p.category));
    let stockUnits = 0;
    let stockValue = 0;
    let healthyCount = 0;

    catProducts.forEach((p) => {
      const qty = getStockQty(p, activeWarehouseId);
      stockUnits += qty;
      stockValue += qty * p.unitCost;
      const threshold =
        activeWarehouseId === "ALL"
          ? p.minStockAlert
          : Math.max(1, Math.round(p.minStockAlert / Math.max(1, warehouses.length * 0.5)));
      if (qty > threshold) healthyCount++;
    });

    let outboundUnits = 0;
    scopedLogs.forEach((l) => {
      const prod = productMap.get(l.productId) || productMap.get(l.sku);
      if (prod && categories.includes(prod.category)) {
        if (
          l.type === "OUTBOUND_DISTRIBUTION" ||
          l.type === "TRANSFER_OUT" ||
          l.qtyChanged < 0
        ) {
          outboundUnits += Math.abs(l.qtyChanged);
        }
      }
    });

    const healthRatioPct =
      catProducts.length > 0 ? Math.round((healthyCount / catProducts.length) * 100) : 70;

    return {
      skuCount: catProducts.length,
      stockUnits,
      stockValue,
      outboundUnits,
      healthRatioPct,
    };
  };

  // Waste/disposal & write-off checks for SDG 12
  const writeOffLogs = scopedLogs.filter(
    (l) => l.type === "DAMAGED_WRITE_OFF" || l.type === "OUTBOUND_DISPOSAL"
  );
  const writeOffUnits = writeOffLogs.reduce((sum, l) => sum + Math.abs(l.qtyChanged), 0);
  const totalMovedUnits = scopedLogs.reduce((sum, l) => sum + Math.abs(l.qtyChanged), 0);
  const zeroWasteRatePct =
    totalMovedUnits > 0
      ? clampScore(100 - (writeOffUnits / Math.max(1, totalMovedUnits)) * 150)
      : 98;

  // Transfer consolidation & completion for SDG 13
  const nonCancelledTransfers = scopedTransfers.filter((t) => t.status !== "CANCELLED");
  const completedTransfers = nonCancelledTransfers.filter(
    (t) => t.status === "DELIVERED_COMPLETED"
  );
  const multiItemTransfers = nonCancelledTransfers.filter((t) => t.items.length >= 2);
  const transferUnitsTotal = nonCancelledTransfers.reduce(
    (acc, t) =>
      acc + t.items.reduce((s, it) => s + Number(it.qtyDispatched || it.qtyRequested || 0), 0),
    0
  );
  const transferValueTotal = nonCancelledTransfers.reduce((acc, t) => {
    return (
      acc +
      t.items.reduce((s, it) => {
        const prod = productMap.get(it.productId) || productMap.get(it.sku);
        const qty = Number(it.qtyDispatched || it.qtyRequested || 0);
        return s + qty * (prod?.unitCost || 0);
      }, 0)
    );
  }, 0);

  // Expiry Risk Monitor (SDG 12 FEFO)
  const nowMs = Date.now();
  const expiryRiskItems: ExpiryRiskItem[] = products
    .filter((p) => Boolean(p.expiryDate))
    .map((p) => {
      const qty = getStockQty(p, activeWarehouseId);
      const expMs = new Date(p.expiryDate!).getTime();
      const daysRemaining = Math.ceil((expMs - nowMs) / (1000 * 60 * 60 * 24));
      const urgencyLevel: ExpiryRiskItem["urgencyLevel"] =
        daysRemaining <= 45 ? "KRITIS" : daysRemaining <= 120 ? "PERHATIAN" : "TERKONTROL";
      return {
        productId: p.id,
        sku: p.sku,
        name: p.name,
        category: p.category,
        expiryDate: p.expiryDate!,
        daysRemaining,
        stockQty: qty,
        unit: p.unit,
        estimatedValue: qty * p.unitCost,
        urgencyLevel,
      };
    })
    .filter((item) => item.stockQty > 0)
    .sort((a, b) => a.daysRemaining - b.daysRemaining);

  const totalAllStockValue = products.reduce(
    (sum, p) => sum + getStockQty(p, activeWarehouseId) * p.unitCost,
    0
  );
  const totalAllStockUnits = products.reduce(
    (sum, p) => sum + getStockQty(p, activeWarehouseId),
    0
  );

  const targetMap = new Map<SDGGoalId, number>();
  sdgTargets.forEach((t) => targetMap.set(t.goalId, t.targetScore));

  // Build per-goal scorecard
  const goalScores: SDGGoalScore[] = SDG_GOALS_META.map((meta) => {
    const goalInits = scopedInitiatives.filter((i) => i.sdgGoalId === meta.id);
    const completedInits = goalInits.filter((i) => i.status === "COMPLETED").length;
    const activeInits = goalInits.filter((i) => i.status === "ACTIVE").length;
    const beneficiaries = goalInits.reduce((s, i) => s + Number(i.beneficiariesCount || 0), 0);
    const wasteReducedKg = goalInits.reduce((s, i) => s + Number(i.wasteReducedKg || 0), 0);
    const co2SavedKg = goalInits.reduce((s, i) => s + Number(i.co2SavedKg || 0), 0);

    const initBonus = Math.min(20, completedInits * 9 + activeInits * 6 + goalInits.length * 2);

    let score = 70;
    let stockUnits = 0;
    let stockValue = 0;
    let outboundUnits = 0;
    let primaryMetricText = "";
    let metricBreakdown = "";

    if (meta.id === "SDG_2") {
      const cat = getCategoryStats(["SEMBAKO_PANGAN"]);
      stockUnits = cat.stockUnits;
      stockValue = cat.stockValue;
      outboundUnits = cat.outboundUnits;
      const baseStockScore = cat.stockUnits > 0 ? Math.min(68, 42 + cat.healthRatioPct * 0.28) : 30;
      const distBonus = Math.min(14, cat.outboundUnits * 0.15);
      score = clampScore(baseStockScore + distBonus + initBonus);
      primaryMetricText = `${formatNumber(cat.stockUnits)} unit cadangan · ${formatNumber(beneficiaries)} penerima`;
      metricBreakdown = `${cat.skuCount} SKU Pangan Halal · Keluar/Distribusi: ${formatNumber(cat.outboundUnits)} unit`;
    } else if (meta.id === "SDG_3") {
      const cat = getCategoryStats(["LOGISTIK_BANTUAN_MEDIS"]);
      stockUnits = cat.stockUnits;
      stockValue = cat.stockValue;
      outboundUnits = cat.outboundUnits;
      const baseHealth = cat.stockUnits > 0 ? Math.min(72, 48 + cat.healthRatioPct * 0.25) : 32;
      score = clampScore(baseHealth + Math.min(10, cat.outboundUnits * 0.2) + initBonus);
      primaryMetricText = `${formatNumber(cat.stockUnits)} paket medis siaga`;
      metricBreakdown = `${cat.healthRatioPct}% SKU medis di atas batas min · ${formatNumber(beneficiaries)} penerima`;
    } else if (meta.id === "SDG_4") {
      const cat = getCategoryStats(["ALQURAN_LITERATUR"]);
      stockUnits = cat.stockUnits;
      stockValue = cat.stockValue;
      outboundUnits = cat.outboundUnits;
      const baseEdu = cat.stockUnits > 0 ? Math.min(70, 45 + cat.healthRatioPct * 0.25) : 30;
      score = clampScore(baseEdu + Math.min(14, cat.outboundUnits * 0.1) + initBonus);
      primaryMetricText = `${formatNumber(cat.stockUnits)} mushaf/literatur · ${formatNumber(cat.outboundUnits)} tersalurkan`;
      metricBreakdown = `${cat.skuCount} SKU Literasi Dakwah · Valuasi: ${formatCurrency(cat.stockValue)}`;
    } else if (meta.id === "SDG_6") {
      const cat = getCategoryStats(["KEBERSIHAN_FASILITAS"]);
      stockUnits = cat.stockUnits;
      stockValue = cat.stockValue;
      outboundUnits = cat.outboundUnits;
      const baseSan = cat.stockUnits > 0 ? Math.min(68, 44 + cat.healthRatioPct * 0.24) : 32;
      score = clampScore(baseSan + Math.min(10, cat.outboundUnits * 0.2) + initBonus);
      primaryMetricText = `${formatNumber(cat.stockUnits)} unit sanitasi · ${formatNumber(wasteReducedKg)} kg plastik dicegah`;
      metricBreakdown = `Dukungan kebersihan & wudhu bebas najis (${cat.skuCount} SKU)`;
    } else if (meta.id === "SDG_12") {
      stockUnits = totalAllStockUnits;
      stockValue = totalAllStockValue;
      outboundUnits = writeOffUnits;
      score = clampScore(
        halalCompliancePct * 0.35 +
          opnameAccuracyPct * 0.35 +
          zeroWasteRatePct * 0.15 +
          initBonus * 0.75
      );
      primaryMetricText = `${halalCompliancePct}% Halal · ${opnameAccuracyPct}% akurasi opname`;
      metricBreakdown = `Zero-Waste Score ${zeroWasteRatePct}% · ${formatNumber(wasteReducedKg)} kg susut dicegah`;
    } else if (meta.id === "SDG_13") {
      stockUnits = transferUnitsTotal;
      stockValue = transferValueTotal;
      outboundUnits = completedTransfers.length;
      const consolidationRate =
        nonCancelledTransfers.length > 0
          ? Math.round((multiItemTransfers.length / nonCancelledTransfers.length) * 100)
          : 75;
      const completionRate =
        nonCancelledTransfers.length > 0
          ? Math.round((completedTransfers.length / nonCancelledTransfers.length) * 100)
          : 80;
      const co2Factor = Math.min(20, co2SavedKg / 20);
      score = clampScore(consolidationRate * 0.32 + completionRate * 0.36 + co2Factor + initBonus * 0.7);
      primaryMetricText = `${formatNumber(co2SavedKg)} kg CO2e dihemat · ${consolidationRate}% konsolidasi`;
      metricBreakdown = `${completedTransfers.length}/${nonCancelledTransfers.length} rute transfer tuntas · ${formatNumber(transferUnitsTotal)} unit`;
    } else {
      // SDG_17
      const partnerPOs = scopedPOs.filter((po) => po.status !== "CANCELLED");
      const receivedPOs = partnerPOs.filter((po) => po.status === "RECEIVED");
      const poValue = partnerPOs.reduce((s, po) => s + po.grandTotalAmount, 0);
      const halalSuppliers = activeSuppliers.filter((s) => s.isHalalCertified).length;
      const halalVendorPct =
        activeSuppliers.length > 0
          ? Math.round((halalSuppliers / activeSuppliers.length) * 100)
          : 90;
      stockUnits = activeSuppliers.length;
      stockValue = poValue;
      outboundUnits = receivedPOs.length;
      score = clampScore(
        supplierOnTimePct * 0.42 +
          halalVendorPct * 0.32 +
          Math.min(14, warehouses.length * 3) +
          initBonus * 0.65
      );
      primaryMetricText = `${activeSuppliers.length} mitra aktif · ${supplierOnTimePct}% OTD`;
      metricBreakdown = `${halalVendorPct}% pemasok tersertifikasi Halal · ${partnerPOs.length} PO aktif/selesai`;
    }

    const targetScore = targetMap.get(meta.id) ?? 80;

    return {
      goalId: meta.id,
      code: meta.code,
      titleId: meta.titleId,
      titleEn: meta.titleEn,
      pillar: meta.pillar,
      description: meta.description,
      colorHex: meta.colorHex,
      score,
      targetScore,
      gapToTarget: score - targetScore,
      stockUnits,
      stockValue,
      stockValueMillions: Number((stockValue / 1_000_000).toFixed(2)),
      outboundUnits,
      initiativesCount: goalInits.length,
      completedInitiativesCount: completedInits,
      activeInitiativesCount: activeInits,
      beneficiaries,
      wasteReducedKg,
      co2SavedKg,
      primaryMetricText,
      metricBreakdown,
    };
  });

  const overallScore = Math.round(
    goalScores.reduce((acc, g) => acc + g.score, 0) / (goalScores.length || 1)
  );
  const targetOverallScore = Math.round(
    goalScores.reduce((acc, g) => acc + g.targetScore, 0) / (goalScores.length || 1)
  );

  const totalBeneficiaries = scopedInitiatives.reduce(
    (s, i) => s + Number(i.beneficiariesCount || 0),
    0
  );
  const totalWasteReducedKg = scopedInitiatives.reduce(
    (s, i) => s + Number(i.wasteReducedKg || 0),
    0
  );
  const totalCo2SavedKg = scopedInitiatives.reduce(
    (s, i) => s + Number(i.co2SavedKg || 0),
    0
  );

  const totalImpactValuation = goalScores
    .filter((g) => g.goalId !== "SDG_12") // avoid double counting consolidated warehouse stock
    .reduce((sum, g) => sum + g.stockValue, 0);

  return {
    overallScore,
    targetOverallScore,
    totalBeneficiaries,
    totalWasteReducedKg,
    totalCo2SavedKg,
    halalCompliancePct,
    opnameAccuracyPct,
    supplierOnTimePct,
    totalImpactValuation,
    goalScores,
    expiryRiskItems,
    activeWarehouseLabel,
  };
}

function escapeCSV(val: unknown): string {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

export function exportSDGImpactCSV(
  summary: SDGAnalyticsSummary,
  initiatives: SDGInitiative[],
  warehouses: Warehouse[]
): void {
  const dateStr = new Date().toISOString().split("T")[0];

  const lines: string[] = [];

  lines.push(
    [
      "LAPORAN DAMPAK SDGs & KEBERLANJUTAN LOGISTIK - ISLAMICITY LOGISTICS HUB",
      summary.activeWarehouseLabel,
      `Tanggal Cetak: ${new Date().toLocaleString("id-ID")}`,
    ]
      .map(escapeCSV)
      .join(",")
  );
  lines.push("");

  // Section 1: Scorecard 7 Pilar SDGs
  lines.push(
    [
      "Kode SDG",
      "Nama Tujuan SDGs",
      "Pilar",
      "Skor Realisasi (%)",
      "Target (%)",
      "Selisih Target",
      "Unit Terkait",
      "Valuasi / Nilai Terkait (IDR)",
      "Penerima Manfaat",
      "Limbah/Susut Dicegah (Kg)",
      "Emisi CO2 Dihemat (Kg CO2e)",
      "Jumlah Inisiatif",
      "Ringkasan Metrik Operasional",
    ]
      .map(escapeCSV)
      .join(",")
  );

  summary.goalScores.forEach((g) => {
    lines.push(
      [
        g.code,
        `${g.titleId} (${g.titleEn})`,
        g.pillar,
        g.score,
        g.targetScore,
        g.gapToTarget >= 0 ? `+${g.gapToTarget}` : g.gapToTarget,
        g.stockUnits,
        g.stockValue,
        g.beneficiaries,
        g.wasteReducedKg,
        g.co2SavedKg,
        g.initiativesCount,
        `${g.primaryMetricText} | ${g.metricBreakdown}`,
      ]
        .map(escapeCSV)
        .join(",")
    );
  });

  lines.push("");
  lines.push(
    ["--- REKAPITULASI INISIATIF & PROGRAM LAPANGAN SDGs ---"].map(escapeCSV).join(",")
  );
  lines.push(
    [
      "No",
      "Pilar SDG",
      "Judul Inisiatif / Program",
      "Lokasi Gudang",
      "Tanggal",
      "Status",
      "Penerima Manfaat",
      "Limbah Dicegah (Kg)",
      "CO2 Dihemat (Kg)",
      "PIC",
      "Catatan",
    ]
      .map(escapeCSV)
      .join(",")
  );

  initiatives.forEach((init, idx) => {
    const whName = warehouses.find((w) => w.id === init.warehouseId)?.name || init.warehouseId;
    const goalMeta = SDG_GOALS_META.find((m) => m.id === init.sdgGoalId);
    lines.push(
      [
        idx + 1,
        goalMeta ? `${goalMeta.code} - ${goalMeta.titleId}` : init.sdgGoalId,
        init.title,
        whName,
        init.date,
        init.status,
        init.beneficiariesCount,
        init.wasteReducedKg,
        init.co2SavedKg,
        init.picName,
        init.notes || "-",
      ]
        .map(escapeCSV)
        .join(",")
    );
  });

  lines.push("");
  lines.push(["SKOR KEMATANGAN SDGs KESELURUHAN", `${summary.overallScore}%`].map(escapeCSV).join(","));
  lines.push(["TOTAL PENERIMA MANFAAT", summary.totalBeneficiaries].map(escapeCSV).join(","));
  lines.push(["TOTAL LIMBAH/SUSUT DIHINDARI (KG)", summary.totalWasteReducedKg].map(escapeCSV).join(","));
  lines.push(["TOTAL EMISI CO2 DIHEMAT (KG CO2E)", summary.totalCo2SavedKg].map(escapeCSV).join(","));
  lines.push(["TINGKAT KEPATUHAN HALAL", `${summary.halalCompliancePct}%`].map(escapeCSV).join(","));

  downloadCSV(`Laporan_Dampak_SDGs_ILH_${dateStr}.csv`, lines.join("\r\n"));
}
