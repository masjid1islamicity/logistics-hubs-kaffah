import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { Product, Warehouse, StockMovementLog, SDGInitiative } from "../types";
import { SDGAnalyticsSummary, SDG_GOALS_META } from "./sdgAnalytics";
import {
  formatCurrency,
  formatNumber,
  getCategoryLabel,
  getMovementLabel,
} from "./formatters";

export type PdfOrientation = "portrait" | "landscape";

export interface InventoryPDFOptions {
  filename?: string;
  title?: string;
  filterDescription?: string;
  documentNumber?: string;
  signerPrepared?: string;
  signerVerified?: string;
  signerApproved?: string;
  notes?: string;
  orientation?: PdfOrientation;
  includeCategoryBreakdown?: boolean;
}

export interface StockMovementsPDFOptions {
  filename?: string;
  title?: string;
  filterSummary?: string;
  activeWhName?: string;
  documentNumber?: string;
  signerPrepared?: string;
  signerVerified?: string;
  signerApproved?: string;
  notes?: string;
  orientation?: PdfOrientation;
  includeTypeBreakdown?: boolean;
}

/**
 * Helper to draw official ILH letterhead on page 1
 */
function drawLetterhead(
  doc: jsPDF,
  docNumber: string,
  title: string,
  subtitle: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;

  // Top emerald accent bar
  doc.setFillColor(5, 150, 105); // #059669
  doc.rect(0, 0, pageWidth, 3.5, "F");

  // ILH Monogram Badge
  doc.setFillColor(5, 150, 105);
  doc.roundedRect(margin, 9, 12, 12, 2.2, 2.2, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("ILH", margin + 6, 16.5, { align: "center" });

  // Organization Name & Tagline
  doc.setTextColor(15, 23, 42); // #0f172a
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13.5);
  doc.text("ISLAMICITY LOGISTICS HUB", margin + 15, 14.2);

  doc.setTextColor(71, 85, 105); // #475569
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("Sistem ERP & WMS Terpadu Logistik In-House & Distribusi Amanah", margin + 15, 18.2);
  doc.text("Telp: (021) 7890-1234  |  Email: logistik@islamicityhub.id", margin + 15, 21.5);

  // Right Document Metadata
  const nowStr = new Date().toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(5, 150, 105);
  doc.text("DOKUMEN RESMI LOGISTIK (ISO-216)", pageWidth - margin, 12.5, { align: "right" });

  doc.setTextColor(15, 23, 42);
  doc.setFont("courier", "bold");
  doc.setFontSize(8.5);
  doc.text(`No: ${docNumber}`, pageWidth - margin, 16.8, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Dicetak: ${nowStr}`, pageWidth - margin, 21, { align: "right" });

  // Horizontal divider
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.6);
  doc.line(margin, 25, pageWidth - margin, 25);

  // Document Title Block
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  doc.text(title.toUpperCase(), pageWidth / 2, 31.5, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(subtitle, pageWidth / 2, 36, { align: "center" });

  return 40.5;
}

/**
 * Helper to draw 4 KPI summary cards
 */
function drawKPICards(
  doc: jsPDF,
  startY: number,
  cards: {
    label: string;
    value: string;
    subtext?: string;
    fillRgb: [number, number, number];
    borderRgb: [number, number, number];
    valueRgb: [number, number, number];
  }[]
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const gap = 3.5;
  const cardWidth = (pageWidth - margin * 2 - gap * (cards.length - 1)) / cards.length;
  const cardHeight = 17.5;

  cards.forEach((c, idx) => {
    const x = margin + idx * (cardWidth + gap);
    doc.setFillColor(...c.fillRgb);
    doc.setDrawColor(...c.borderRgb);
    doc.setLineWidth(0.35);
    doc.roundedRect(x, startY, cardWidth, cardHeight, 2, 2, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text(c.label.toUpperCase(), x + cardWidth / 2, startY + 5, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(...c.valueRgb);
    doc.text(c.value, x + cardWidth / 2, startY + 11.2, { align: "center" });

    if (c.subtext) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text(c.subtext, x + cardWidth / 2, startY + 15.2, { align: "center" });
    }
  });

  return startY + cardHeight + 4.5;
}

/**
 * Helper to draw Notes & Official 3-Signatories Block safely across page boundaries
 */
function drawSignatoriesAndNotes(
  doc: jsPDF,
  startY: number,
  options: {
    notes?: string;
    s1Label: string;
    s1Name: string;
    s2Label: string;
    s2Name: string;
    s3Label: string;
    s3Name: string;
  }
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  let y = startY + 4;

  // Ensure enough vertical room (notes + 3 signatory boxes + footer margin)
  if (y + 48 > pageHeight - 14) {
    doc.addPage();
    y = 18;
  }

  if (options.notes) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    const noteLines = doc.splitTextToSize(`Catatan Resmi: ${options.notes}`, pageWidth - margin * 2 - 6);
    const boxH = Math.max(8, noteLines.length * 4 + 4);
    doc.roundedRect(margin, y, pageWidth - margin * 2, boxH, 1.5, 1.5, "FD");
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(noteLines, margin + 3, y + 4.8);
    y += boxH + 5;
  }

  const gap = 6;
  const boxWidth = (pageWidth - margin * 2 - gap * 2) / 3;
  const boxHeight = 28;

  const signers = [
    { label: options.s1Label, name: options.s1Name },
    { label: options.s2Label, name: options.s2Name },
    { label: options.s3Label, name: options.s3Name },
  ];

  signers.forEach((s, idx) => {
    const x = margin + idx * (boxWidth + gap);
    doc.setDrawColor(203, 213, 225);
    doc.setFillColor(255, 255, 255);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, y, boxWidth, boxHeight, 1.8, 1.8, "FD");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(s.label, x + boxWidth / 2, y + 5.5, { align: "center" });

    // Signature line
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.25);
    doc.line(x + 8, y + 20.5, x + boxWidth - 8, y + 20.5);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text(`( ${s.name} )`, x + boxWidth / 2, y + 25, { align: "center" });
  });
}

/**
 * Helper to apply consistent page footers across all pages
 */
function applyPageFooters(doc: jsPDF, docNumber: string): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(margin, pageHeight - 11, pageWidth - margin, pageHeight - 11);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Islamicity Logistics Hub (ERP & WMS)  |  Dokumen: ${docNumber}  |  Sah secara sistem tanpa tanda tangan basah`,
      margin,
      pageHeight - 6.8
    );

    doc.setFont("helvetica", "bold");
    doc.setTextColor(100, 116, 139);
    doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - margin, pageHeight - 6.8, {
      align: "right",
    });
  }
}

