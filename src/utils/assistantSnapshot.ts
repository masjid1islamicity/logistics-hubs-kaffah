import {
  AssistantActionProposal,
  Product,
  Warehouse,
  StockTransfer,
  StockOpnameSession,
  StockMovementLog,
  Supplier,
  PurchaseOrder,
  SDGGoalId,
  SDGInitiative,
  SDGTargetConfig,
} from "../types";
import { computeSDGAnalytics } from "./sdgAnalytics";
import {
  exportInventoryToCSV,
  exportInventoryValuationPDF,
  exportStockMovementsPDF,
} from "./exportUtils";
import { exportSDGImpactPDF } from "./pdfReportUtils";
import { formatNumber } from "./formatters";

export function buildAssistantLiveSnapshot(params: {
  warehouses: Warehouse[];
  products: Product[];
  transfers: StockTransfer[];
  opnames: StockOpnameSession[];
  logs: StockMovementLog[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  sdgInitiatives: SDGInitiative[];
  sdgTargets: SDGTargetConfig[];
  activeWarehouseId: string;
  activeTab: string;
}) {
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
    activeTab,
  } = params;

  const sdgSummary = computeSDGAnalytics({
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
  });

  return {
    activeTab,
    activeWarehouseId,
    warehouses: warehouses.map((w) => ({
      id: w.id,
      code: w.code,
      name: w.name,
      city: w.city,
      type: w.type,
      occupancyPct: w.currentOccupancyPercent,
      managerName: w.managerName,
    })),
    products: products.map((p) => {
      const totalStock = Object.values(p.stocks).reduce<number>((s, q) => s + Number(q || 0), 0);
      return {
        id: p.id,
        sku: p.sku,
        name: p.name,
        category: p.category,
        unit: p.unit,
        unitCost: p.unitCost,
        minStockAlert: p.minStockAlert,
        totalStock,
        isHalalCertified: p.isHalalCertified,
        expiryDate: p.expiryDate || null,
        stocksByWarehouse: p.stocks,
      };
    }),
    transfers: transfers.slice(0, 12).map((t) => ({
      id: t.id,
      transferNumber: t.transferNumber,
      suratJalanNumber: t.suratJalanNumber,
      sourceWarehouseId: t.sourceWarehouseId,
      targetWarehouseId: t.targetWarehouseId,
      status: t.status,
      driverName: t.driverName,
      itemsCount: t.items.length,
    })),
    opnames: opnames.slice(0, 8).map((o) => ({
      id: o.id,
      sessionNumber: o.sessionNumber,
      warehouseId: o.warehouseId,
      title: o.title,
      status: o.status,
      auditDate: o.auditDate,
      totalDiscrepancies: o.totalDiscrepancies,
      totalVarianceValue: o.totalVarianceValue,
    })),
    suppliers: suppliers.map((s) => ({
      id: s.id,
      code: s.code,
      name: s.name,
      category: s.category,
      status: s.status,
      isHalalCertified: s.isHalalCertified,
      averageLeadTimeDays: s.averageLeadTimeDays,
      onTimeDeliveryRate: s.onTimeDeliveryRate,
    })),
    purchaseOrders: purchaseOrders.slice(0, 10).map((po) => ({
      id: po.id,
      poNumber: po.poNumber,
      supplierName: po.supplierName,
      destinationWarehouseId: po.destinationWarehouseId,
      status: po.status,
      expectedDeliveryDate: po.expectedDeliveryDate,
      grandTotalAmount: po.grandTotalAmount,
    })),
    sdgSummary: {
      overallScore: sdgSummary.overallScore,
      totalBeneficiaries: sdgSummary.totalBeneficiaries,
      totalWasteReducedKg: sdgSummary.totalWasteReducedKg,
      totalCo2SavedKg: sdgSummary.totalCo2SavedKg,
      halalCompliancePct: sdgSummary.halalCompliancePct,
      opnameAccuracyPct: sdgSummary.opnameAccuracyPct,
      goals: sdgSummary.goalScores.map((g) => ({
        goalId: g.goalId,
        code: g.code,
        titleId: g.titleId,
        score: g.score,
        targetScore: g.targetScore,
      })),
    },
  };
}

