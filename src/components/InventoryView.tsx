import React, { useState } from "react";
import { useLogistics } from "../context/LogisticsContext";
import { Product, ProductCategory } from "../types";
import { formatCurrency, formatNumber, getCategoryBadgeColor, getCategoryLabel } from "../utils/formatters";
import {
  exportInventoryToCSV,
  generateInventoryReportHTML,
  printOrSavePDF,
} from "../utils/exportUtils";
import { exportInventoryValuationPDF } from "../utils/pdfReportUtils";
import {
  PackageSearch,
  Plus,
  QrCode,
  Printer,
  Edit2,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  Search,
  Building2,
  SlidersHorizontal,
  ArrowUpRight,
  ArrowDownLeft,
  Download,
  FileSpreadsheet,
  ChevronDown,
  CheckCircle2,
  FileText,
  Barcode,
  Sparkles,
  Wand2,
  FileCheck,
  FileDown,
} from "lucide-react";
import { ProductLabelGeneratorModal } from "./ProductLabelGeneratorModal";
import { SkuGeneratorModal } from "./SkuGeneratorModal";
import { CatalogSkuAuditModal } from "./CatalogSkuAuditModal";
import { LogisticsReportModal } from "./LogisticsReportModal";
import { ThresholdManagerModal } from "./ThresholdManagerModal";
import { SkuSuggestion } from "../types";