/* =========================================================================
   1. INVENTORY VALUATION PDF REPORT GENERATOR
   ========================================================================= */

export function exportInventoryValuationPDF(
  products: Product[],
  warehouses: Warehouse[],
  activeWarehouseId: string,
  options?: InventoryPDFOptions
): string {
  const activeWh = warehouses.find((w) => w.id === activeWarehouseId);
  const whLabel = activeWh ? activeWh.name : "Konsolidasi Seluruh Gudang";
  const orientation = options?.orientation || "portrait";
  const dateCode = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const docNumber =
    options?.documentNumber ||
    `ILH-INV-${dateCode}-${Math.floor(100 + Math.random() * 900)}`;

  const title =
    options?.title ||
    (activeWh
      ? `Laporan Inventaris & Valuasi Stok - ${activeWh.name}`
      : "Laporan Konsolidasi Master Inventaris & Valuasi Aset");

  const subtitle = `Cakupan Data: ${
    options?.filterDescription || `${products.length} SKU Terdata`
  }  |  Lokasi: ${whLabel}`;

  const doc = new jsPDF({
    orientation,
    unit: "mm",
    format: "a4",
  });

  // Compute totals & category breakdown
  let totalUnits = 0;
  let totalValuation = 0;
  let lowStockCount = 0;
  let zeroStockCount = 0;
  let halalCount = 0;

  const categoryTotals: Record<
    string,
    { label: string; skuCount: number; units: number; valuation: number }
  > = {};

  products.forEach((p) => {
    const qty =
      activeWarehouseId === "ALL"
        ? Object.values(p.stocks).reduce<number>((a, b) => a + Number(b), 0)
        : p.stocks[activeWarehouseId] || 0;
    const val = qty * p.unitCost;

    totalUnits += qty;
    totalValuation += val;
    if (qty === 0) zeroStockCount++;
    if (qty <= p.minStockAlert) lowStockCount++;
    if (p.isHalalCertified) halalCount++;

    const catLabel = getCategoryLabel(p.category);
    if (!categoryTotals[p.category]) {
      categoryTotals[p.category] = { label: catLabel, skuCount: 0, units: 0, valuation: 0 };
    }
    categoryTotals[p.category].skuCount += 1;
    categoryTotals[p.category].units += qty;
    categoryTotals[p.category].valuation += val;
  });

  const halalRate = products.length > 0 ? Math.round((halalCount / products.length) * 100) : 100;

  let cursorY = drawLetterhead(doc, docNumber, title, subtitle);

  cursorY = drawKPICards(doc, cursorY, [
    {
      label: "Total Master SKU",
      value: `${formatNumber(products.length)} Item`,
      subtext: `${halalRate}% Tersertifikasi Halal`,
      fillRgb: [248, 250, 252],
      borderRgb: [226, 232, 240],
      valueRgb: [15, 23, 42],
    },
    {
      label: "Total Unit Fisik",
      value: `${formatNumber(totalUnits)} Unit`,
      subtext: `${warehouses.length} Fasilitas Gudang`,
      fillRgb: [240, 253, 244],
      borderRgb: [187, 247, 208],
      valueRgb: [5, 150, 105],
    },
    {
      label: "Total Valuasi Aset",
      value: formatCurrency(totalValuation),
      subtext: "Nilai Pokok Persediaan (HPP)",
      fillRgb: [240, 249, 255],
      borderRgb: [186, 230, 253],
      valueRgb: [2, 132, 199],
    },
    {
      label: "Status Peringatan Stok",
      value: lowStockCount > 0 ? `${lowStockCount} SKU Menipis` : "100% Aman",
      subtext: zeroStockCount > 0 ? `${zeroStockCount} SKU Stok Kosong` : "Stok di atas batas min.",
      fillRgb: lowStockCount > 0 ? [255, 241, 242] : [240, 253, 244],
      borderRgb: lowStockCount > 0 ? [254, 205, 211] : [187, 247, 208],
      valueRgb: lowStockCount > 0 ? [225, 29, 72] : [5, 150, 105],
    },
  ]);

  // Optional Category Valuation Summary Table
  if (options?.includeCategoryBreakdown !== false && Object.keys(categoryTotals).length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text("I. REKAPITULASI VALUASI PER KATEGORI BARANG", 14, cursorY + 1);

    const catRows = Object.values(categoryTotals)
      .sort((a, b) => b.valuation - a.valuation)
      .map((c) => {
        const share =
          totalValuation > 0 ? ((c.valuation / totalValuation) * 100).toFixed(1) : "0.0";
        return [
          c.label,
          `${formatNumber(c.skuCount)} SKU`,
          `${formatNumber(c.units)} Unit`,
          formatCurrency(c.valuation),
          `${share}%`,
        ];
      });

    autoTable(doc, {
      startY: cursorY + 3,
      margin: { left: 14, right: 14 },
      head: [["Kategori Produk", "Jumlah SKU", "Total Kuantitas", "Valuasi Aset (IDR)", "Porsi Nilai"]],
      body: catRows,
      theme: "grid",
      styles: {
        fontSize: 7.5,
        cellPadding: 2,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 7.2,
      },
      columnStyles: {
        1: { halign: "center", cellWidth: 25 },
        2: { halign: "right", cellWidth: 32 },
        3: { halign: "right", fontStyle: "bold", cellWidth: 42 },
        4: { halign: "center", cellWidth: 22 },
      },
    });

    cursorY = (doc as any).lastAutoTable.finalY + 6;
  }

  // Detailed Itemized Inventory Valuation Table
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text("II. RINCIAN VALUASI PERSEDIAAN PER SKU", 14, cursorY);

  const tableRows = products.map((p, idx) => {
    const totalQty = Object.values(p.stocks).reduce<number>((a, b) => a + Number(b), 0);
    const qty = activeWarehouseId === "ALL" ? totalQty : p.stocks[activeWarehouseId] || 0;
    const valuation = qty * p.unitCost;
    const statusLabel =
      qty === 0 ? "HABIS" : qty <= p.minStockAlert ? "MENIPIS" : "AMAN";

    return [
      String(idx + 1),
      p.sku,
      `${p.name}\nBarcode: ${p.barcode}${p.defaultRack ? ` | Rak: ${p.defaultRack}` : ""}`,
      getCategoryLabel(p.category),
      formatCurrency(p.unitCost),
      `${formatNumber(qty)} ${p.unit}`,
      String(p.minStockAlert),
      formatCurrency(valuation),
      `${statusLabel}${p.isHalalCertified ? "\nHalal" : ""}`,
    ];
  });

  autoTable(doc, {
    startY: cursorY + 2.5,
    margin: { left: 14, right: 14 },
    head: [
      [
        "No",
        "SKU",
        "Nama Barang & Identitas",
        "Kategori",
        "Harga Pokok",
        "Stok Fisik",
        "Min",
        "Nilai Aset (IDR)",
        "Status",
      ],
    ],
    body: tableRows,
    foot: [
      [
        "",
        "",
        `TOTAL KONSOLIDASI (${products.length} SKU)`,
        "",
        "",
        `${formatNumber(totalUnits)} Unit`,
        "",
        formatCurrency(totalValuation),
        `${halalCount}/${products.length} Halal`,
      ],
    ],
    showHead: "everyPage",
    theme: "striped",
    styles: {
      fontSize: 7.2,
      cellPadding: 2,
      valign: "middle",
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7,
      halign: "left",
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: "bold",
      fontSize: 7.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 8 },
      1: { font: "courier", fontStyle: "bold", cellWidth: 23 },
      2: { cellWidth: "auto" },
      3: { cellWidth: 27 },
      4: { halign: "right", cellWidth: 22 },
      5: { halign: "right", fontStyle: "bold", cellWidth: 21 },
      6: { halign: "center", cellWidth: 10 },
      7: { halign: "right", fontStyle: "bold", cellWidth: 26 },
      8: { halign: "center", cellWidth: 17 },
    },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 8) {
        const text = String(data.cell.raw || "");
        if (text.startsWith("HABIS")) {
          data.cell.styles.textColor = [190, 18, 60];
          data.cell.styles.fontStyle = "bold";
        } else if (text.startsWith("MENIPIS")) {
          data.cell.styles.textColor = [217, 119, 6];
          data.cell.styles.fontStyle = "bold";
        } else {
          data.cell.styles.textColor = [5, 150, 105];
          data.cell.styles.fontStyle = "bold";
        }
      }
      if (data.section === "body" && data.column.index === 5) {
        const rowRaw = tableRows[data.row.index];
        const statusTxt = String(rowRaw?.[8] || "");
        if (statusTxt.startsWith("HABIS")) {
          data.cell.styles.textColor = [190, 18, 60];
        } else if (statusTxt.startsWith("MENIPIS")) {
          data.cell.styles.textColor = [217, 119, 6];
        } else {
          data.cell.styles.textColor = [5, 150, 105];
        }
      }
    },
  });

  const finalY = (doc as any).lastAutoTable.finalY || cursorY + 20;

  drawSignatoriesAndNotes(doc, finalY, {
    notes:
      options?.notes ||
      "Laporan valuasi persediaan ini dihasilkan otomatis berdasarkan harga pokok satuan (HPP) dan stok fisik gudang WMS.",
    s1Label: "Dibuat Oleh (Admin Logistik)",
    s1Name: options?.signerPrepared || "Petugas Logistik WMS",
    s2Label: "Diperiksa (Kepala Gudang)",
    s2Name: options?.signerVerified || (activeWh ? activeWh.managerName : "Kepala Gudang"),
    s3Label: "Disetujui (Manajer Operasional)",
    s3Name: options?.signerApproved || "Manajer Operasional Hub",
  });

  applyPageFooters(doc, docNumber);

  const safeWhName = (activeWh ? activeWh.name : "Semua_Gudang").replace(/\s+/g, "_");
  const filename =
    options?.filename || `Laporan_Valuasi_Inventaris_${safeWhName}_${dateCode}.pdf`;
  doc.save(filename);
  return filename;
}