export function describeProposedAction(
  proposal: AssistantActionProposal,
  warehouses: Warehouse[],
  products: Product[]
): { title: string; subtitle: string; ctaLabel: string } {
  const args = proposal.args || {};

  if (proposal.toolName === "propose_navigation") {
    const wh = args.warehouseId
      ? warehouses.find((w) => w.id === args.warehouseId)?.name
      : null;
    return {
      title: args.label || `Buka Modul ${args.tab || "Dashboard"}`,
      subtitle: wh ? `Filter gudang: ${wh}` : `Navigasi langsung ke halaman ${args.tab}`,
      ctaLabel: "Buka Halaman",
    };
  }

  if (proposal.toolName === "propose_draft_transfer") {
    const src = warehouses.find((w) => w.id === args.sourceWarehouseId)?.name || args.sourceWarehouseId;
    const tgt = warehouses.find((w) => w.id === args.targetWarehouseId)?.name || args.targetWarehouseId;
    const itemsList = Array.isArray(args.items) ? args.items : [];
    const summaryItems = itemsList
      .map((it: any) => {
        const prod = products.find((p) => p.id === it.productId || p.sku === it.productId);
        return `${prod?.name || it.productId} (${formatNumber(Number(it.qty || 0))} ${prod?.unit || "Unit"})`;
      })
      .join(", ");
    return {
      title: `Buat Draf Transfer: ${src} → ${tgt}`,
      subtitle: summaryItems || args.notes || "Draf Surat Jalan Transfer Antar-Gudang",
      ctaLabel: "Buat Draf Transfer",
    };
  }

  if (proposal.toolName === "propose_opname_session") {
    const wh = warehouses.find((w) => w.id === args.warehouseId)?.name || args.warehouseId;
    return {
      title: args.title || `Mulai Audit Opname (${wh})`,
      subtitle: `Gudang: ${wh} · Auditor: ${args.auditorName || "Tim Audit WMS"}`,
      ctaLabel: "Buka Sesi Opname",
    };
  }

  if (proposal.toolName === "propose_sdg_initiative") {
    const wh = warehouses.find((w) => w.id === args.warehouseId)?.name || args.warehouseId;
    return {
      title: args.title || "Catat Inisiatif SDGs",
      subtitle: `${args.sdgGoalId || "SDG"} · ${wh} · ${formatNumber(Number(args.beneficiariesCount || 0))} penerima`,
      ctaLabel: "Simpan Program SDGs",
    };
  }

  if (proposal.toolName === "propose_report_export") {
    return {
      title: args.label || `Unduh Laporan ${args.reportType || "Logistik"}`,
      subtitle: "Ekspor dokumen resmi Islamicity Logistics Hub",
      ctaLabel: "Unduh Sekarang",
    };
  }

  return {
    title: "Jalankan Aksi ERP",
    subtitle: proposal.toolName,
    ctaLabel: "Jalankan",
  };
}

