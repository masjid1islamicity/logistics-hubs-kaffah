import { Product, Warehouse, StockTransfer, StockOpnameSession, StockMovementLog } from "../types";
export {
  exportInventoryValuationPDF,
  exportStockMovementsPDF,
  type PdfOrientation,
  type InventoryPDFOptions,
  type StockMovementsPDFOptions,
} from "./pdfReportUtils";
import {
  formatCurrency,
  formatNumber,
  getCategoryLabel,
  getTransferStatusBadge,
  getOpnameStatusBadge,
  getMovementLabel,
} from "./formatters";

/**
 * Trigger file download in browser for CSV content with UTF-8 BOM
 */
export function downloadCSV(filename: string, csvContent: string): void {
  const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Trigger file download in browser for standalone printable HTML report
 */
export function downloadHTMLReport(filename: string, htmlContent: string): void {
  const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Clean CSV cell value
 */
function escapeCSV(val: any): string {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

/* =========================================================================
   1. INVENTORY EXPORTS (CSV & PDF)
   ========================================================================= */

export interface InventoryExportOptions {
  filename?: string;
  isFiltered?: boolean;
  filterDescription?: string;
  warehouseName?: string;
}

export function exportInventoryToCSV(
  products: Product[],
  warehouses: Warehouse[],
  activeWarehouseId: string,
  options?: InventoryExportOptions
): void {
  const dateStr = new Date().toISOString().split("T")[0];
  const activeWh = warehouses.find((w) => w.id === activeWarehouseId);
  const whName = options?.warehouseName || (activeWh ? activeWh.name.replace(/\s+/g, "_") : "Semua_Gudang");

  // Build CSV Headers
  const headers = [
    "No",
    "SKU",
    "Barcode EAN-13",
    "Nama Barang",
    "Kategori",
    "Satuan",
    "Harga Pokok / Satuan (IDR)",
    "Batas Min. Stok",
    "Total Stok Seluruh Gudang",
    ...(activeWarehouseId === "ALL"
      ? warehouses.map((w) => `Stok Gudang: ${w.name}`)
      : [`Stok Gudang: ${activeWh?.name || "Terpilih"}`]),
    "Total Nilai Aset (IDR)",
    "Status Stok",
    "Sertifikasi Halal",
    "No. Sertifikat Halal",
    "No. Batch/Lot",
    "Tgl Kedaluwarsa",
    "Lokasi Rak Bawaan",
    "Deskripsi Produk",
  ];

  let sumTotalUnits = 0;
  let sumTotalValuation = 0;
  let sumLowStock = 0;
  let sumHalal = 0;

  const rows = products.map((p, idx) => {
    const totalQty = Object.values(p.stocks).reduce<number>((a, b) => a + Number(b), 0);
    const selectedQty =
      activeWarehouseId === "ALL" ? totalQty : p.stocks[activeWarehouseId] || 0;
    const valuation = selectedQty * p.unitCost;
    const isLow = selectedQty <= p.minStockAlert;

    sumTotalUnits += selectedQty;
    sumTotalValuation += valuation;
    if (isLow) sumLowStock++;
    if (p.isHalalCertified) sumHalal++;

    const rowData: any[] = [
      idx + 1,
      p.sku,
      p.barcode,
      p.name,
      getCategoryLabel(p.category),
      p.unit,
      p.unitCost,
      p.minStockAlert,
      totalQty,
    ];

    if (activeWarehouseId === "ALL") {
      warehouses.forEach((w) => {
        rowData.push(p.stocks[w.id] || 0);
      });
    } else {
      rowData.push(selectedQty);
    }

    const stockStatus =
      selectedQty === 0
        ? "HABIS (OUT OF STOCK)"
        : isLow
        ? "MENIPIS (LOW STOCK)"
        : "AMAN (OPTIMAL)";

    rowData.push(
      valuation,
      stockStatus,
      p.isHalalCertified ? "Tersertifikasi Halal" : "Non-Sertifikasi",
      p.halalCertNumber || "-",
      p.batchNumber || "-",
      p.expiryDate || "-",
      p.defaultRack || "-",
      p.description || "-"
    );

    return rowData.map(escapeCSV).join(",");
  });

  // Professional Logistics Summary Rows
  const summaryRows = [
    "",
    ["--- REKAPITULASI VALUASI & AUDIT INVENTARIS ---"].map(escapeCSV).join(","),
    ["TOTAL MASTER SKU TERDATA", products.length].map(escapeCSV).join(","),
    ["TOTAL UNIT FISIK BARANG", sumTotalUnits].map(escapeCSV).join(","),
    ["TOTAL VALUASI ASET INVENTARIS (IDR)", sumTotalValuation].map(escapeCSV).join(","),
    ["JUMLAH SKU PERINGATAN (LOW STOCK)", sumLowStock].map(escapeCSV).join(","),
    ["JUMLAH SKU TERSERTIFIKASI HALAL", sumHalal].map(escapeCSV).join(","),
    ["STATUS CAKUPAN FILTER", options?.filterDescription || (activeWarehouseId === "ALL" ? "Seluruh Gudang Fisik" : `Gudang: ${activeWh?.name || "Terpilih"}`)].map(escapeCSV).join(","),
    ["WAKTU EKSPOR SISTEM", new Date().toLocaleString("id-ID")].map(escapeCSV).join(","),
  ];

  const defaultFilename = `Inventaris_Barang_${whName}_${dateStr}.csv`;
  const csvContent = [headers.map(escapeCSV).join(","), ...rows, ...summaryRows].join("\r\n");
  downloadCSV(options?.filename || defaultFilename, csvContent);
}

export interface InventoryReportHTMLOptions {
  title?: string;
  filterDescription?: string;
  documentNumber?: string;
  signerPrepared?: string;
  signerVerified?: string;
  signerApproved?: string;
  notes?: string;
}

export function generateInventoryReportHTML(
  products: Product[],
  warehouses: Warehouse[],
  activeWarehouseId: string,
  options?: InventoryReportHTMLOptions
): string {
  const activeWh = warehouses.find((w) => w.id === activeWarehouseId);
  const title = options?.title || (activeWh
    ? `Laporan Inventaris & Valuasi Stok - ${activeWh.name}`
    : "Laporan Konsolidasi Master Inventaris & Valuasi Seluruh Gudang");

  const totalSKUs = products.length;
  let totalUnits = 0;
  let totalValuation = 0;
  let lowStockCount = 0;
  let halalCount = 0;

  products.forEach((p) => {
    const qty =
      activeWarehouseId === "ALL"
        ? Object.values(p.stocks).reduce<number>((a, b) => a + Number(b), 0)
        : p.stocks[activeWarehouseId] || 0;
    totalUnits += qty;
    totalValuation += qty * p.unitCost;
    if (qty <= p.minStockAlert) lowStockCount++;
    if (p.isHalalCertified) halalCount++;
  });

  const halalRate = totalSKUs > 0 ? Math.round((halalCount / totalSKUs) * 100) : 100;

  const rowsHTML = products
    .map((p, idx) => {
      const totalQty = Object.values(p.stocks).reduce<number>((a, b) => a + Number(b), 0);
      const displayQty =
        activeWarehouseId === "ALL" ? totalQty : p.stocks[activeWarehouseId] || 0;
      const valuation = displayQty * p.unitCost;
      const isLow = displayQty <= p.minStockAlert;

      return `
      <tr style="border-bottom: 1px solid #e2e8f0; font-size: 11px;">
        <td style="padding: 6px 8px; text-align: center; color: #64748b;">${idx + 1}</td>
        <td style="padding: 6px 8px; font-weight: 600; font-family: monospace; color: #0f172a;">${p.sku}</td>
        <td style="padding: 6px 8px; color: #0f172a;">
          <div style="font-weight: 600;">${p.name}</div>
          <div style="font-size: 9px; color: #64748b;">Barcode: ${p.barcode} • Rak: ${p.defaultRack || "-"} ${p.expiryDate ? `• Exp: ${p.expiryDate}` : ""}</div>
        </td>
        <td style="padding: 6px 8px; color: #334155;">${getCategoryLabel(p.category)}</td>
        <td style="padding: 6px 8px; text-align: right; color: #334155;">${formatCurrency(p.unitCost)}</td>
        <td style="padding: 6px 8px; text-align: center; font-weight: 700; color: ${isLow ? "#e11d48" : "#059669"};">
          ${formatNumber(displayQty)} ${p.unit}
          ${isLow ? '<br><span style="font-size: 8px; background: #ffe4e6; color: #be123c; padding: 1px 4px; border-radius: 4px; font-weight: 700;">Low Stock</span>' : ""}
        </td>
        <td style="padding: 6px 8px; text-align: right; font-weight: 600; color: #0f172a;">${formatCurrency(valuation)}</td>
        <td style="padding: 6px 8px; text-align: center;">
          ${p.isHalalCertified ? '<span style="color: #059669; font-weight: 700; font-size: 10px;">✓ Halal</span>' : '<span style="color: #64748b; font-size: 10px;">-</span>'}
        </td>
      </tr>
    `;
    })
    .join("");

  const docNumber = options?.documentNumber || `ILH-INV-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(100 + Math.random() * 900)}`;

  return wrapReportTemplate(
    title,
    `
    <!-- Document Context Header -->
    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 14px; margin-bottom: 16px; font-size: 11px; display: flex; justify-content: space-between; align-items: center;">
      <div>
        <span style="color: #64748b; font-size: 10px;">Cakupan Gudang & Filter:</span><br>
        <strong style="color: #0f172a; font-size: 12px;">${options?.filterDescription || (activeWh ? activeWh.name : "Konsolidasi Seluruh Gudang")}</strong>
      </div>
      <div style="text-align: right;">
        <span style="color: #64748b; font-size: 10px;">Nomor Dokumen:</span><br>
        <strong style="font-family: monospace; color: #0f172a; font-size: 11px;">${docNumber}</strong>
      </div>
    </div>

    <!-- Summary KPI Cards -->
    <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px;">
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px;">
        <div style="font-size: 10px; color: #64748b; font-weight: 600; text-transform: uppercase;">Total Master SKU</div>
        <div style="font-size: 18px; font-weight: 700; color: #0f172a; margin-top: 2px;">${formatNumber(totalSKUs)} <span style="font-size: 11px; font-weight: 400; color: #64748b;">Item</span></div>
      </div>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px;">
        <div style="font-size: 10px; color: #64748b; font-weight: 600; text-transform: uppercase;">Total Unit Fisik</div>
        <div style="font-size: 18px; font-weight: 700; color: #059669; margin-top: 2px;">${formatNumber(totalUnits)} <span style="font-size: 11px; font-weight: 400; color: #64748b;">Unit</span></div>
      </div>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px;">
        <div style="font-size: 10px; color: #64748b; font-weight: 600; text-transform: uppercase;">Total Valuasi Aset</div>
        <div style="font-size: 18px; font-weight: 700; color: #0284c7; margin-top: 2px;">${formatCurrency(totalValuation)}</div>
      </div>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px;">
        <div style="font-size: 10px; color: #64748b; font-weight: 600; text-transform: uppercase;">Status Halal & Stok</div>
        <div style="font-size: 18px; font-weight: 700; color: ${lowStockCount > 0 ? "#e11d48" : "#059669"}; margin-top: 2px;">
          ${lowStockCount > 0 ? `${lowStockCount} Menipis` : "Aman"} <span style="font-size: 10px; font-weight: 500; color: #059669;">(${halalRate}% Halal)</span>
        </div>
      </div>
    </div>

    <!-- Inventory Table -->
    <table style="width: 100%; border-collapse: collapse; text-align: left; margin-bottom: 20px;">
      <thead>
        <tr style="background: #0f172a; color: #ffffff; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px;">
          <th style="padding: 8px; text-align: center; width: 30px;">No</th>
          <th style="padding: 8px; width: 100px;">SKU</th>
          <th style="padding: 8px;">Nama Barang & Barcode</th>
          <th style="padding: 8px; width: 130px;">Kategori</th>
          <th style="padding: 8px; text-align: right; width: 90px;">Harga Pokok</th>
          <th style="padding: 8px; text-align: center; width: 80px;">Stok</th>
          <th style="padding: 8px; text-align: right; width: 100px;">Nilai Aset</th>
          <th style="padding: 8px; text-align: center; width: 50px;">Halal</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHTML}
      </tbody>
      <tfoot>
        <tr style="background: #f8fafc; font-weight: 700; border-top: 2px solid #0f172a; font-size: 11px;">
          <td colspan="5" style="padding: 8px; text-align: right;">TOTAL KONSOLIDASI:</td>
          <td style="padding: 8px; text-align: center; color: #059669; font-size: 12px;">${formatNumber(totalUnits)}</td>
          <td style="padding: 8px; text-align: right; color: #0284c7; font-size: 12px;">${formatCurrency(totalValuation)}</td>
          <td style="padding: 8px; text-align: center; font-size: 10px; color: #059669;">${halalCount}/${totalSKUs}</td>
        </tr>
      </tfoot>
    </table>

    ${options?.notes ? `<div style="font-size: 10px; color: #475569; margin-bottom: 16px; font-style: italic;">Catatan: ${options.notes}</div>` : ""}
  `,
    {
      documentNumber: docNumber,
      signer1Label: "Petugas Input Logistik",
      signer1Name: options?.signerPrepared || "Petugas Logistik WMS",
      signer2Label: "Kepala Gudang / Supervisor",
      signer2Name: options?.signerVerified || (activeWh ? activeWh.managerName : "Kepala Gudang"),
      signer3Label: "Manajer Operasional & Distribusi",
      signer3Name: options?.signerApproved || "Manajer Operasional Hub",
    }
  );
}

/* =========================================================================
   2. STOCK MOVEMENTS & AUDIT TRAIL EXPORTS (CSV & PDF)
   ========================================================================= */

export interface StockMovementsExportOptions {
  filename?: string;
  filterSummary?: string;
  activeWhName?: string;
}

export function exportStockMovementsToCSV(
  logs: StockMovementLog[],
  warehouses: Warehouse[],
  options?: StockMovementsExportOptions,
  products?: Product[]
): void {
  const dateStr = new Date().toISOString().split("T")[0];
  const whName = options?.activeWhName ? options.activeWhName.replace(/\s+/g, "_") : "Semua_Gudang";
  const filename = options?.filename || `Kartu_Mutasi_Stok_${whName}_${dateStr}.csv`;

  const headers = [
    "No",
    "Waktu & Tanggal",
    "No. Referensi Dokumen",
    "ID Gudang",
    "Nama Gudang",
    "Kota / Wilayah",
    "SKU Barang",
    "Nama Barang",
    "Kategori Barang",
    "Satuan",
    "Tipe Mutasi",
    "Label Tipe Mutasi",
    "Arah Pergerakan",
    "Perubahan Kuantitas (Qty)",
    "Saldo Sebelum (Qty)",
    "Saldo Sesudah (Qty)",
    "Estimasi Harga Satuan (IDR)",
    "Estimasi Valuasi Mutasi (IDR)",
    "Operator Penanggung Jawab",
    "Catatan / Keterangan Mutasi",
  ];

  let totalInbound = 0;
  let totalOutbound = 0;
  let totalValuationTurnover = 0;

  const rows = logs.map((log, idx) => {
    const wh = warehouses.find((w) => w.id === log.warehouseId);
    const prod = products?.find((p) => p.id === log.productId || p.sku === log.sku);
    const unitCost = prod?.unitCost || 0;
    const movementValuation = Math.abs(log.qtyChanged) * unitCost;

    totalValuationTurnover += movementValuation;

    const isPositive = log.qtyChanged > 0;
    if (isPositive) {
      totalInbound += log.qtyChanged;
    } else {
      totalOutbound += Math.abs(log.qtyChanged);
    }

    const direction = isPositive
      ? "MASUK (+)"
      : log.qtyChanged < 0
      ? "KELUAR (-)"
      : "PENYESUAIAN (0)";

    return [
      idx + 1,
      log.timestamp,
      log.referenceNumber,
      log.warehouseId,
      wh?.name || log.warehouseId,
      wh?.city || "-",
      log.sku,
      log.productName,
      prod ? getCategoryLabel(prod.category) : "-",
      prod?.unit || "Unit",
      log.type,
      getMovementLabel(log.type),
      direction,
      log.qtyChanged,
      log.qtyBefore,
      log.qtyAfter,
      unitCost,
      movementValuation,
      log.operatorName,
      log.notes || "-",
    ].map(escapeCSV).join(",");
  });

  const netFlow = totalInbound - totalOutbound;

  const summaryRows = [
    "",
    ["--- REKAPITULASI AUDIT TRAIL MUTASI STOK ---"].map(escapeCSV).join(","),
    ["TOTAL TRANSAKSI MUTASI", logs.length].map(escapeCSV).join(","),
    ["TOTAL BARANG MASUK (+)", `+${totalInbound}`].map(escapeCSV).join(","),
    ["TOTAL BARANG KELUAR (-)", `-${totalOutbound}`].map(escapeCSV).join(","),
    ["NET SALDO PERUBAHAN STOK", `${netFlow >= 0 ? "+" : ""}${netFlow}`].map(escapeCSV).join(","),
    ["ESTIMASI TOTAL VALUASI PERPUTARAN (IDR)", totalValuationTurnover].map(escapeCSV).join(","),
    ["CAKUPAN FILTER", options?.filterSummary || "Semua Filter Aktif"].map(escapeCSV).join(","),
    ["WAKTU EKSPOR SISTEM", new Date().toLocaleString("id-ID")].map(escapeCSV).join(","),
  ];

  const csvContent = [headers.map(escapeCSV).join(","), ...rows, ...summaryRows].join("\r\n");
  downloadCSV(filename, csvContent);
}

export interface StockMovementsReportHTMLOptions {
  title?: string;
  filterSummary?: string;
  activeWhName?: string;
  documentNumber?: string;
  signerPrepared?: string;
  signerVerified?: string;
  signerApproved?: string;
  notes?: string;
}

export function generateStockMovementsReportHTML(
  logs: StockMovementLog[],
  warehouses: Warehouse[],
  options?: StockMovementsReportHTMLOptions
): string {
  const title = options?.title || "Laporan Kartu Mutasi & Rekapitulasi Aliran Barang (Stock Movement Trail)";
  const docNumber = options?.documentNumber || `ILH-MUT-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(100 + Math.random() * 900)}`;

  let totalInbound = 0;
  let totalOutbound = 0;

  logs.forEach((log) => {
    if (log.qtyChanged > 0) {
      totalInbound += log.qtyChanged;
    } else {
      totalOutbound += Math.abs(log.qtyChanged);
    }
  });

  const netFlow = totalInbound - totalOutbound;

  const rowsHTML = logs
    .map((log, idx) => {
      const wh = warehouses.find((w) => w.id === log.warehouseId);
      const isPositive = log.qtyChanged > 0;
      const typeLabel = getMovementLabel(log.type);

      // Color coding for movement badges
      let badgeBg = "#f1f5f9";
      let badgeColor = "#334155";
      if (log.type.includes("INBOUND") || log.type === "TRANSFER_IN") {
        badgeBg = "#dcfce7";
        badgeColor = "#15803d";
      } else if (log.type.includes("OUTBOUND") || log.type === "TRANSFER_OUT" || log.type === "DAMAGED_WRITE_OFF") {
        badgeBg = "#fee2e2";
        badgeColor = "#b91c1c";
      } else if (log.type.includes("OPNAME")) {
        badgeBg = "#dbeafe";
        badgeColor = "#1d4ed8";
      }

      return `
      <tr style="border-bottom: 1px solid #e2e8f0; font-size: 11px;">
        <td style="padding: 6px 8px; text-align: center; color: #64748b;">${idx + 1}</td>
        <td style="padding: 6px 8px; white-space: nowrap;">
          <div style="font-size: 10px; color: #64748b; font-family: monospace;">${log.timestamp}</div>
          <div style="font-weight: 700; font-family: monospace; color: #0f172a;">${log.referenceNumber}</div>
        </td>
        <td style="padding: 6px 8px;">
          <div style="font-weight: 600; color: #0f172a;">${wh?.name || "Gudang"}</div>
          <div style="font-size: 9px; color: #64748b;">${wh?.city || "-"}</div>
        </td>
        <td style="padding: 6px 8px;">
          <div style="font-weight: 600; color: #0f172a;">${log.productName}</div>
          <div style="font-size: 9px; font-family: monospace; color: #64748b;">${log.sku}</div>
        </td>
        <td style="padding: 6px 8px; text-align: center;">
          <span style="display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 9px; font-weight: 600; background: ${badgeBg}; color: ${badgeColor};">
            ${typeLabel}
          </span>
        </td>
        <td style="padding: 6px 8px; text-align: right; font-weight: 700; font-family: monospace; color: ${isPositive ? "#059669" : "#e11d48"};">
          ${isPositive ? `+${formatNumber(log.qtyChanged)}` : formatNumber(log.qtyChanged)}
        </td>
        <td style="padding: 6px 8px; text-align: right; font-family: monospace; font-size: 10px; color: #475569;">
          <span>${formatNumber(log.qtyBefore)}</span>
          <span style="color: #94a3b8; margin: 0 4px;">&rarr;</span>
          <strong style="color: #0f172a;">${formatNumber(log.qtyAfter)}</strong>
        </td>
        <td style="padding: 6px 8px; font-size: 10px;">
          <div style="font-weight: 600; color: #334155;">${log.operatorName}</div>
          <div style="font-size: 9px; color: #64748b; font-style: italic;">${log.notes || "-"}</div>
        </td>
      </tr>
    `;
    })
    .join("");

  return wrapReportTemplate(
    title,
    `
    <!-- Filter Context -->
    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 14px; margin-bottom: 16px; font-size: 11px; display: flex; justify-content: space-between; align-items: center;">
      <div>
        <span style="color: #64748b; font-size: 10px;">Filter Laporan:</span><br>
        <strong style="color: #0f172a; font-size: 12px;">${options?.filterSummary || "Seluruh Riwayat Mutasi"}</strong>
      </div>
      <div style="text-align: right;">
        <span style="color: #64748b; font-size: 10px;">Nomor Dokumen:</span><br>
        <strong style="font-family: monospace; color: #0f172a; font-size: 11px;">${docNumber}</strong>
      </div>
    </div>

    <!-- Executive KPI Cards -->
    <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px;">
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px;">
        <div style="font-size: 10px; color: #64748b; font-weight: 600; text-transform: uppercase;">Total Transaksi Mutasi</div>
        <div style="font-size: 18px; font-weight: 700; color: #0f172a; margin-top: 2px;">${formatNumber(logs.length)} <span style="font-size: 11px; font-weight: 400; color: #64748b;">Log</span></div>
      </div>
      <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 10px;">
        <div style="font-size: 10px; color: #166534; font-weight: 600; text-transform: uppercase;">Total Masuk (Inbound)</div>
        <div style="font-size: 18px; font-weight: 700; color: #16a34a; margin-top: 2px;">+${formatNumber(totalInbound)} <span style="font-size: 11px; font-weight: 400; color: #166534;">Unit</span></div>
      </div>
      <div style="background: #fff1f2; border: 1px solid #fecdd3; border-radius: 8px; padding: 10px;">
        <div style="font-size: 10px; color: #9f1239; font-weight: 600; text-transform: uppercase;">Total Keluar (Outbound)</div>
        <div style="font-size: 18px; font-weight: 700; color: #e11d48; margin-top: 2px;">-${formatNumber(totalOutbound)} <span style="font-size: 11px; font-weight: 400; color: #9f1239;">Unit</span></div>
      </div>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px;">
        <div style="font-size: 10px; color: #64748b; font-weight: 600; text-transform: uppercase;">Perubahan Bersih (Net)</div>
        <div style="font-size: 18px; font-weight: 700; color: ${netFlow >= 0 ? "#059669" : "#e11d48"}; margin-top: 2px;">
          ${netFlow >= 0 ? `+${formatNumber(netFlow)}` : formatNumber(netFlow)} <span style="font-size: 11px; font-weight: 400; color: #64748b;">Unit</span>
        </div>
      </div>
    </div>

    <!-- Movement Table -->
    <table style="width: 100%; border-collapse: collapse; text-align: left; margin-bottom: 20px;">
      <thead>
        <tr style="background: #0f172a; color: #ffffff; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px;">
          <th style="padding: 8px; text-align: center; width: 30px;">No</th>
          <th style="padding: 8px; width: 130px;">Waktu & No. Ref</th>
          <th style="padding: 8px; width: 110px;">Gudang</th>
          <th style="padding: 8px;">Nama Barang & SKU</th>
          <th style="padding: 8px; text-align: center; width: 130px;">Tipe Mutasi</th>
          <th style="padding: 8px; text-align: right; width: 80px;">Perubahan</th>
          <th style="padding: 8px; text-align: right; width: 110px;">Sebelum &rarr; Sesudah</th>
          <th style="padding: 8px; width: 120px;">Operator / Catatan</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHTML}
      </tbody>
      <tfoot>
        <tr style="background: #f8fafc; font-weight: 700; border-top: 2px solid #0f172a; font-size: 11px;">
          <td colspan="5" style="padding: 8px; text-align: right;">TOTAL ALIRAN BERSIH:</td>
          <td style="padding: 8px; text-align: right; font-family: monospace; font-size: 12px; color: ${netFlow >= 0 ? "#059669" : "#e11d48"};">
            ${netFlow >= 0 ? `+${formatNumber(netFlow)}` : formatNumber(netFlow)}
          </td>
          <td colspan="2" style="padding: 8px; font-size: 10px; color: #64748b;">
            Masuk: +${formatNumber(totalInbound)} | Keluar: -${formatNumber(totalOutbound)}
          </td>
        </tr>
      </tfoot>
    </table>

    ${options?.notes ? `<div style="font-size: 10px; color: #475569; margin-bottom: 16px; font-style: italic;">Catatan: ${options.notes}</div>` : ""}
  `,
    {
      documentNumber: docNumber,
      signer1Label: "Petugas Mutasi / Admin",
      signer1Name: options?.signerPrepared || "Petugas Administrasi Logistik",
      signer2Label: "Kepala Gudang Fisik",
      signer2Name: options?.signerVerified || "Kepala Gudang Terkait",
      signer3Label: "Auditor Logistik & Manajer",
      signer3Name: options?.signerApproved || "Manajer Operasional Logistik",
    }
  );
}

/* =========================================================================
   2. TRANSFERS EXPORTS (CSV & PDF)
   ========================================================================= */

export function exportTransfersToCSV(
  transfers: StockTransfer[],
  warehouses: Warehouse[]
): void {
  const dateStr = new Date().toISOString().split("T")[0];

  const headers = [
    "No",
    "No. Transfer",
    "No. Surat Jalan (DO)",
    "Status Pengiriman",
    "Tanggal Permintaan",
    "Tanggal Berangkat (Dispatch)",
    "Tanggal Selesai (Diterima)",
    "Gudang Asal",
    "Gudang Tujuan",
    "Nama Pengemudi / Driver",
    "No. Kontak Driver",
    "No. Plat Kendaraan",
    "Tipe Kendaraan",
    "Dibuat Oleh",
    "Diterima Oleh",
    "Total Jumlah Item (SKU)",
    "Total Kuantitas Permintaan",
    "Total Kuantitas Berangkat",
    "Total Kuantitas Diterima",
    "Rincian Barang & Qty",
    "Catatan Pengiriman",
  ];

  const rows = transfers.map((t, idx) => {
    const sourceWh = warehouses.find((w) => w.id === t.sourceWarehouseId)?.name || t.sourceWarehouseId;
    const targetWh = warehouses.find((w) => w.id === t.targetWarehouseId)?.name || t.targetWarehouseId;
    const statusObj = getTransferStatusBadge(t.status);
    const totalRequested = t.items.reduce((sum, item) => sum + Number(item.qtyRequested || 0), 0);
    const totalDispatched = t.items.reduce((sum, item) => sum + Number(item.qtyDispatched || 0), 0);
    const totalReceived = t.items.reduce((sum, item) => sum + Number(item.qtyReceived || 0), 0);
    const itemsSummary = t.items
      .map((it) => `${it.productName} (${it.qtyDispatched || it.qtyRequested} ${it.unit})`)
      .join(" | ");

    return [
      idx + 1,
      t.transferNumber,
      t.suratJalanNumber,
      statusObj.label,
      t.requestDate,
      t.dispatchDate || "-",
      t.receivedDate || "-",
      sourceWh,
      targetWh,
      t.driverName,
      t.driverPhone,
      t.vehiclePlate,
      t.vehicleType,
      t.createdBy,
      t.receivedBy || "-",
      t.items.length,
      totalRequested,
      totalDispatched,
      totalReceived,
      itemsSummary,
      t.notes || "-",
    ]
      .map(escapeCSV)
      .join(",");
  });

  const csvContent = [headers.map(escapeCSV).join(","), ...rows].join("\r\n");
  downloadCSV(`Rekapitulasi_Transfer_AntarGudang_${dateStr}.csv`, csvContent);
}

export function generateTransfersReportHTML(
  transfers: StockTransfer[],
  warehouses: Warehouse[]
): string {
  const title = "Laporan Rekapitulasi Mutasi & Transfer Logistik Antar-Gudang";

  const totalTransfers = transfers.length;
  const completedTransfers = transfers.filter((t) => t.status === "DELIVERED_COMPLETED").length;
  const inTransitTransfers = transfers.filter(
    (t) => t.status === "IN_TRANSIT" || t.status === "READY_FOR_DISPATCH"
  ).length;
  const totalUnitsTransferred = transfers.reduce(
    (acc, t) => acc + t.items.reduce((s, it) => s + Number(it.qtyDispatched || it.qtyRequested || 0), 0),
    0
  );

  const rowsHTML = transfers
    .map((t, idx) => {
      const sourceWh = warehouses.find((w) => w.id === t.sourceWarehouseId)?.name || t.sourceWarehouseId;
      const targetWh = warehouses.find((w) => w.id === t.targetWarehouseId)?.name || t.targetWarehouseId;
      const statusObj = getTransferStatusBadge(t.status);
      const totalQty = t.items.reduce((sum, item) => sum + Number(item.qtyDispatched || item.qtyRequested || 0), 0);

      return `
      <tr style="border-bottom: 1px solid #e2e8f0; font-size: 11px;">
        <td style="padding: 6px 8px; text-align: center; color: #64748b;">${idx + 1}</td>
        <td style="padding: 6px 8px; font-weight: 600; font-family: monospace; color: #0f172a;">
          ${t.transferNumber}<br>
          <span style="font-size: 9px; color: #0284c7;">${t.suratJalanNumber}</span>
        </td>
        <td style="padding: 6px 8px; color: #334155;">
          ${t.requestDate}
        </td>
        <td style="padding: 6px 8px; color: #0f172a;">
          <div style="font-weight: 600;">${sourceWh} &rarr; ${targetWh}</div>
          <div style="font-size: 9px; color: #64748b;">Driver: ${t.driverName} (${t.vehiclePlate})</div>
        </td>
        <td style="padding: 6px 8px; text-align: center;">
          <span style="font-size: 9px; font-weight: 600; padding: 2px 6px; border-radius: 9999px; background: #f1f5f9; color: #0f172a;">
            ${statusObj.label}
          </span>
        </td>
        <td style="padding: 6px 8px; text-align: center; font-weight: 700; color: #0f172a;">
          ${formatNumber(totalQty)} <span style="font-size: 9px; font-weight: 400; color: #64748b;">(${t.items.length} SKU)</span>
        </td>
      </tr>
    `;
    })
    .join("");

  return wrapReportTemplate(
    title,
    `
    <!-- Summary KPIs -->
    <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px;">
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px;">
        <div style="font-size: 10px; color: #64748b; font-weight: 600; text-transform: uppercase;">Total Transaksi Transfer</div>
        <div style="font-size: 18px; font-weight: 700; color: #0f172a; margin-top: 2px;">${formatNumber(totalTransfers)} <span style="font-size: 11px; font-weight: 400; color: #64748b;">Surat Jalan</span></div>
      </div>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px;">
        <div style="font-size: 10px; color: #64748b; font-weight: 600; text-transform: uppercase;">Transfer Selesai</div>
        <div style="font-size: 18px; font-weight: 700; color: #059669; margin-top: 2px;">${formatNumber(completedTransfers)} <span style="font-size: 11px; font-weight: 400; color: #64748b;">Diterima</span></div>
      </div>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px;">
        <div style="font-size: 10px; color: #64748b; font-weight: 600; text-transform: uppercase;">Dalam Perjalanan</div>
        <div style="font-size: 18px; font-weight: 700; color: #d97706; margin-top: 2px;">${formatNumber(inTransitTransfers)} <span style="font-size: 11px; font-weight: 400; color: #64748b;">Aktif</span></div>
      </div>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px;">
        <div style="font-size: 10px; color: #64748b; font-weight: 600; text-transform: uppercase;">Total Unit Dimutasi</div>
        <div style="font-size: 18px; font-weight: 700; color: #0284c7; margin-top: 2px;">${formatNumber(totalUnitsTransferred)} <span style="font-size: 11px; font-weight: 400; color: #64748b;">Unit</span></div>
      </div>
    </div>

    <!-- Table -->
    <table style="width: 100%; border-collapse: collapse; text-align: left; margin-bottom: 20px;">
      <thead>
        <tr style="background: #0f172a; color: #ffffff; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px;">
          <th style="padding: 8px; text-align: center; width: 30px;">No</th>
          <th style="padding: 8px; width: 140px;">No Transfer & DO</th>
          <th style="padding: 8px; width: 90px;">Tanggal</th>
          <th style="padding: 8px;">Rute & Driver</th>
          <th style="padding: 8px; text-align: center; width: 120px;">Status</th>
          <th style="padding: 8px; text-align: center; width: 90px;">Total Qty</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHTML}
      </tbody>
    </table>
  `
  );
}

/* =========================================================================
   3. STOCK OPNAME AUDIT EXPORTS (CSV & PDF)
   ========================================================================= */

export function exportStockOpnameToCSV(
  session: StockOpnameSession,
  warehouse?: Warehouse
): void {
  const dateStr = new Date().toISOString().split("T")[0];
  const whName = warehouse ? warehouse.name.replace(/\s+/g, "_") : "Gudang";

  const headers = [
    "No",
    "No. Sesi Audit",
    "Judul Sesi",
    "Gudang",
    "Auditor / Petugas",
    "Status Audit",
    "Tanggal Audit",
    "SKU Barang",
    "Barcode EAN-13",
    "Nama Barang",
    "Satuan",
    "Lokasi Rak",
    "Stok Buku / Sistem",
    "Stok Fisik Aktual",
    "Selisih / Variansi (Qty)",
    "Harga Pokok Satuan (IDR)",
    "Nilai Selisih / Variansi (IDR)",
    "Kondisi Fisik",
    "Alasan / Penyebab Diskrepansi",
    "Catatan Khusus",
  ];

  const rows = session.items.map((it, idx) => {
    return [
      idx + 1,
      session.sessionNumber,
      session.title,
      warehouse?.name || session.warehouseId,
      session.auditorName,
      getOpnameStatusBadge(session.status).label,
      session.auditDate,
      it.sku,
      it.barcode,
      it.productName,
      it.unit,
      it.rackLocation || "-",
      it.systemQty,
      it.physicalQty,
      it.varianceQty,
      it.unitCost,
      it.varianceValue,
      it.physicalCondition,
      it.reason || "Sesuai / Belum Ada",
      it.notes || "-",
    ]
      .map(escapeCSV)
      .join(",");
  });

  const csvContent = [headers.map(escapeCSV).join(","), ...rows].join("\r\n");
  downloadCSV(`Audit_StokOpname_${session.sessionNumber}_${whName}_${dateStr}.csv`, csvContent);
}

export function generateStockOpnameReportHTML(
  session: StockOpnameSession,
  warehouse?: Warehouse
): string {
  const title = `Berita Acara & Laporan Rekonsiliasi Audit Stok Opname Fisik`;

  const totalItems = session.items.length;
  const matchItems = session.items.filter((it) => it.varianceQty === 0).length;
  const discrepancyItems = session.items.filter((it) => it.varianceQty !== 0).length;
  const totalVarianceValue = session.items.reduce((acc, it) => acc + it.varianceValue, 0);
  const statusBadge = getOpnameStatusBadge(session.status);

  const rowsHTML = session.items
    .map((it, idx) => {
      const isMatch = it.varianceQty === 0;
      const isNegative = it.varianceQty < 0;

      return `
      <tr style="border-bottom: 1px solid #e2e8f0; font-size: 11px;">
        <td style="padding: 6px 8px; text-align: center; color: #64748b;">${idx + 1}</td>
        <td style="padding: 6px 8px; font-weight: 600; font-family: monospace; color: #0f172a;">
          ${it.sku}
        </td>
        <td style="padding: 6px 8px; color: #0f172a;">
          <div style="font-weight: 600;">${it.productName}</div>
          <div style="font-size: 9px; color: #64748b;">Rak: ${it.rackLocation || "-"} • Barcode: ${it.barcode}</div>
        </td>
        <td style="padding: 6px 8px; text-align: center; color: #334155;">${formatNumber(it.systemQty)} ${it.unit}</td>
        <td style="padding: 6px 8px; text-align: center; font-weight: 700; color: #0f172a;">${formatNumber(it.physicalQty)} ${it.unit}</td>
        <td style="padding: 6px 8px; text-align: center; font-weight: 700; color: ${isMatch ? "#059669" : isNegative ? "#e11d48" : "#2563eb"};">
          ${it.varianceQty > 0 ? "+" : ""}${formatNumber(it.varianceQty)} ${it.unit}
        </td>
        <td style="padding: 6px 8px; text-align: right; font-weight: 600; color: ${isMatch ? "#64748b" : isNegative ? "#e11d48" : "#2563eb"};">
          ${formatCurrency(it.varianceValue)}
        </td>
        <td style="padding: 6px 8px; font-size: 10px; color: #475569;">
          ${it.reason ? `<strong>${it.reason}</strong>` : '<span style="color: #059669;">✓ Cocok / Presisi</span>'}
        </td>
      </tr>
    `;
    })
    .join("");

  return wrapReportTemplate(
    title,
    `
    <!-- Session Metadata Box -->
    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; margin-bottom: 20px; font-size: 11px;">
      <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;">
        <div>
          <span style="color: #64748b;">No. Berita Acara / Sesi:</span><br>
          <strong style="font-size: 12px; font-family: monospace; color: #0f172a;">${session.sessionNumber}</strong>
        </div>
        <div>
          <span style="color: #64748b;">Gudang Fisik:</span><br>
          <strong style="color: #0f172a;">${warehouse?.name || "Gudang"} (${warehouse?.city || "Pusat"})</strong>
        </div>
        <div>
          <span style="color: #64748b;">Status Rekonsiliasi:</span><br>
          <span style="display: inline-block; font-size: 10px; font-weight: 600; padding: 2px 8px; border-radius: 9999px; background: #e2e8f0; color: #0f172a;">
            ${statusBadge.label}
          </span>
        </div>
        <div>
          <span style="color: #64748b;">Tanggal Audit Fisik:</span><br>
          <strong style="color: #0f172a;">${session.auditDate}</strong>
        </div>
        <div>
          <span style="color: #64748b;">Auditor / Penanggung Jawab:</span><br>
          <strong style="color: #0f172a;">${session.auditorName}</strong>
        </div>
        <div>
          <span style="color: #64748b;">Judul Audit:</span><br>
          <strong style="color: #0f172a;">${session.title}</strong>
        </div>
      </div>
    </div>

    <!-- KPI Variance Breakdown -->
    <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px;">
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px;">
        <div style="font-size: 10px; color: #64748b; font-weight: 600; text-transform: uppercase;">Total SKU Diaudit</div>
        <div style="font-size: 18px; font-weight: 700; color: #0f172a; margin-top: 2px;">${formatNumber(totalItems)} <span style="font-size: 11px; font-weight: 400; color: #64748b;">SKU</span></div>
      </div>
      <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 10px;">
        <div style="font-size: 10px; color: #166534; font-weight: 600; text-transform: uppercase;">Stok Cocok (Akurat)</div>
        <div style="font-size: 18px; font-weight: 700; color: #16a34a; margin-top: 2px;">${formatNumber(matchItems)} <span style="font-size: 11px; font-weight: 400; color: #166534;">SKU</span></div>
      </div>
      <div style="background: #fff1f2; border: 1px solid #fecdd3; border-radius: 8px; padding: 10px;">
        <div style="font-size: 10px; color: #9f1239; font-weight: 600; text-transform: uppercase;">Terdapat Selisih</div>
        <div style="font-size: 18px; font-weight: 700; color: #e11d48; margin-top: 2px;">${formatNumber(discrepancyItems)} <span style="font-size: 11px; font-weight: 400; color: #9f1239;">SKU</span></div>
      </div>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px;">
        <div style="font-size: 10px; color: #64748b; font-weight: 600; text-transform: uppercase;">Total Nilai Selisih Net</div>
        <div style="font-size: 18px; font-weight: 700; color: ${totalVarianceValue < 0 ? "#e11d48" : "#0f172a"}; margin-top: 2px;">
          ${formatCurrency(totalVarianceValue)}
        </div>
      </div>
    </div>

    <!-- AI Diagnosis Box if present -->
    ${
      session.aiAnalysis
        ? `
      <div style="background: #f0fdfa; border: 1px solid #99f6e4; border-radius: 8px; padding: 12px; margin-bottom: 20px; font-size: 11px;">
        <div style="font-weight: 700; color: #0d9488; margin-bottom: 4px; display: flex; align-items: center; gap: 6px;">
          ✦ Rekomendasi & Analisis AI Doctor (Gemini):
        </div>
        <div style="color: #134e4a; line-height: 1.5; white-space: pre-wrap;">${session.aiAnalysis}</div>
      </div>
    `
        : ""
    }

    <!-- Audit Details Table -->
    <table style="width: 100%; border-collapse: collapse; text-align: left; margin-bottom: 20px;">
      <thead>
        <tr style="background: #0f172a; color: #ffffff; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px;">
          <th style="padding: 8px; text-align: center; width: 30px;">No</th>
          <th style="padding: 8px; width: 100px;">SKU</th>
          <th style="padding: 8px;">Nama Barang & Lokasi Rak</th>
          <th style="padding: 8px; text-align: center; width: 70px;">Stok Buku</th>
          <th style="padding: 8px; text-align: center; width: 70px;">Stok Fisik</th>
          <th style="padding: 8px; text-align: center; width: 70px;">Selisih</th>
          <th style="padding: 8px; text-align: right; width: 90px;">Nilai Selisih</th>
          <th style="padding: 8px; width: 120px;">Penyebab</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHTML}
      </tbody>
    </table>
  `
  );
}

/* =========================================================================
   4. SURAT JALAN (DO) PDF PRINTABLE
   ========================================================================= */

export function generateSuratJalanHTML(
  transfer: StockTransfer,
  warehousesOrSource?: Warehouse[] | Warehouse,
  targetWarehouseArg?: Warehouse
): string {
  let sourceWh: Warehouse | undefined;
  let targetWh: Warehouse | undefined;

  if (Array.isArray(warehousesOrSource)) {
    sourceWh = warehousesOrSource.find((w) => w.id === transfer.sourceWarehouseId);
    targetWh = warehousesOrSource.find((w) => w.id === transfer.targetWarehouseId);
  } else {
    sourceWh = warehousesOrSource;
    targetWh = targetWarehouseArg;
  }

  const title = `Surat Jalan Pengiriman Barang (Delivery Order) - ${transfer.suratJalanNumber}`;
  const totalQty = transfer.items.reduce((acc, it) => acc + Number(it.qtyDispatched || it.qtyRequested || 0), 0);

  const itemsRows = transfer.items
    .map((it, idx) => {
      const qty = it.qtyDispatched || it.qtyRequested;
      return `
      <tr style="border-bottom: 1px solid #e2e8f0; font-size: 11px;">
        <td style="padding: 8px; text-align: center; color: #64748b;">${idx + 1}</td>
        <td style="padding: 8px; font-weight: 600; font-family: monospace;">${it.sku}</td>
        <td style="padding: 8px; font-weight: 600; color: #0f172a;">${it.productName}</td>
        <td style="padding: 8px; text-align: center; font-weight: 700; font-size: 12px;">${formatNumber(qty)}</td>
        <td style="padding: 8px; text-align: center;">${it.unit}</td>
        <td style="padding: 8px; font-size: 10px; color: #64748b;">${it.notes || "Kondisi Baik & Tersegel"}</td>
      </tr>
    `;
    })
    .join("");

  return wrapReportTemplate(
    title,
    `
    <!-- DO Header Grid -->
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; font-size: 11px;">
      <!-- Asal -->
      <div style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; background: #f8fafc;">
        <div style="font-size: 10px; font-weight: 700; color: #059669; text-transform: uppercase; margin-bottom: 6px;">
          🏢 Gudang Pengirim (Asal):
        </div>
        <div style="font-weight: 700; font-size: 13px; color: #0f172a;">${sourceWh?.name || "Gudang Asal"}</div>
        <div style="color: #475569; margin-top: 2px;">${sourceWh?.address || "Alamat Gudang Asal"}</div>
        <div style="color: #64748b; margin-top: 4px;">Kepala Gudang: <strong>${sourceWh?.managerName || "-"}</strong> • Telp: ${sourceWh?.managerPhone || "-"}</div>
      </div>

      <!-- Tujuan -->
      <div style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; background: #f8fafc;">
        <div style="font-size: 10px; font-weight: 700; color: #0284c7; text-transform: uppercase; margin-bottom: 6px;">
          📍 Gudang Penerima (Tujuan):
        </div>
        <div style="font-weight: 700; font-size: 13px; color: #0f172a;">${targetWh?.name || "Gudang Tujuan"}</div>
        <div style="color: #475569; margin-top: 2px;">${targetWh?.address || "Alamat Gudang Tujuan"}</div>
        <div style="color: #64748b; margin-top: 4px;">Kepala Gudang: <strong>${targetWh?.managerName || "-"}</strong> • Telp: ${targetWh?.managerPhone || "-"}</div>
      </div>
    </div>

    <!-- Ekspedisi & Armada Box -->
    <div style="border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 14px; margin-bottom: 20px; font-size: 11px; background: #ffffff;">
      <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px;">
        <div>
          <span style="color: #64748b; font-size: 10px;">No. Surat Jalan:</span><br>
          <strong style="font-family: monospace; font-size: 12px; color: #0f172a;">${transfer.suratJalanNumber}</strong>
        </div>
        <div>
          <span style="color: #64748b; font-size: 10px;">Pengemudi / Driver:</span><br>
          <strong style="color: #0f172a;">${transfer.driverName}</strong> (${transfer.driverPhone})
        </div>
        <div>
          <span style="color: #64748b; font-size: 10px;">Armada / Plat No:</span><br>
          <strong style="color: #0f172a;">${transfer.vehiclePlate}</strong> (${transfer.vehicleType})
        </div>
        <div>
          <span style="color: #64748b; font-size: 10px;">Tanggal Pengiriman:</span><br>
          <strong style="color: #0f172a;">${transfer.requestDate}</strong>
        </div>
      </div>
    </div>

    <!-- Items Table -->
    <table style="width: 100%; border-collapse: collapse; text-align: left; margin-bottom: 20px;">
      <thead>
        <tr style="background: #0f172a; color: #ffffff; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px;">
          <th style="padding: 8px; text-align: center; width: 30px;">No</th>
          <th style="padding: 8px; width: 120px;">SKU</th>
          <th style="padding: 8px;">Deskripsi / Nama Barang</th>
          <th style="padding: 8px; text-align: center; width: 80px;">Kuantitas</th>
          <th style="padding: 8px; text-align: center; width: 60px;">Satuan</th>
          <th style="padding: 8px; width: 150px;">Keterangan / Segel</th>
        </tr>
      </thead>
      <tbody>
        ${itemsRows}
      </tbody>
      <tfoot>
        <tr style="background: #f8fafc; font-weight: 700; border-top: 2px solid #0f172a; font-size: 11px;">
          <td colspan="3" style="padding: 8px; text-align: right;">TOTAL BARANG DIKIRIM:</td>
          <td style="padding: 8px; text-align: center; color: #059669; font-size: 13px;">${formatNumber(totalQty)}</td>
          <td colspan="2" style="padding: 8px; color: #64748b; font-size: 10px;">${transfer.items.length} Macam SKU</td>
        </tr>
      </tfoot>
    </table>

    <div style="font-size: 10px; color: #475569; margin-bottom: 20px; font-style: italic;">
      Catatan Petugas: ${transfer.notes || "Barang telah dicek dan dikemas sesuai SOP Logistik Islamicity. Dilarang menerima jika segel rusak."}
    </div>
  `
  );
}

/* =========================================================================
   WRAPPER HTML & PRINT / PDF ENGINE
   ========================================================================= */

export interface WrapReportOptions {
  documentNumber?: string;
  signer1Label?: string;
  signer1Name?: string;
  signer2Label?: string;
  signer2Name?: string;
  signer3Label?: string;
  signer3Name?: string;
}

function wrapReportTemplate(title: string, bodyContent: string, options?: WrapReportOptions): string {
  const currentDate = new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const docNo = options?.documentNumber || `ILH-DOC-${Date.now().toString().slice(-8)}`;
  const s1Label = options?.signer1Label || "Petugas Pembuat / Admin:";
  const s1Name = options?.signer1Name || "( Petugas Logistik WMS )";
  const s2Label = options?.signer2Label || "Pengemudi / Petugas Lapangan:";
  const s2Name = options?.signer2Name || "( Driver / Petugas Lapangan )";
  const s3Label = options?.signer3Label || "Kepala Gudang / Auditor:";
  const s3Name = options?.signer3Name || "( Manajer Operasional )";

  return `
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <style>
    @page {
      size: A4;
      margin: 10mm;
    }
    * {
      box-sizing: border-box;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    body {
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .print-actions {
      position: fixed;
      top: 12px;
      right: 12px;
      display: flex;
      gap: 8px;
      background: #0f172a;
      padding: 6px 10px;
      border-radius: 8px;
      box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.3);
      z-index: 9999;
    }
    .print-actions button {
      background: #059669;
      color: white;
      border: none;
      padding: 6px 12px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .print-actions button.close {
      background: #475569;
    }
    .print-actions button:hover {
      opacity: 0.9;
    }
    @media print {
      .print-actions {
        display: none !important;
      }
    }
  </style>
</head>
<body style="padding: 16px; max-width: 900px; margin: 0 auto;">
  <!-- Print Tool Bar (Floating in preview) -->
  <div class="print-actions">
    <button onclick="window.print()">🖨️ Cetak / Simpan PDF</button>
    <button class="close" onclick="window.close()">✕ Tutup</button>
  </div>

  <!-- Official Header / Kop Surat -->
  <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 16px;">
    <div style="display: flex; align-items: center; gap: 12px;">
      <div style="width: 44px; height: 44px; background: #059669; color: white; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 20px;">
        ILH
      </div>
      <div>
        <div style="font-size: 16px; font-weight: 800; color: #0f172a; letter-spacing: -0.3px;">
          ISLAMICITY LOGISTICS HUB
        </div>
        <div style="font-size: 10px; color: #475569; font-weight: 500;">
          Sistem ERP & WMS Terpadu Logistik In-House & Distribusi Amanah
        </div>
      </div>
    </div>
    <div style="text-align: right; font-size: 10px; color: #64748b;">
      <div>Dokumen Resmi WMS: <strong style="font-family: monospace; color: #0f172a;">${docNo}</strong></div>
      <div style="font-weight: 600; color: #0f172a;">Dicetak: ${currentDate}</div>
    </div>
  </div>

  <div style="text-align: center; margin-bottom: 18px;">
    <h2 style="margin: 0; font-size: 15px; text-transform: uppercase; color: #0f172a; letter-spacing: 0.5px;">${title}</h2>
  </div>

  <!-- Main Body Content -->
  ${bodyContent}

  <!-- Official Signatures Box -->
  <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-top: 30px; page-break-inside: avoid;">
    <div style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; text-align: center; font-size: 10px;">
      <div style="color: #64748b; margin-bottom: 40px;">${s1Label}</div>
      <div style="font-weight: 700; color: #0f172a; border-top: 1px dashed #cbd5e1; padding-top: 4px;">${s1Name}</div>
    </div>
    <div style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; text-align: center; font-size: 10px;">
      <div style="color: #64748b; margin-bottom: 40px;">${s2Label}</div>
      <div style="font-weight: 700; color: #0f172a; border-top: 1px dashed #cbd5e1; padding-top: 4px;">${s2Name}</div>
    </div>
    <div style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; text-align: center; font-size: 10px;">
      <div style="color: #64748b; margin-bottom: 40px;">${s3Label}</div>
      <div style="font-weight: 700; color: #0f172a; border-top: 1px dashed #cbd5e1; padding-top: 4px;">${s3Name}</div>
    </div>
  </div>

  <!-- Footer Disclaimer -->
  <div style="margin-top: 20px; border-top: 1px solid #e2e8f0; padding-top: 8px; text-align: center; font-size: 9px; color: #94a3b8;">
    Dokumen ini digenerate secara otomatis oleh sistem Islamicity Logistics Hub (ERP & WMS Cerdas). Sah tanpa tanda tangan basah bila disertai verifikasi QR System.
  </div>
</body>
</html>
`;
}

/**
 * Open styled report in printable popup window or iframe safely
 */
export function printOrSavePDF(htmlContent: string): void {
  // Use hidden iframe as primary print technique to avoid window.open / popup blocker
  try {
    const existing = document.getElementById("ilh-print-report-frame");
    if (existing) {
      document.body.removeChild(existing);
    }

    const iframe = document.createElement("iframe");
    iframe.id = "ilh-print-report-frame";
    iframe.style.position = "fixed";
    iframe.style.right = "-9999px";
    iframe.style.bottom = "-9999px";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(htmlContent);
      doc.close();

      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          setTimeout(() => {
            if (document.body.contains(iframe)) {
              document.body.removeChild(iframe);
            }
          }, 3000);
        } catch (e) {
          console.warn("Iframe print blocked, falling back to download:", e);
          downloadHTMLReport("Laporan_Resmi_Logistik_Islamicity.html", htmlContent);
        }
      }, 400);
      return;
    }
  } catch (err) {
    console.warn("Iframe creation error, falling back:", err);
  }

  // Fallback: download standalone printable HTML
  downloadHTMLReport("Laporan_Resmi_Logistik_Islamicity.html", htmlContent);
}