/* =========================================================================
   2. STOCK MOVEMENT LOGS PDF REPORT GENERATOR
   ========================================================================= */

export function exportStockMovementsPDF(
  logs: StockMovementLog[],
  warehouses: Warehouse[],
  options?: StockMovementsPDFOptions,
  products?: Product[]
): string {
  const orientation = options?.orientation || "landscape";
  const dateCode = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const docNumber =
    options?.documentNumber ||
    `ILH-MUT-${dateCode}-${Math.floor(100 + Math.random() * 900)}`;

  const whLabel = options?.activeWhName || "Semua Gudang";
  const title =
    options?.title ||
    "Laporan Kartu Mutasi & Rekapitulasi Audit Trail Pergerakan Stok";
  const subtitle = `Filter: ${options?.filterSummary || "Seluruh Riwayat Mutasi"}  |  Lokasi: ${whLabel}`;

  const doc = new jsPDF({
    orientation,
    unit: "mm",
    format: "a4",
  });

  let totalInbound = 0;
  let totalOutbound = 0;
  let totalTurnoverValuation = 0;
  const typeBreakdown: Record<
    string,
    { label: string; count: number; totalDelta: number; valuation: number }
  > = {};

  logs.forEach((log) => {
    const prod = products?.find((p) => p.id === log.productId || p.sku === log.sku);
    const val = Math.abs(log.qtyChanged) * (prod?.unitCost || 0);
    totalTurnoverValuation += val;

    if (log.qtyChanged > 0) {
      totalInbound += log.qtyChanged;
    } else {
      totalOutbound += Math.abs(log.qtyChanged);
    }

    const label = getMovementLabel(log.type);
    if (!typeBreakdown[log.type]) {
      typeBreakdown[log.type] = { label, count: 0, totalDelta: 0, valuation: 0 };
    }
    typeBreakdown[log.type].count += 1;
    typeBreakdown[log.type].totalDelta += log.qtyChanged;
    typeBreakdown[log.type].valuation += val;
  });

  const netFlow = totalInbound - totalOutbound;

  let cursorY = drawLetterhead(doc, docNumber, title, subtitle);

  cursorY = drawKPICards(doc, cursorY, [
    {
      label: "Total Transaksi Mutasi",
      value: `${formatNumber(logs.length)} Log`,
      subtext: "Rekam Jejak Audit Trail",
      fillRgb: [248, 250, 252],
      borderRgb: [226, 232, 240],
      valueRgb: [15, 23, 42],
    },
    {
      label: "Total Masuk (Inbound)",
      value: `+${formatNumber(totalInbound)} Unit`,
      subtext: "Penerimaan & Transfer Masuk",
      fillRgb: [240, 253, 244],
      borderRgb: [187, 247, 208],
      valueRgb: [5, 150, 105],
    },
    {
      label: "Total Keluar (Outbound)",
      value: `-${formatNumber(totalOutbound)} Unit`,
      subtext: "Distribusi & Transfer Keluar",
      fillRgb: [255, 241, 242],
      borderRgb: [254, 205, 211],
      valueRgb: [225, 29, 72],
    },
    {
      label: "Perubahan Bersih (Net)",
      value: `${netFlow >= 0 ? `+${formatNumber(netFlow)}` : formatNumber(netFlow)} Unit`,
      subtext:
        totalTurnoverValuation > 0
          ? `Perputaran: ${formatCurrency(totalTurnoverValuation)}`
          : "Saldo Pergerakan Bersih",
      fillRgb: [240, 249, 255],
      borderRgb: [186, 230, 253],
      valueRgb: netFlow >= 0 ? [5, 150, 105] : [225, 29, 72],
    },
  ]);

  // Optional Breakdown by Movement Type
  if (options?.includeTypeBreakdown !== false && Object.keys(typeBreakdown).length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text("I. RINGKASAN PERGERAKAN BERDASARKAN TIPE TRANSAKSI", 14, cursorY + 1);

    const breakdownRows = Object.values(typeBreakdown).map((item) => [
      item.label,
      `${formatNumber(item.count)} Transaksi`,
      `${item.totalDelta >= 0 ? "+" : ""}${formatNumber(item.totalDelta)} Unit`,
      totalTurnoverValuation > 0 ? formatCurrency(item.valuation) : "-",
    ]);

    autoTable(doc, {
      startY: cursorY + 3,
      margin: { left: 14, right: 14 },
      head: [["Klasifikasi Tipe Mutasi", "Frekuensi", "Selisih Kuantitas", "Estimasi Valuasi (IDR)"]],
      body: breakdownRows,
      theme: "grid",
      styles: {
        fontSize: 7.5,
        cellPadding: 2,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 7.2,
      },
      columnStyles: {
        1: { halign: "center", cellWidth: 32 },
        2: { halign: "right", fontStyle: "bold", cellWidth: 36 },
        3: { halign: "right", cellWidth: 42 },
      },
    });

    cursorY = (doc as any).lastAutoTable.finalY + 6;
  }

  // Detailed Audit Trail Table
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text("II. LOG KARTU MUTASI & AUDIT TRAIL TERPERINCI", 14, cursorY);

  const tableRows = logs.map((log, idx) => {
    const wh = warehouses.find((w) => w.id === log.warehouseId);
    const prod = products?.find((p) => p.id === log.productId || p.sku === log.sku);
    const estVal = prod ? Math.abs(log.qtyChanged) * prod.unitCost : 0;
    const deltaStr =
      log.qtyChanged > 0
        ? `+${formatNumber(log.qtyChanged)}`
        : formatNumber(log.qtyChanged);

    return [
      String(idx + 1),
      `${log.timestamp}\n${log.referenceNumber}`,
      `${wh?.name || log.warehouseId}\n${wh?.city || "-"}`,
      `${log.productName}\nSKU: ${log.sku}`,
      getMovementLabel(log.type),
      deltaStr,
      `${formatNumber(log.qtyBefore)} -> ${formatNumber(log.qtyAfter)}`,
      estVal > 0 ? formatCurrency(estVal) : "-",
      `${log.operatorName}${log.notes ? `\n${log.notes}` : ""}`,
    ];
  });

  autoTable(doc, {
    startY: cursorY + 2.5,
    margin: { left: 14, right: 14 },
    head: [
      [
        "No",
        "Waktu & No. Ref",
        "Fasilitas Gudang",
        "Barang & SKU",
        "Tipe Mutasi",
        "Delta",
        "Sebelum -> Sesudah",
        "Valuasi",
        "Operator & Catatan",
      ],
    ],
    body: tableRows,
    foot: [
      [
        "",
        "",
        "",
        `TOTAL REKAMAN (${logs.length} MUTASI)`,
        "Aliran Bersih:",
        `${netFlow >= 0 ? "+" : ""}${formatNumber(netFlow)}`,
        `+${formatNumber(totalInbound)} / -${formatNumber(totalOutbound)}`,
        totalTurnoverValuation > 0 ? formatCurrency(totalTurnoverValuation) : "-",
        "",
      ],
    ],
    showHead: "everyPage",
    theme: "striped",
    styles: {
      fontSize: 7.1,
      cellPadding: 2,
      valign: "middle",
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7,
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: "bold",
      fontSize: 7.4,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 8 },
      1: { font: "courier", cellWidth: 33 },
      2: { cellWidth: 34 },
      3: { cellWidth: "auto" },
      4: { halign: "center", cellWidth: 30 },
      5: { halign: "right", fontStyle: "bold", cellWidth: 16 },
      6: { halign: "right", font: "courier", cellWidth: 26 },
      7: { halign: "right", cellWidth: 25 },
      8: { cellWidth: 42 },
    },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 5) {
        const val = String(data.cell.raw || "");
        if (val.startsWith("+")) {
          data.cell.styles.textColor = [5, 150, 105];
        } else if (val.startsWith("-")) {
          data.cell.styles.textColor = [225, 29, 72];
        }
      }
    },
  });

  const finalY = (doc as any).lastAutoTable.finalY || cursorY + 20;

  drawSignatoriesAndNotes(doc, finalY, {
    notes:
      options?.notes ||
      "Laporan kartu mutasi dan audit trail ini mencakup seluruh pencatatan otomatis sistem WMS atas penerimaan, transfer, dan penyesuaian stok.",
    s1Label: "Dibuat Oleh (Admin Logistik)",
    s1Name: options?.signerPrepared || "Petugas Logistik WMS",
    s2Label: "Diperiksa (Kepala Gudang)",
    s2Name: options?.signerVerified || "Kepala Gudang / Supervisor",
    s3Label: "Disetujui (Manajer Operasional)",
    s3Name: options?.signerApproved || "Manajer Operasional Hub",
  });

  applyPageFooters(doc, docNumber);

  const safeWhName = whLabel.replace(/\s+/g, "_");
  const filename =
    options?.filename || `Laporan_Mutasi_Stok_${safeWhName}_${dateCode}.pdf`;
  doc.save(filename);
  return filename;
}