export function executeAssistantAction(params: {
  proposal: AssistantActionProposal;
  onNavigate: (tab: any) => void;
  logistics: {
    warehouses: Warehouse[];
    products: Product[];
    logs: StockMovementLog[];
    transfers: StockTransfer[];
    opnames: StockOpnameSession[];
    suppliers: Supplier[];
    purchaseOrders: PurchaseOrder[];
    sdgInitiatives: SDGInitiative[];
    sdgTargets: SDGTargetConfig[];
    activeWarehouseId: string;
    setActiveWarehouseId: (id: string) => void;
    createTransfer: (
      transfer: Omit<
        StockTransfer,
        "id" | "transferNumber" | "suratJalanNumber" | "status" | "requestDate"
      >
    ) => StockTransfer;
    createOpnameSession: (
      warehouseId: string,
      title: string,
      auditorName: string,
      categoryFilter?: string
    ) => StockOpnameSession;
    addSdgInitiative: (initiative: Omit<SDGInitiative, "id">) => SDGInitiative;
  };
}): string {
  const { proposal, onNavigate, logistics } = params;
  const args = proposal.args || {};

  switch (proposal.toolName) {
    case "propose_navigation": {
      if (args.warehouseId && (args.warehouseId === "ALL" || logistics.warehouses.some((w) => w.id === args.warehouseId))) {
        logistics.setActiveWarehouseId(args.warehouseId);
      }
      if (args.tab) {
        onNavigate(args.tab);
      }
      return `Navigasi ke modul ${args.tab || "tujuan"} berhasil.`;
    }

    case "propose_draft_transfer": {
      const srcId = args.sourceWarehouseId || logistics.warehouses[0]?.id || "wh-01";
      const tgtId =
        args.targetWarehouseId ||
        logistics.warehouses.find((w) => w.id !== srcId)?.id ||
        "wh-02";
      const rawItems = Array.isArray(args.items) ? args.items : [];
      const transferItems = rawItems
        .map((it: any) => {
          const prod = logistics.products.find(
            (p) => p.id === it.productId || p.sku === it.productId
          );
          if (!prod) return null;
          const qty = Math.max(1, Number(it.qty || 1));
          return {
            productId: prod.id,
            productName: prod.name,
            sku: prod.sku,
            unit: prod.unit,
            qtyRequested: qty,
            qtyDispatched: 0,
            qtyReceived: 0,
          };
        })
        .filter(Boolean) as StockTransfer["items"];

      if (transferItems.length === 0) {
        onNavigate("transfers");
        return "Tidak ada SKU valid pada draf; membuka modul Transfer untuk input manual.";
      }

      const created = logistics.createTransfer({
        sourceWarehouseId: srcId,
        targetWarehouseId: tgtId,
        driverName: "Menunggu Penugasan Driver",
        driverPhone: "-",
        vehiclePlate: "TBD",
        vehicleType: "Truk Box Logistik",
        createdBy: "Asisten Virtual Cerdas",
        notes: args.notes || "Draf dibuat via Asisten Virtual Cerdas",
        items: transferItems,
      });

      onNavigate("transfers");
      return `Draf transfer ${created.suratJalanNumber} berhasil dibuat dan dibuka di halaman Transfer.`;
    }

    case "propose_opname_session": {
      const whId = args.warehouseId || logistics.warehouses[0]?.id || "wh-01";
      const session = logistics.createOpnameSession(
        whId,
        args.title || "Audit Stok Opname (Via Asisten Virtual)",
        args.auditorName || "Tim Audit WMS",
        args.categoryFilter && args.categoryFilter !== "ALL" ? args.categoryFilter : undefined
      );
      onNavigate("opname");
      return `Sesi Audit ${session.sessionNumber} berhasil dibuat (${session.totalItemsAudited} SKU).`;
    }

    case "propose_sdg_initiative": {
      const goalId: SDGGoalId = args.sdgGoalId || "SDG_12";
      const whId = args.warehouseId || logistics.warehouses[0]?.id || "wh-01";
      const created = logistics.addSdgInitiative({
        sdgGoalId: goalId,
        title: args.title || "Program Keberlanjutan Logistik",
        warehouseId: whId,
        date: new Date().toISOString().split("T")[0],
        beneficiariesCount: Math.max(0, Number(args.beneficiariesCount || 100)),
        wasteReducedKg: Math.max(0, Number(args.wasteReducedKg || 25)),
        co2SavedKg: Math.max(0, Number(args.co2SavedKg || 30)),
        status: "ACTIVE",
        picName: "Tim Operasional Hub",
        notes: args.notes || "Dicatat melalui Asisten Virtual Cerdas",
      });
      onNavigate("sdgs");
      return `Inisiatif SDGs "${created.title}" berhasil disimpan.`;
    }

    case "propose_report_export": {
      const reportType = args.reportType;
      if (reportType === "INVENTORY_PDF") {
        const file = exportInventoryValuationPDF(
          logistics.products,
          logistics.warehouses,
          logistics.activeWarehouseId
        );
        return `Laporan PDF ${file} berhasil diunduh.`;
      }
      if (reportType === "INVENTORY_CSV") {
        exportInventoryToCSV(
          logistics.products,
          logistics.warehouses,
          logistics.activeWarehouseId
        );
        return "Laporan CSV Inventaris berhasil diunduh.";
      }
      if (reportType === "MOVEMENTS_PDF") {
        const activeWh = logistics.warehouses.find((w) => w.id === logistics.activeWarehouseId);
        const file = exportStockMovementsPDF(
          logistics.logs,
          logistics.warehouses,
          { activeWhName: activeWh?.name || "Semua Gudang" },
          logistics.products
        );
        return `Laporan Mutasi PDF ${file} berhasil diunduh.`;
      }
      if (reportType === "SDG_PDF") {
        const summary = computeSDGAnalytics({
          products: logistics.products,
          warehouses: logistics.warehouses,
          logs: logistics.logs,
          transfers: logistics.transfers,
          opnames: logistics.opnames,
          suppliers: logistics.suppliers,
          purchaseOrders: logistics.purchaseOrders,
          sdgInitiatives: logistics.sdgInitiatives,
          sdgTargets: logistics.sdgTargets,
          activeWarehouseId: logistics.activeWarehouseId,
        });
        const file = exportSDGImpactPDF(
          summary,
          logistics.sdgInitiatives,
          logistics.warehouses,
          logistics.activeWarehouseId
        );
        return `Laporan Dampak SDGs ${file} berhasil diunduh.`;
      }
      return "Ekspor selesai.";
    }

    default:
      return "Aksi tidak dikenali.";
  }
}