interface InventoryViewProps {
  initialCreateOpen?: boolean;
  onCloseCreateModal?: () => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  initialCreateOpen = false,
  onCloseCreateModal,
}) => {
  const {
    products,
    warehouses,
    activeWarehouseId,
    addProduct,
    updateProduct,
    deleteProduct,
    adjustProductStock,
  } = useLogistics();

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(initialCreateOpen);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showBarcodeSheetModal, setShowBarcodeSheetModal] = useState(false);
  const [selectedProductForLabels, setSelectedProductForLabels] = useState<Product | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showSkuStudioModal, setShowSkuStudioModal] = useState(false);
  const [showCatalogAuditModal, setShowCatalogAuditModal] = useState(false);
  const [showThresholdModal, setShowThresholdModal] = useState(false);
  const [csvToast, setCsvToast] = useState<string | null>(null);
  const [skuModalInitialData, setSkuModalInitialData] = useState<{
    name?: string;
    category?: ProductCategory;
    brand?: string;
    variant?: string;
    size?: string;
    unit?: Product["unit"];
    isHalalCertified?: boolean;
  }>({});

  const handleApplySkuToForm = (suggestion: SkuSuggestion) => {
    setFormData((prev) => ({
      ...prev,
      sku: suggestion.sku,
      barcode: suggestion.suggestedBarcode || prev.barcode,
      name: suggestion.standardizedName || prev.name,
      defaultRack: suggestion.recommendedRack || prev.defaultRack,
      unit: suggestion.suggestedUnit || prev.unit,
    }));
  };

  // Quick Inbound/Outbound adjustment modal state
  const [adjustModalProduct, setAdjustModalProduct] = useState<Product | null>(null);
  const [adjustWhId, setAdjustWhId] = useState(warehouses[0]?.id || "");
  const [adjustQty, setAdjustQty] = useState(10);
  const [adjustType, setAdjustType] = useState<"INBOUND" | "OUTBOUND">("INBOUND");
  const [adjustNotes, setAdjustNotes] = useState("Penerimaan donasi / pembelian baru");

  // Product Form state
  const [formData, setFormData] = useState({
    sku: "",
    barcode: "",
    name: "",
    category: "SEMBAKO_PANGAN" as ProductCategory,
    unit: "Pcs" as Product["unit"],
    unitCost: 50000,
    minStockAlert: 20,
    isHalalCertified: true,
    halalCertNumber: "ID0011000012345",
    batchNumber: "BATCH-2026A",
    expiryDate: "",
    defaultRack: "Zona A / Rak 01",
    description: "",
    initialStocks: {} as Record<string, number>,
  });

  const handleOpenAdd = () => {
    setEditingProduct(null);
    const initialStocks: Record<string, number> = {};
    warehouses.forEach((w) => {
      initialStocks[w.id] = 20;
    });

    setFormData({
      sku: `ISL-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
      barcode: `899${Math.floor(1000000000 + Math.random() * 9000000000)}`,
      name: "",
      category: "SEMBAKO_PANGAN",
      unit: "Pcs",
      unitCost: 50000,
      minStockAlert: 20,
      isHalalCertified: true,
      halalCertNumber: "ID0011000012345",
      batchNumber: "BATCH-2026A",
      expiryDate: "",
      defaultRack: "Zona A / Rak 01",
      description: "",
      initialStocks,
    });
    setShowCreateModal(true);
  };

  const handleOpenEdit = (p: Product) => {
    setEditingProduct(p);
    setFormData({
      sku: p.sku,
      barcode: p.barcode,
      name: p.name,
      category: p.category,
      unit: p.unit,
      unitCost: p.unitCost,
      minStockAlert: p.minStockAlert,
      isHalalCertified: p.isHalalCertified,
      halalCertNumber: p.halalCertNumber || "",
      batchNumber: p.batchNumber || "",
      expiryDate: p.expiryDate || "",
      defaultRack: p.defaultRack || "",
      description: p.description || "",
      initialStocks: { ...p.stocks },
    });
    setShowCreateModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (editingProduct) {
      updateProduct(editingProduct.id, {
        sku: formData.sku,
        barcode: formData.barcode,
        name: formData.name,
        category: formData.category,
        unit: formData.unit,
        unitCost: Number(formData.unitCost),
        minStockAlert: Number(formData.minStockAlert),
        isHalalCertified: formData.isHalalCertified,
        halalCertNumber: formData.halalCertNumber,
        batchNumber: formData.batchNumber,
        expiryDate: formData.expiryDate || undefined,
        defaultRack: formData.defaultRack,
        description: formData.description,
        stocks: formData.initialStocks,
      });
    } else {
      addProduct({
        sku: formData.sku,
        barcode: formData.barcode,
        name: formData.name,
        category: formData.category,
        unit: formData.unit,
        unitCost: Number(formData.unitCost),
        minStockAlert: Number(formData.minStockAlert),
        isHalalCertified: formData.isHalalCertified,
        halalCertNumber: formData.halalCertNumber,
        batchNumber: formData.batchNumber,
        expiryDate: formData.expiryDate || undefined,
        defaultRack: formData.defaultRack,
        description: formData.description,
        stocks: formData.initialStocks,
      });
    }
    setShowCreateModal(false);
    if (onCloseCreateModal) onCloseCreateModal();
  };

  const handleApplyAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustModalProduct) return;

    const delta = adjustType === "INBOUND" ? Number(adjustQty) : -Number(adjustQty);
    const movementType = adjustType === "INBOUND" ? "INBOUND_DONATION" : "OUTBOUND_DISTRIBUTION";
    const refNumber = `MUT-${Date.now().toString().slice(-6)}`;

    adjustProductStock(
      adjustModalProduct.id,
      adjustWhId,
      delta,
      movementType,
      refNumber,
      adjustNotes,
      "Petugas WMS"
    );

    setAdjustModalProduct(null);
  };

  // Filtered Products
  const filteredProducts = products.filter((p) => {
    const totalStock = activeWarehouseId === "ALL"
      ? Object.values(p.stocks).reduce<number>((a, b) => a + Number(b), 0)
      : p.stocks[activeWarehouseId] || 0;

    const matchSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase()) ||
      p.barcode.includes(search);

    const matchCategory = selectedCategory === "ALL" || p.category === selectedCategory;
    const matchLowStock = !showLowStockOnly || totalStock <= p.minStockAlert;

    return matchSearch && matchCategory && matchLowStock;
  });

  const handleExportInventoryCSV = (scope: "filtered" | "all") => {
    const targetProducts = scope === "filtered" ? filteredProducts : products;
    const dateStr = new Date().toISOString().split("T")[0];
    const activeWh = warehouses.find((w) => w.id === activeWarehouseId);
    const whLabel = activeWh ? activeWh.name.replace(/\s+/g, "_") : "Semua_Gudang";
    const filename = `Inventaris_${whLabel}_${scope === "filtered" ? "Filter" : "Katalog_Lengkap"}_${dateStr}.csv`;

    exportInventoryToCSV(targetProducts, warehouses, activeWarehouseId, {
      filename,
      filterDescription:
        scope === "filtered"
          ? `Hasil Filter (${targetProducts.length} SKU) - Kategori: ${selectedCategory}, HanyaStokMenipis: ${showLowStockOnly}`
          : `Seluruh Master Katalog (${products.length} SKU)`,
      warehouseName: activeWh?.name || "Semua Gudang",
    });

    setCsvToast(`Berkas CSV inventaris (${targetProducts.length} SKU) berhasil diunduh untuk audit & analisis offline.`);
    setTimeout(() => setCsvToast(null), 4000);
    setShowExportMenu(false);
  };

  const handleExportInventoryPDF = (scope: "filtered" | "all") => {
    const targetProducts = scope === "filtered" ? filteredProducts : products;
    const activeWh = warehouses.find((w) => w.id === activeWarehouseId);
    const filterDesc =
      scope === "filtered"
        ? `Hasil Filter (${targetProducts.length} SKU) - Kategori: ${
            selectedCategory === "ALL" ? "Semua" : getCategoryLabel(selectedCategory)
          }${showLowStockOnly ? ", Hanya Stok Menipis" : ""}`
        : `Seluruh Master Katalog (${products.length} SKU) - ${activeWh?.name || "Semua Gudang"}`;

    const filename = exportInventoryValuationPDF(
      targetProducts,
      warehouses,
      activeWarehouseId,
      {
        filterDescription: filterDesc,
        includeCategoryBreakdown: true,
      }
    );

    setCsvToast(
      `Laporan PDF Valuasi Inventaris "${filename}" (${targetProducts.length} SKU) berhasil dibuat dan diunduh.`
    );
    setTimeout(() => setCsvToast(null), 4500);
    setShowExportMenu(false);
  };

  const lowStockProducts = products.filter((p) => {
    const totalStock =
      activeWarehouseId === "ALL"
        ? Object.values(p.stocks).reduce<number>((sum, q) => sum + Number(q), 0)
        : p.stocks[activeWarehouseId] || 0;
    return totalStock <= p.minStockAlert;
  });

  const totalDeficitUnits = lowStockProducts.reduce((acc, p) => {
    const stock =
      activeWarehouseId === "ALL"
        ? Object.values(p.stocks).reduce<number>((sum, q) => sum + Number(q), 0)
        : p.stocks[activeWarehouseId] || 0;
    return acc + Math.max(0, p.minStockAlert - stock);
  }, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <PackageSearch className="h-6 w-6 text-emerald-500" />
            Katalog Master Barang & Manajemen Barcode
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Data SKU, standarisasi Halal, cetak label barcode & QR rak, serta alokasi stok multi-gudang fisik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* Threshold Manager Button */}
          <button
            onClick={() => setShowThresholdModal(true)}
            className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors shadow-sm"
            title="Konfigurasi Ambang Batas Minimum & Peringatan Stok (Thresholds)"
          >
            <SlidersHorizontal className="h-4 w-4 text-amber-500" />
            <span>Ambang Batas Stok</span>
            {lowStockProducts.length > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-bold animate-pulse">
                {lowStockProducts.length}
              </span>
            )}
          </button>

          {/* AI SKU Studio & Catalog Audit */}
          <button
            onClick={() => {
              setSkuModalInitialData({
                category: selectedCategory !== "ALL" ? (selectedCategory as ProductCategory) : "SEMBAKO_PANGAN",
              });
              setShowSkuStudioModal(true);
            }}
            className="flex items-center gap-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold px-3 py-2 rounded-xl shadow-sm transition-all"
            title="AI SKU & Standardized Naming Convention Generator"
          >
            <Sparkles className="h-4 w-4" />
            <span>AI SKU Studio</span>
          </button>

          <button
            onClick={() => setShowCatalogAuditModal(true)}
            className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors shadow-sm"
            title="Audit Konsistensi SKU & Naming Standard Katalog"
          >
            <FileCheck className="h-4 w-4 text-indigo-500" />
            <span>Audit SKU</span>
          </button>

          {/* Quick Download PDF Button */}
          <button
            onClick={() => handleExportInventoryPDF("filtered")}
            className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-sm transition-all"
            title="Unduh Laporan Valuasi Inventaris berformat PDF resmi (.pdf)"
          >
            <FileDown className="h-4 w-4" />
            <span>Unduh PDF</span>
          </button>

          {/* Prominent Download CSV & Export Center */}
          <div className="relative inline-flex items-center shadow-sm rounded-xl">
            <button
              onClick={() => handleExportInventoryCSV("filtered")}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 rounded-l-xl transition-all"
              title="Unduh data inventaris saat ini langsung ke CSV (Excel / Spreadsheet)"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Unduh CSV</span>
            </button>
            <button
              onClick={() => setShowExportMenu(!showExportMenu)}
              className="bg-emerald-700 hover:bg-emerald-600 active:bg-emerald-800 text-white text-xs px-2 py-2 rounded-r-xl border-l border-emerald-500/60 transition-all"
              title="Pilihan ekspor CSV dan laporan PDF"
            >
              <ChevronDown className="h-4 w-4" />
            </button>

            {showExportMenu && (
              <div className="absolute right-0 top-full mt-2 w-76 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-2 z-50 text-xs space-y-1 animate-fade-in">
                <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-700/60 mb-1 flex items-center justify-between">
                  <span>Ekspor Laporan Inventaris</span>
                  <span className="text-emerald-600 font-mono">{filteredProducts.length} / {products.length} SKU</span>
                </div>

                <div className="pt-0.5 pb-0.5 px-2 text-[10px] font-semibold text-slate-400 uppercase">
                  Laporan PDF Resmi (.pdf)
                </div>

                <button
                  onClick={() => handleExportInventoryPDF("filtered")}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-indigo-50/70 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/60 text-indigo-900 dark:text-indigo-300 text-left transition-colors font-medium border border-indigo-200/60 dark:border-indigo-800/60"
                >
                  <FileDown className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <div>
                    <div className="font-bold flex items-center gap-1">
                      <span>Unduh PDF Valuasi (Terfilter)</span>
                      <span className="text-[10px] bg-indigo-200 dark:bg-indigo-800 px-1.5 py-0.2 rounded-full font-mono">{filteredProducts.length}</span>
                    </div>
                    <div className="text-[10px] text-indigo-600 dark:text-indigo-400">
                      Kop resmi, KPI, rekap kategori &amp; rincian {filteredProducts.length} SKU
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => handleExportInventoryPDF("all")}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-left transition-colors"
                >
                  <FileDown className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                  <div>
                    <div className="font-semibold flex items-center gap-1">
                      <span>Unduh PDF Valuasi (Semua Master)</span>
                      <span className="text-[10px] bg-slate-200 dark:bg-slate-700 px-1.5 py-0.2 rounded-full font-mono">{products.length}</span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Seluruh {products.length} SKU master persediaan &amp; valuasi A4
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setShowExportMenu(false);
                    setShowReportModal(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-left transition-colors"
                >
                  <FileText className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <div>
                    <div className="font-semibold flex items-center gap-1.5">
                      <span>Pratinjau &amp; Kustomisasi PDF</span>
                      <Sparkles className="h-3 w-3 text-indigo-500" />
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Atur orientasi, penandatangan &amp; pratinjau dokumen
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    const html = generateInventoryReportHTML(filteredProducts, warehouses, activeWarehouseId, {
                      filterDescription: `Filter Aktif (${filteredProducts.length} SKU)`,
                    });
                    printOrSavePDF(html);
                    setShowExportMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-sky-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 hover:text-sky-700 text-left transition-colors"
                >
                  <Printer className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                  <div>
                    <div className="font-semibold">Cetak via Dialog Browser</div>
                    <div className="text-[10px] text-slate-400">Buka dialog cetak sistem langsung</div>
                  </div>
                </button>

                <div className="border-t border-slate-100 dark:border-slate-700/60 my-1"></div>

                <div className="pt-0.5 pb-0.5 px-2 text-[10px] font-semibold text-slate-400 uppercase">
                  Format Spreadsheet / CSV
                </div>

                <button
                  onClick={() => handleExportInventoryCSV("filtered")}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg bg-emerald-50/70 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-left transition-colors font-medium border border-emerald-200/60 dark:border-emerald-800/60"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600 shrink-0" />
                  <div>
                    <div className="font-bold flex items-center gap-1">
                      <span>Unduh CSV (Data Terfilter)</span>
                      <span className="text-[10px] bg-emerald-200 dark:bg-emerald-800 px-1.5 py-0.2 rounded-full font-mono">{filteredProducts.length}</span>
                    </div>
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                      Ekspor {filteredProducts.length} SKU sesuai filter pencarian aktif
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => handleExportInventoryCSV("all")}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-left transition-colors"
                >
                  <Download className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                  <div>
                    <div className="font-semibold flex items-center gap-1">
                      <span>Unduh CSV (Seluruh Master Katalog)</span>
                      <span className="text-[10px] bg-slate-200 dark:bg-slate-700 px-1.5 py-0.2 rounded-full font-mono">{products.length}</span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Seluruh {products.length} SKU master barang semua gudang fisik
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>

          <button
            onClick={() => {
              setSelectedProductForLabels(null);
              setShowBarcodeSheetModal(true);
            }}
            className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700"
          >
            <QrCode className="h-4 w-4 text-emerald-500" />
            <span>Cetak Label Barcode</span>
          </button>

          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-800 dark:hover:bg-slate-700 font-bold text-xs px-3.5 py-2 rounded-xl shadow-sm transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Master Barang</span>
          </button>
        </div>
      </div>

      {/* Prominent Low-Stock Threshold Notification Banner */}
      {lowStockProducts.length > 0 && (
        <div className="bg-gradient-to-r from-rose-500/10 via-amber-500/10 to-rose-500/5 border-2 border-rose-300 dark:border-rose-900/60 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-rose-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-rose-500/30">
              <AlertTriangle className="h-5 w-5 animate-bounce" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-sm text-slate-900 dark:text-white">
                  Peringatan Sistem: {lowStockProducts.length} SKU Berada di Bawah Ambang Batas Minimum
                </span>
                <span className="text-[10px] bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200 border border-rose-300 dark:border-rose-800 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                  Perlu Restock
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Total defisit pemulihan: <strong className="text-rose-600 dark:text-rose-400 font-bold">{formatNumber(totalDeficitUnits)} unit</strong>. Barang-barang ini otomatis terflag dan diprioritaskan pada Pusat Peringatan Dashboard.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => setShowLowStockOnly(!showLowStockOnly)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-xs ${
                showLowStockOnly
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : "bg-rose-600 hover:bg-rose-500 text-white"
              }`}
            >
              {showLowStockOnly ? "Tampilkan Semua Barang" : `Filter ${lowStockProducts.length} Item Menipis`}
            </button>
            <button
              onClick={() => setShowThresholdModal(true)}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 shadow-xs transition-colors flex items-center gap-1.5"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-amber-500" />
              <span>Atur Ambang Batas</span>
            </button>
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-2xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama barang, SKU, atau barcode..."
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-1.5 text-slate-900 dark:text-white font-medium"
          >
            <option value="ALL">Semua Kategori</option>
            <option value="SEMBAKO_PANGAN">Sembako & Pangan Halal</option>
            <option value="ALQURAN_LITERATUR">Al-Qur'an & Literatur</option>
            <option value="PERLENGKAPAN_IBADAH">Perlengkapan Ibadah & Busana</option>
            <option value="LOGISTIK_BANTUAN_MEDIS">Bantuan Darurat & Medis</option>
            <option value="KEBERSIHAN_FASILITAS">Kebersihan & Sarana Masjid</option>
          </select>

          <label className="flex items-center gap-2 cursor-pointer select-none text-slate-700 dark:text-slate-300 font-medium">
            <input
              type="checkbox"
              checked={showLowStockOnly}
              onChange={(e) => setShowLowStockOnly(e.target.checked)}
              className="rounded text-emerald-600 focus:ring-emerald-500"
            />
            <span>Hanya Stok Menipis ⚠️</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="text-slate-500 dark:text-slate-400 font-mono">
            Menampilkan: <strong>{filteredProducts.length}</strong> dari {products.length} SKU
          </div>

          <button
            onClick={() => handleExportInventoryPDF("filtered")}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-semibold rounded-lg border border-indigo-200/80 dark:border-indigo-800/80 transition-colors shadow-2xs active:scale-95"
            title="Unduh laporan PDF valuasi inventaris sesuai filter saat ini"
          >
            <FileDown className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>Unduh PDF</span>
          </button>

          <button
            onClick={() => handleExportInventoryCSV("filtered")}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 font-semibold rounded-lg border border-emerald-200/80 dark:border-emerald-800/80 transition-colors shadow-2xs active:scale-95"
            title="Unduh data tabel saat ini langsung ke CSV untuk audit eksternal"
          >
            <Download className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Unduh CSV</span>
          </button>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                <th className="py-3 px-4">Info Produk & SKU</th>
                <th className="py-3 px-3">Kategori</th>
                <th className="py-3 px-3">Sertifikasi Halal</th>
                <th className="py-3 px-3 text-right">Harga Pokok (HPP)</th>
                <th className="py-3 px-3 text-right">Stok Gudang Aktif</th>
                <th className="py-3 px-3 text-right">Total Fisik</th>
                <th className="py-3 px-3 text-center">Aksi Cepat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredProducts.map((prod) => {
                const totalStock = Object.values(prod.stocks).reduce<number>((a, b) => a + Number(b), 0);
                const currentWhStock = activeWarehouseId === "ALL"
                  ? totalStock
                  : prod.stocks[activeWarehouseId] || 0;
                const isLow = currentWhStock <= prod.minStockAlert;

                return (
                  <tr key={prod.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4 max-w-sm">
                      <div className="font-bold text-slate-900 dark:text-white text-xs">{prod.name}</div>
                      <div className="flex items-center gap-2 font-mono text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                        <span className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                          {prod.sku}
                        </span>
                        <span>Barcode: {prod.barcode}</span>
                        {prod.defaultRack && <span>• Rak: {prod.defaultRack}</span>}
                      </div>
                    </td>

                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold border ${getCategoryBadgeColor(
                          prod.category
                        )}`}
                      >
                        {getCategoryLabel(prod.category)}
                      </span>
                    </td>

                    <td className="py-3.5 px-3">
                      {prod.isHalalCertified ? (
                        <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                          <span>Halal MUI/BPJPH</span>
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-400">Non-Sertifikasi</span>
                      )}
                    </td>

                    <td className="py-3.5 px-3 text-right font-mono text-slate-700 dark:text-slate-300">
                      {formatCurrency(prod.unitCost)} / {prod.unit}
                    </td>

                    <td className="py-3.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                      <div className="flex flex-col items-end gap-1">
                        <span
                          className={`px-2 py-0.5 rounded-md text-xs ${
                            currentWhStock === 0
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-800 animate-pulse"
                              : isLow
                              ? "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300 dark:border-amber-800"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                          }`}
                        >
                          {formatNumber(currentWhStock)} {prod.unit}
                        </span>

                        <button
                          type="button"
                          onClick={() => setShowThresholdModal(true)}
                          className={`text-[10px] font-medium flex items-center gap-1 hover:underline cursor-pointer ${
                            isLow ? "text-rose-600 dark:text-rose-400 font-bold" : "text-slate-400 dark:text-slate-500"
                          }`}
                          title="Klik untuk mengubah ambang batas minimum produk ini"
                        >
                          <span>Batas Min: {prod.minStockAlert}</span>
                          <SlidersHorizontal className="h-2.5 w-2.5 opacity-60" />
                        </button>
                      </div>
                    </td>

                    <td className="py-3.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                      {formatNumber(totalStock)} {prod.unit}
                    </td>

                    <td className="py-3.5 px-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {/* Quick Adjust Button */}
                        <button
                          onClick={() => {
                            setAdjustModalProduct(prod);
                            setAdjustWhId(activeWarehouseId === "ALL" ? warehouses[0]?.id : activeWarehouseId);
                          }}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/40 text-slate-600 dark:text-slate-300 hover:text-emerald-600"
                          title="Mutasi Cepat (Masuk/Keluar)"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>

                        {/* Barcode Label Print */}
                        <button
                          onClick={() => {
                            setSelectedProductForLabels(prod);
                            setShowBarcodeSheetModal(true);
                          }}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                          title="Cetak Barcode Label"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                        </button>

                        {/* Edit Button */}
                        <button
                          onClick={() => handleOpenEdit(prod)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                          title="Edit Master Barang"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>

                        {/* Delete Button */}
                        <button
                          onClick={() => {
                            if (confirm(`Hapus master produk '${prod.name}'?`)) {
                              deleteProduct(prod.id);
                            }
                          }}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-red-50 dark:bg-slate-800 dark:hover:bg-red-950/40 text-slate-400 hover:text-red-600"
                          title="Hapus Produk"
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

      {/* Modal: Quick Inbound/Outbound Stock Adjustment */}
      {adjustModalProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Mutasi Cepat Stok: {adjustModalProduct.name}
              </h3>
              <button
                onClick={() => setAdjustModalProduct(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleApplyAdjustment} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Jenis Pergerakan Stok
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjustType("INBOUND")}
                    className={`py-2 rounded-xl font-bold flex items-center justify-center gap-1.5 border transition-all ${
                      adjustType === "INBOUND"
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                        : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    <ArrowDownLeft className="h-4 w-4" />
                    <span>Barang Masuk (+)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAdjustType("OUTBOUND")}
                    className={`py-2 rounded-xl font-bold flex items-center justify-center gap-1.5 border transition-all ${
                      adjustType === "OUTBOUND"
                        ? "bg-rose-600 text-white border-rose-600 shadow-sm"
                        : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    <ArrowUpRight className="h-4 w-4" />
                    <span>Barang Keluar (-)</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Pilih Gudang Fisik *
                </label>
                <select
                  value={adjustWhId}
                  onChange={(e) => setAdjustWhId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-medium"
                >
                  {warehouses.map((wh) => (
                    <option key={wh.id} value={wh.id}>
                      📍 {wh.name} (Stok Saat Ini: {adjustModalProduct.stocks[wh.id] || 0}{" "}
                      {adjustModalProduct.unit})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Kuantitas Perubahan ({adjustModalProduct.unit}) *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(Number(e.target.value))}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono font-bold text-sm"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Alasan / Referensi Dokumen
                </label>
                <input
                  type="text"
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                  placeholder="Contoh: Titipan donatur, pembagian berkah dhuafa..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setAdjustModalProduct(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className={`px-4 py-2 rounded-xl text-white font-bold shadow-md ${
                    adjustType === "INBOUND"
                      ? "bg-emerald-600 hover:bg-emerald-500"
                      : "bg-rose-600 hover:bg-rose-500"
                  }`}
                >
                  {adjustType === "INBOUND" ? "Simpan Barang Masuk" : "Keluarkan Barang"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add / Edit Product */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <PackageSearch className="h-5 w-5 text-emerald-500" />
                {editingProduct ? "Edit Master Data Barang" : "Tambah Master Data Barang Baru"}
              </h3>
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  if (onCloseCreateModal) onCloseCreateModal();
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-slate-700 dark:text-slate-300">
                      Kode SKU Barang *
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setSkuModalInitialData({
                          name: formData.name,
                          category: formData.category,
                          unit: formData.unit,
                          isHalalCertified: formData.isHalalCertified,
                        });
                        setShowSkuStudioModal(true);
                      }}
                      className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800 transition-colors"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>AI SKU & Standar</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value.toUpperCase() })}
                    placeholder="Contoh: ISL-BRS-PND-25K"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Barcode EAN-13 / QR Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.barcode}
                    onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                    placeholder="8992026001018"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Resmi Barang *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Contoh: Mushaf Al-Qur'an Al-Karim Tajwid Berwarna"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kategori Logistik
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value as ProductCategory })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                  >
                    <option value="SEMBAKO_PANGAN">Sembako & Pangan Halal</option>
                    <option value="ALQURAN_LITERATUR">Al-Qur'an & Literatur Dakwah</option>
                    <option value="PERLENGKAPAN_IBADAH">Perlengkapan Ibadah & Busana</option>
                    <option value="LOGISTIK_BANTUAN_MEDIS">Bantuan Darurat & Medis</option>
                    <option value="KEBERSIHAN_FASILITAS">Kebersihan & Sarana Masjid</option>
                    <option value="PERLENGKAPAN_UMUM">Perlengkapan Umum / Aset</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Satuan Ukur (UoM)
                  </label>
                  <select
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value as Product["unit"] })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                  >
                    <option value="Pcs">Pcs (Buah)</option>
                    <option value="Box">Box</option>
                    <option value="Dus">Dus</option>
                    <option value="Sak 25kg">Sak 25kg</option>
                    <option value="Karton">Karton</option>
                    <option value="Botol">Botol</option>
                    <option value="Paket">Paket</option>
                    <option value="Roll">Roll</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Harga Pokok / Biaya Unit (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.unitCost}
                    onChange={(e) => setFormData({ ...formData, unitCost: Number(e.target.value) })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Batas Minimum Alert Stok
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formData.minStockAlert}
                    onChange={(e) => setFormData({ ...formData, minStockAlert: Number(e.target.value) })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono"
                  />
                </div>
              </div>

              {/* Halal & Batch */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="halalCheck"
                    checked={formData.isHalalCertified}
                    onChange={(e) => setFormData({ ...formData, isHalalCertified: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <label htmlFor="halalCheck" className="font-semibold text-slate-700 dark:text-slate-300">
                    Sertifikasi Halal MUI
                  </label>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    No. Batch Produksi
                  </label>
                  <input
                    type="text"
                    value={formData.batchNumber}
                    onChange={(e) => setFormData({ ...formData, batchNumber: e.target.value })}
                    placeholder="BATCH-2026A"
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Lokasi Rak Bawaan
                  </label>
                  <input
                    type="text"
                    value={formData.defaultRack}
                    onChange={(e) => setFormData({ ...formData, defaultRack: e.target.value })}
                    placeholder="Zona A / Rak 02"
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Initial Stock per Warehouse */}
              <div className="space-y-2">
                <label className="font-bold text-slate-900 dark:text-white block">
                  Stok Awal di Setiap Gudang Fisik:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {warehouses.map((wh) => (
                    <div key={wh.id} className="bg-slate-50 dark:bg-slate-800 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                      <div className="font-semibold text-slate-800 dark:text-slate-200 truncate" title={wh.name}>
                        {wh.name}
                      </div>
                      <div className="mt-1 flex items-center gap-1">
                        <input
                          type="number"
                          min="0"
                          value={formData.initialStocks[wh.id] || 0}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              initialStocks: {
                                ...formData.initialStocks,
                                [wh.id]: Number(e.target.value),
                              },
                            })
                          }
                          className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-900 dark:text-white font-mono font-bold"
                        />
                        <span className="text-slate-400 text-[10px]">{formData.unit}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-md"
                >
                  {editingProduct ? "Simpan Perubahan" : "Simpan Master Barang"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Comprehensive Barcode & QR Code Label Generator Modal */}
      <ProductLabelGeneratorModal
        isOpen={showBarcodeSheetModal}
        onClose={() => setShowBarcodeSheetModal(false)}
        initialProduct={selectedProductForLabels}
      />

      {/* AI SKU Generator & Standardized Naming Convention Modal */}
      <SkuGeneratorModal
        isOpen={showSkuStudioModal}
        onClose={() => setShowSkuStudioModal(false)}
        initialValues={skuModalInitialData}
        onApplySku={handleApplySkuToForm}
      />

      {/* Catalog SKU Consistency Audit Modal */}
      <CatalogSkuAuditModal
        isOpen={showCatalogAuditModal}
        onClose={() => setShowCatalogAuditModal(false)}
      />

      {/* Official Logistics Inventory & Valuation Report Modal */}
      <LogisticsReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        reportType="inventory"
        filteredProducts={filteredProducts}
        allProducts={products}
        activeWarehouseId={activeWarehouseId}
        warehouses={warehouses}
      />

      {/* Low-Stock Threshold Manager Modal */}
      <ThresholdManagerModal
        isOpen={showThresholdModal}
        onClose={() => setShowThresholdModal(false)}
      />

      {/* Floating CSV Download Notification */}
      {csvToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 bg-slate-900 text-white dark:bg-white dark:text-slate-900 px-4 py-3 rounded-xl shadow-2xl border border-emerald-500/50 text-xs animate-fade-in max-w-md">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
          <span className="font-medium flex-1">{csvToast}</span>
          <button
            onClick={() => setCsvToast(null)}
            className="text-slate-400 hover:text-white dark:hover:text-slate-900 transition-colors ml-1 font-bold text-sm"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
};