/* =========================================================================
   3. SDGs & SUSTAINABILITY IMPACT PDF REPORT GENERATOR
   ========================================================================= */

export function exportSDGImpactPDF(
  summary: SDGAnalyticsSummary,
  initiatives: SDGInitiative[],
  warehouses: Warehouse[],
  activeWarehouseId: string
): string {
  const activeWh = warehouses.find((w) => w.id === activeWarehouseId);
  const whLabel = activeWh ? activeWh.name : "Konsolidasi Seluruh Gudang";
  const dateCode = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const docNumber = `ILH-SDG-${dateCode}-${Math.floor(100 + Math.random() * 900)}`;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const title = "Laporan Kinerja SDGs & Keberlanjutan Logistik Amanah";
  const subtitle = `Cakupan Wilayah: ${whLabel}  |  Kepatuhan Halal: ${summary.halalCompliancePct}%  |  Akurasi Opname: ${summary.opnameAccuracyPct}%`;

  let cursorY = drawLetterhead(doc, docNumber, title, subtitle);

  cursorY = drawKPICards(doc, cursorY, [
    {
      label: "Skor Kematangan SDGs",
      value: `${summary.overallScore}%`,
      subtext: `Target Rata-rata: ${summary.targetOverallScore}%`,
      fillRgb: [240, 253, 244],
      borderRgb: [187, 247, 208],
      valueRgb: [5, 150, 105],
    },
    {
      label: "Penerima Manfaat",
      value: `${formatNumber(summary.totalBeneficiaries)} Jiwa`,
      subtext: `${initiatives.length} Program Lapangan`,
      fillRgb: [240, 249, 255],
      borderRgb: [186, 230, 253],
      valueRgb: [2, 132, 199],
    },
    {
      label: "Limbah / Susut Dihindari",
      value: `${formatNumber(summary.totalWasteReducedKg)} Kg`,
      subtext: "Pencegahan Food Loss & Plastik",
      fillRgb: [254, 249, 195],
      borderRgb: [253, 224, 71],
      valueRgb: [161, 98, 7],
    },
    {
      label: "Penghematan Emisi CO2",
      value: `${formatNumber(summary.totalCo2SavedKg)} Kg CO2e`,
      subtext: "Efisiensi Armada & Konsolidasi",
      fillRgb: [248, 250, 252],
      borderRgb: [226, 232, 240],
      valueRgb: [15, 23, 42],
    },
  ]);

  // Section I: Matriks Capaian 7 Pilar SDGs
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text("I. MATRIKS CAPAIAN 7 PILAR SUSTAINABLE DEVELOPMENT GOALS (SDGs)", 14, cursorY + 1);

  const pillarRows = summary.goalScores.map((g) => {
    const gapStr = g.gapToTarget >= 0 ? `+${g.gapToTarget}%` : `${g.gapToTarget}%`;
    return [
      g.code,
      `${g.titleId}\n(${g.pillar})`,
      `${g.score}%`,
      `${g.targetScore}%`,
      gapStr,
      `${formatNumber(g.beneficiaries)} jiwa\n${formatNumber(g.co2SavedKg)} kg CO2`,
      g.primaryMetricText,
    ];
  });

  autoTable(doc, {
    startY: cursorY + 3,
    margin: { left: 14, right: 14 },
    head: [
      [
        "Kode",
        "Pilar Tujuan SDGs",
        "Skor",
        "Target",
        "Deviasi",
        "Dampak Langsung",
        "Indikator Operasional WMS",
      ],
    ],
    body: pillarRows,
    theme: "grid",
    styles: {
      fontSize: 7.2,
      cellPadding: 2,
      valign: "middle",
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7,
    },
    columnStyles: {
      0: { font: "courier", fontStyle: "bold", cellWidth: 16, halign: "center" },
      1: { cellWidth: 42 },
      2: { halign: "center", fontStyle: "bold", cellWidth: 13 },
      3: { halign: "center", cellWidth: 13 },
      4: { halign: "center", fontStyle: "bold", cellWidth: 15 },
      5: { cellWidth: 28 },
      6: { cellWidth: "auto" },
    },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 4) {
        const text = String(data.cell.raw || "");
        if (text.startsWith("+")) {
          data.cell.styles.textColor = [5, 150, 105];
        } else {
          data.cell.styles.textColor = [217, 119, 6];
        }
      }
    },
  });

  cursorY = ((doc as any).lastAutoTable?.finalY || cursorY + 40) + 6;

  // Section II: Log Inisiatif & Program Lapangan SDGs
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text("II. LOG INISIATIF & PROGRAM LAPANGAN KEBERLANJUTAN", 14, cursorY);

  const initRows = initiatives.map((init, idx) => {
    const whName = warehouses.find((w) => w.id === init.warehouseId)?.name || init.warehouseId;
    const goalMeta = SDG_GOALS_META.find((m) => m.id === init.sdgGoalId);
    const statusMap: Record<string, string> = {
      COMPLETED: "SELESAI",
      ACTIVE: "BERJALAN",
      PLANNED: "TERJADWAL",
    };

    return [
      String(idx + 1),
      goalMeta ? goalMeta.code : init.sdgGoalId,
      `${init.title}\nPIC: ${init.picName}  |  Lokasi: ${whName}`,
      init.date,
      statusMap[init.status] || init.status,
      formatNumber(init.beneficiariesCount),
      `${formatNumber(init.wasteReducedKg)} kg / ${formatNumber(init.co2SavedKg)} kg`,
    ];
  });

  autoTable(doc, {
    startY: cursorY + 2.5,
    margin: { left: 14, right: 14 },
    head: [
      [
        "No",
        "SDG",
        "Program & Penanggung Jawab",
        "Tanggal",
        "Status",
        "Penerima",
        "Susut / CO2e",
      ],
    ],
    body: initRows,
    showHead: "everyPage",
    theme: "striped",
    styles: {
      fontSize: 7.1,
      cellPadding: 2,
      valign: "middle",
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [5, 150, 105],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7,
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 8 },
      1: { font: "courier", fontStyle: "bold", cellWidth: 16, halign: "center" },
      2: { cellWidth: "auto" },
      3: { font: "courier", cellWidth: 21, halign: "center" },
      4: { halign: "center", fontStyle: "bold", cellWidth: 19 },
      5: { halign: "right", cellWidth: 18 },
      6: { halign: "right", cellWidth: 27 },
    },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 4) {
        const text = String(data.cell.raw || "");
        if (text === "SELESAI") {
          data.cell.styles.textColor = [5, 150, 105];
        } else if (text === "BERJALAN") {
          data.cell.styles.textColor = [2, 132, 199];
        } else {
          data.cell.styles.textColor = [100, 116, 139];
        }
      }
    },
  });

  const finalY = (doc as any).lastAutoTable?.finalY || cursorY + 25;

  drawSignatoriesAndNotes(doc, finalY, {
    notes:
      "Laporan dampak keberlanjutan (SDGs & ESG) ini dikalkulasi langsung dari pencatatan stok pangan, medis, literasi, opname audit, konsolidasi pengiriman, dan kepatuhan pemasok halal pada sistem WMS.",
    s1Label: "Disusun Oleh (Koordinator ESG)",
    s1Name: "Tim Keberlanjutan & SDGs Hub",
    s2Label: "Diverifikasi (Kepala Gudang)",
    s2Name: activeWh ? activeWh.managerName : "Koordinator Kepala Gudang",
    s3Label: "Disetujui (Direktur Operasional)",
    s3Name: "Manajer Operasional Islamicity Hub",
  });

  applyPageFooters(doc, docNumber);

  const safeWhName = whLabel.replace(/\s+/g, "_");
  const filename = `Laporan_Dampak_SDGs_${safeWhName}_${dateCode}.pdf`;
  doc.save(filename);
  return filename;
}

