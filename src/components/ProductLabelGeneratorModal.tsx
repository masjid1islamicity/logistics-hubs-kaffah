import React, { useState, useEffect, useRef } from "react";
import { useLogistics } from "../context/LogisticsContext";
import { Product, StockOpnameSession, StockOpnameItem } from "../types";
import {
  BarcodeType,
  LabelPresetSize,
  LabelConfig,
  DEFAULT_LABEL_CONFIG,
  generateQRCodeDataUrl,
  renderBarcodeSvg,
  buildQrPayload,
} from "../utils/barcodeService";
import { getCategoryLabel } from "../utils/formatters";
import {
  QrCode,
  Barcode,
  Printer,
  Sliders,
  Layers,
  Copy,
  Download,
  CheckCircle2,
  AlertCircle,
  Eye,
  Settings,
  X,
  Search,
  Check,
  Building2,
  Package,
  Sparkles,
  RefreshCw,
  FileSpreadsheet,
  Grid,
} from "lucide-react";

interface ProductLabelGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialProduct?: Product | null;
  initialSession?: StockOpnameSession | null;
}

export const ProductLabelGeneratorModal: React.FC<ProductLabelGeneratorModalProps> = ({
  isOpen,
  onClose,
  initialProduct = null,
  initialSession = null,
}) => {
  const { products, warehouses, activeWarehouseId } = useLogistics();

  // Mode Selection: "SINGLE" | "BATCH" | "CUSTOM_TEXT"
  const [generationMode, setGenerationMode] = useState<"SINGLE" | "BATCH" | "CUSTOM_TEXT">(
    initialProduct ? "SINGLE" : initialSession ? "BATCH" : "SINGLE"
  );

  // Selected Products for Batch Printing
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>(() => {
    if (initialProduct) return [initialProduct.id];
    if (initialSession) {
      return initialSession.items.map((i) => i.productId);
    }
    return products.slice(0, 4).map((p) => p.id);
  });

  // Single Product selection
  const [singleProductId, setSingleProductId] = useState<string>(
    initialProduct?.id || products[0]?.id || ""
  );

  // Custom code input for quick custom label
  const [customText, setCustomText] = useState("ISL-CUSTOM-PALLET-01");
  const [customTitle, setCustomTitle] = useState("Pallet Logistik Bantuan");
  const [customSubtext, setCustomSubtext] = useState("Zona Transit Gudang");

  // Label configuration
  const [config, setConfig] = useState<LabelConfig>(DEFAULT_LABEL_CONFIG);

  // Filters for batch selection
  const [productSearch, setProductSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [warehouseStockFilter, setWarehouseStockFilter] = useState(
    activeWarehouseId === "ALL" ? "" : activeWarehouseId
  );

  // QR Code Cache (productId -> dataUrl)
  const [qrCodeUrls, setQrCodeUrls] = useState<Record<string, string>>({});
  const [customQrUrl, setCustomQrUrl] = useState<string>("");

  // Feedback states
  const [copySuccess, setCopySuccess] = useState(false);
  const [activeTab, setActiveTab] = useState<"PREVIEW" | "CONFIG" | "SELECTION">("PREVIEW");

  // Single product object
  const singleProduct = products.find((p) => p.id === singleProductId) || products[0];

  // List of selected product objects
  const selectedProducts = products.filter((p) => selectedProductIds.includes(p.id));

  // Generate QR Code data URLs whenever selected products or config changes
  useEffect(() => {
    let isMounted = true;

    async function generateAllQrs() {
      const urls: Record<string, string> = {};
      const prodsToGen = generationMode === "SINGLE" && singleProduct ? [singleProduct] : selectedProducts;

      for (const prod of prodsToGen) {
        const payload = buildQrPayload(prod, config.qrPayloadType);
        const dataUrl = await generateQRCodeDataUrl(payload, { width: 160 });
        urls[prod.id] = dataUrl;
      }

      if (isMounted) {
        setQrCodeUrls(urls);
      }

      if (generationMode === "CUSTOM_TEXT") {
        const custUrl = await generateQRCodeDataUrl(customText, { width: 160 });
        if (isMounted) {
          setCustomQrUrl(custUrl);
        }
      }
    }

    if (isOpen) {
      generateAllQrs();
    }

    return () => {
      isMounted = false;
    };
  }, [
    isOpen,
    generationMode,
    singleProductId,
    selectedProductIds,
    customText,
    config.qrPayloadType,
    products,
  ]);

  if (!isOpen) return null;

  // Toggle select all
  const handleToggleSelectAll = () => {
    const filtered = filteredProductsList.map((p) => p.id);
    const allSelected = filtered.every((id) => selectedProductIds.includes(id));
    if (allSelected) {
      setSelectedProductIds((prev) => prev.filter((id) => !filtered.includes(id)));
    } else {
      setSelectedProductIds((prev) => Array.from(new Set([...prev, ...filtered])));
    }
  };

  const handleToggleProduct = (id: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Filtered products list for selector
  const filteredProductsList = products.filter((p) => {
    const matchSearch =
      !productSearch ||
      p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.sku.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.barcode.includes(productSearch);

    const matchCategory = categoryFilter === "ALL" || p.category === categoryFilter;

    const matchWarehouse =
      !warehouseStockFilter || (p.stocks[warehouseStockFilter] || 0) > 0;

    return matchSearch && matchCategory && matchWarehouse;
  });

  // Calculate items to render in print sheet with copies
  const printableItems: Array<{ product: Product; copyIndex: number }> = [];

  if (generationMode === "SINGLE" && singleProduct) {
    const count = config.useStockQtyAsCopies
      ? Math.max(1, (warehouseStockFilter ? singleProduct.stocks[warehouseStockFilter] : Object.values(singleProduct.stocks).reduce<number>((a, b) => a + Number(b), 0)) || 1)
      : config.copiesPerItem;

    for (let i = 0; i < count; i++) {
      printableItems.push({ product: singleProduct, copyIndex: i + 1 });
    }
  } else if (generationMode === "BATCH") {
    selectedProducts.forEach((prod) => {
      const count = config.useStockQtyAsCopies
        ? Math.max(1, (warehouseStockFilter ? prod.stocks[warehouseStockFilter] : Object.values(prod.stocks).reduce<number>((a, b) => a + Number(b), 0)) || 1)
        : config.copiesPerItem;

      for (let i = 0; i < count; i++) {
        printableItems.push({ product: prod, copyIndex: i + 1 });
      }
    });
  }

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadSVG = (product: Product) => {
    const svgEl = document.getElementById(`barcode-svg-${product.id}`);
    if (!svgEl) return;

    const svgData = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
    const svgUrl = URLSearchParams ? URL.createObjectURL(svgBlob) : "";
    const downloadLink = document.createElement("a");
    downloadLink.href = svgUrl;
    downloadLink.download = `Barcode-${product.sku}.svg`;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
  };

  return (
    <div
      id="modal-label-generator"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-6xl w-full p-4 sm:p-6 shadow-2xl space-y-4 max-h-[95vh] flex flex-col print:p-0 print:border-0 print:shadow-none print:max-w-none print:w-full print:h-auto print:overflow-visible">
        {/* Modal Header (Hidden on Print) */}
        <div className="flex items-start justify-between pb-3 border-b border-slate-200 dark:border-slate-800 shrink-0 print:hidden">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 flex items-center justify-center shadow-md font-bold">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-bold text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
                Generator & Pencetakan Label Barcode / QR Code
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 font-bold border border-amber-300 dark:border-amber-800">
                  Thermal & A4 Sticker
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Cetak stiker barcode mesin-terbaca (Code 128 / QR) untuk rak, kemasan, atau audit Stock Opname.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-4 py-2 rounded-xl shadow-md transition-all active:scale-95"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak Label ({printableItems.length} Tag)</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Top Control Bar & Mode Switcher (Hidden on Print) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5 shrink-0 print:hidden text-xs">
          {/* Mode Selector */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setGenerationMode("SINGLE")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all ${
                generationMode === "SINGLE"
                  ? "bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-400 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
              }`}
            >
              <Package className="h-3.5 w-3.5" />
              <span>Single SKU</span>
            </button>

            <button
              type="button"
              onClick={() => setGenerationMode("BATCH")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all ${
                generationMode === "BATCH"
                  ? "bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-400 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Batch Multi-Barang ({selectedProductIds.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setGenerationMode("CUSTOM_TEXT")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all ${
                generationMode === "CUSTOM_TEXT"
                  ? "bg-white dark:bg-slate-700 text-amber-600 dark:text-amber-400 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>Kode Bebas / Custom</span>
            </button>
          </div>

          {/* Quick Tab switcher */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveTab("PREVIEW")}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 ${
                activeTab === "PREVIEW"
                  ? "bg-amber-500 text-slate-950"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Pratinjau Lembar</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("CONFIG")}
              className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 ${
                activeTab === "CONFIG"
                  ? "bg-amber-500 text-slate-950"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Format & Ukuran</span>
            </button>

            {generationMode === "BATCH" && (
              <button
                type="button"
                onClick={() => setActiveTab("SELECTION")}
                className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1 ${
                  activeTab === "SELECTION"
                    ? "bg-amber-500 text-slate-950"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                }`}
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>Pilih Barang ({selectedProductIds.length})</span>
              </button>
            )}
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-1 print:overflow-visible print:p-0">
          {/* CONFIG TAB */}
          {activeTab === "CONFIG" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {/* Symbology & Dimensions */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Barcode className="h-4 w-4 text-amber-500" />
                  <span>1. Jenis Barcode & Ukuran Label Kertas</span>
                </h4>

                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block">
                    Simbol Barcode (Symbology):
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfig({ ...config, barcodeType: "HYBRID" })}
                      className={`p-2.5 rounded-xl border text-left flex items-start gap-2 ${
                        config.barcodeType === "HYBRID"
                          ? "bg-amber-50 dark:bg-amber-950/40 border-amber-500 text-amber-900 dark:text-amber-200 font-bold"
                          : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      <Layers className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                      <div>
                        <div>Hybrid (1D + QR 2D)</div>
                        <div className="text-[10px] font-normal text-slate-500">Paling lengkap & fleksibel</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setConfig({ ...config, barcodeType: "CODE128" })}
                      className={`p-2.5 rounded-xl border text-left flex items-start gap-2 ${
                        config.barcodeType === "CODE128"
                          ? "bg-amber-50 dark:bg-amber-950/40 border-amber-500 text-amber-900 dark:text-amber-200 font-bold"
                          : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      <Barcode className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                      <div>
                        <div>Barcode Code 128 (1D)</div>
                        <div className="text-[10px] font-normal text-slate-500">Standar laser scanner</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setConfig({ ...config, barcodeType: "QR_CODE" })}
                      className={`p-2.5 rounded-xl border text-left flex items-start gap-2 ${
                        config.barcodeType === "QR_CODE"
                          ? "bg-amber-50 dark:bg-amber-950/40 border-amber-500 text-amber-900 dark:text-amber-200 font-bold"
                          : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      <QrCode className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                      <div>
                        <div>QR Code Matriks (2D)</div>
                        <div className="text-[10px] font-normal text-slate-500">Kamera HP & high density</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setConfig({ ...config, barcodeType: "EAN13" })}
                      className={`p-2.5 rounded-xl border text-left flex items-start gap-2 ${
                        config.barcodeType === "EAN13"
                          ? "bg-amber-50 dark:bg-amber-950/40 border-amber-500 text-amber-900 dark:text-amber-200 font-bold"
                          : "bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      <Barcode className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                      <div>
                        <div>EAN-13 Retail (1D)</div>
                        <div className="text-[10px] font-normal text-slate-500">13 Angka Numerik Standar</div>
                      </div>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2">
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block">
                    Preset Kertas / Dimensi Stiker:
                  </label>
                  <select
                    value={config.presetSize}
                    onChange={(e) => setConfig({ ...config, presetSize: e.target.value as LabelPresetSize })}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                  >
                    <option value="THERMAL_70x40">Thermal Stiker Box / Rak (70mm × 40mm) - Rekomendasi</option>
                    <option value="THERMAL_50x30">Thermal Stiker Mini / SKU (50mm × 30mm)</option>
                    <option value="PALLET_100x60">Label Pallet / Peti Besar (100mm × 60mm)</option>
                    <option value="A4_GRID_10">Kertas Stiker A4 (Grid 2 Kolom × 5 Baris = 10 Tag/Halaman)</option>
                    <option value="A4_GRID_21">Kertas Stiker A4 (Grid 3 Kolom × 7 Baris = 21 Tag/Halaman - T&J 108)</option>
                    <option value="A4_GRID_40">Kertas Stiker A4 (Grid 4 Kolom × 10 Baris = 40 Mini Tag)</option>
                  </select>
                </div>

                <div className="space-y-1.5 pt-2">
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block">
                    Isi Payload Data QR Code:
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfig({ ...config, qrPayloadType: "SKU_ONLY" })}
                      className={`p-1.5 rounded-lg border text-center text-[11px] ${
                        config.qrPayloadType === "SKU_ONLY"
                          ? "bg-amber-500 text-slate-950 font-bold border-amber-500"
                          : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700"
                      }`}
                    >
                      SKU Saja
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfig({ ...config, qrPayloadType: "BARCODE_ONLY" })}
                      className={`p-1.5 rounded-lg border text-center text-[11px] ${
                        config.qrPayloadType === "BARCODE_ONLY"
                          ? "bg-amber-500 text-slate-950 font-bold border-amber-500"
                          : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700"
                      }`}
                    >
                      No. Barcode
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfig({ ...config, qrPayloadType: "FULL_JSON" })}
                      className={`p-1.5 rounded-lg border text-center text-[11px] ${
                        config.qrPayloadType === "FULL_JSON"
                          ? "bg-amber-500 text-slate-950 font-bold border-amber-500"
                          : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700"
                      }`}
                    >
                      JSON Lengkap
                    </button>
                  </div>
                </div>
              </div>

              {/* Elements Visibility & Copies */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-emerald-500" />
                  <span>2. Elemen Informasi yang Ditampilkan</span>
                </h4>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label className="flex items-center gap-2 p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showBrand}
                      onChange={(e) => setConfig({ ...config, showBrand: e.target.checked })}
                      className="rounded text-amber-500"
                    />
                    <span>Header Organisasi</span>
                  </label>

                  <label className="flex items-center gap-2 p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showProductName}
                      onChange={(e) => setConfig({ ...config, showProductName: e.target.checked })}
                      className="rounded text-amber-500"
                    />
                    <span>Nama Resmi Barang</span>
                  </label>

                  <label className="flex items-center gap-2 p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showSku}
                      onChange={(e) => setConfig({ ...config, showSku: e.target.checked })}
                      className="rounded text-amber-500"
                    />
                    <span>Kode SKU</span>
                  </label>

                  <label className="flex items-center gap-2 p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showBarcodeText}
                      onChange={(e) => setConfig({ ...config, showBarcodeText: e.target.checked })}
                      className="rounded text-amber-500"
                    />
                    <span>Teks Angka Barcode</span>
                  </label>

                  <label className="flex items-center gap-2 p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showRack}
                      onChange={(e) => setConfig({ ...config, showRack: e.target.checked })}
                      className="rounded text-amber-500"
                    />
                    <span>Lokasi Rak / Aisle</span>
                  </label>

                  <label className="flex items-center gap-2 p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showCategory}
                      onChange={(e) => setConfig({ ...config, showCategory: e.target.checked })}
                      className="rounded text-amber-500"
                    />
                    <span>Kategori & Satuan</span>
                  </label>

                  <label className="flex items-center gap-2 p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showHalalBadge}
                      onChange={(e) => setConfig({ ...config, showHalalBadge: e.target.checked })}
                      className="rounded text-amber-500"
                    />
                    <span>Badge Halal MUI</span>
                  </label>

                  <label className="flex items-center gap-2 p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.showBatchExp}
                      onChange={(e) => setConfig({ ...config, showBatchExp: e.target.checked })}
                      className="rounded text-amber-500"
                    />
                    <span>No. Batch Produksi</span>
                  </label>
                </div>

                {/* Copies configuration */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-2">
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block">
                    Jumlah Salinan Label yang Dicetak:
                  </label>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-500">Jumlah Cetak:</span>
                      <input
                        type="number"
                        min="1"
                        max="200"
                        disabled={config.useStockQtyAsCopies}
                        value={config.copiesPerItem}
                        onChange={(e) => setConfig({ ...config, copiesPerItem: Math.max(1, Number(e.target.value)) })}
                        className="w-20 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1 text-center font-bold text-slate-900 dark:text-white disabled:opacity-50"
                      />
                      <span className="text-slate-500">lembar/SKU</span>
                    </div>

                    <label className="flex items-center gap-1.5 text-[11px] cursor-pointer text-amber-700 dark:text-amber-400 font-semibold">
                      <input
                        type="checkbox"
                        checked={config.useStockQtyAsCopies}
                        onChange={(e) => setConfig({ ...config, useStockQtyAsCopies: e.target.checked })}
                        className="rounded text-amber-500"
                      />
                      <span>Samakan dengan Jumlah Stok Fisik</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SELECTION TAB (FOR BATCH MODE) */}
          {activeTab === "SELECTION" && generationMode === "BATCH" && (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative min-w-[200px] flex-1">
                    <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Cari SKU, Nama Barang, Barcode..."
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs"
                    />
                  </div>

                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">Semua Kategori</option>
                    <option value="SEMBAKO_PANGAN">Sembako & Pangan Halal</option>
                    <option value="ALQURAN_LITERATUR">Al-Qur'an & Literatur</option>
                    <option value="PERLENGKAPAN_IBADAH">Perlengkapan Ibadah</option>
                    <option value="LOGISTIK_BANTUAN_MEDIS">Bantuan Darurat & Medis</option>
                    <option value="KEBERSIHAN_FASILITAS">Kebersihan & Fasilitas</option>
                    <option value="PERLENGKAPAN_UMUM">Perlengkapan Umum</option>
                  </select>

                  <select
                    value={warehouseStockFilter}
                    onChange={(e) => setWarehouseStockFilter(e.target.value)}
                    className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs"
                  >
                    <option value="">Semua Gudang</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        Hanya yang ada stok di {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleSelectAll}
                    className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 font-semibold"
                  >
                    Pilih / Lepas Semua ({filteredProductsList.length})
                  </button>

                  <span className="font-bold text-amber-600 dark:text-amber-400">
                    {selectedProductIds.length} Terpilih
                  </span>
                </div>
              </div>

              {/* Product Grid selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-[50vh] overflow-y-auto">
                {filteredProductsList.map((prod) => {
                  const isSelected = selectedProductIds.includes(prod.id);
                  const totalStock = Object.values(prod.stocks).reduce<number>((a, b) => a + Number(b), 0);

                  return (
                    <div
                      key={prod.id}
                      onClick={() => handleToggleProduct(prod.id)}
                      className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-2.5 ${
                        isSelected
                          ? "bg-amber-50 dark:bg-amber-950/40 border-amber-500 shadow-sm ring-1 ring-amber-500/30"
                          : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}}
                        className="rounded text-amber-500 mt-1"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-slate-900 dark:text-white truncate">
                          {prod.name}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500">
                          <span>{prod.sku}</span>
                          <span>•</span>
                          <span>{prod.barcode}</span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                          <span>Rak: {prod.defaultRack || "-"}</span>
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            Stok: {totalStock} {prod.unit}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SINGLE PRODUCT PICKER IF IN SINGLE MODE */}
          {generationMode === "SINGLE" && activeTab === "PREVIEW" && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs print:hidden">
              <div className="flex items-center gap-2 flex-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                  Pilih Master Barang:
                </span>
                <select
                  value={singleProductId}
                  onChange={(e) => setSingleProductId(e.target.value)}
                  className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white font-medium flex-1 max-w-md"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} [{p.sku}] - Barcode: {p.barcode}
                    </option>
                  ))}
                </select>
              </div>

              {singleProduct && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDownloadSVG(singleProduct)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-200 font-semibold"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download SVG</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* CUSTOM CODE INPUT IF IN CUSTOM_TEXT MODE */}
          {generationMode === "CUSTOM_TEXT" && activeTab === "PREVIEW" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs print:hidden">
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Isi Barcode / SKU / UID:
                </label>
                <input
                  type="text"
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value.toUpperCase())}
                  placeholder="ISL-PLT-001"
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 font-mono font-bold"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Nama Label / Judul:
                </label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="Peti Bantuan Sembako"
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Lokasi / Catatan Subteks:
                </label>
                <input
                  type="text"
                  value={customSubtext}
                  onChange={(e) => setCustomSubtext(e.target.value)}
                  placeholder="Zona Transit Rak 04"
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5"
                />
              </div>
            </div>
          )}

          {/* PREVIEW & PRINT SHEET */}
          {(activeTab === "PREVIEW" || activeTab === "CONFIG") && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 print:hidden">
                <span className="font-semibold flex items-center gap-1.5">
                  <Printer className="h-3.5 w-3.5 text-emerald-500" />
                  <span>
                    Pratinjau Hasil Cetak ({printableItems.length || (generationMode === "CUSTOM_TEXT" ? 1 : 0)} Label
                    Siap Dicetak):
                  </span>
                </span>
                <span className="text-[11px] bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full font-mono">
                  Ukuran: {config.presetSize} • Format: {config.barcodeType}
                </span>
              </div>

              {/* Printable Canvas Area */}
              <div
                id="printable-labels-container"
                className={`bg-slate-200 dark:bg-slate-950/80 p-4 rounded-2xl border border-slate-300 dark:border-slate-800 overflow-x-auto min-h-[300px] flex justify-center print:bg-white print:p-0 print:border-0 print:m-0`}
              >
                <div
                  className={`grid gap-3 print:gap-1.5 ${
                    config.presetSize === "A4_GRID_40"
                      ? "grid-cols-2 sm:grid-cols-4 print:grid-cols-4"
                      : config.presetSize === "A4_GRID_21"
                      ? "grid-cols-1 sm:grid-cols-3 print:grid-cols-3"
                      : config.presetSize === "A4_GRID_10"
                      ? "grid-cols-1 sm:grid-cols-2 print:grid-cols-2"
                      : config.presetSize === "THERMAL_50x30"
                      ? "grid-cols-1 sm:grid-cols-3 md:grid-cols-4 print:grid-cols-3"
                      : "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 print:grid-cols-2"
                  } w-full max-w-5xl print:max-w-none`}
                >
                  {/* If custom text mode */}
                  {generationMode === "CUSTOM_TEXT" && (
                    <CustomLabelItem
                      key="custom-item"
                      code={customText}
                      title={customTitle}
                      subtext={customSubtext}
                      config={config}
                      qrUrl={customQrUrl}
                    />
                  )}

                  {/* If product items */}
                  {generationMode !== "CUSTOM_TEXT" &&
                    printableItems.map(({ product, copyIndex }) => {
                      const qrUrl = qrCodeUrls[product.id] || "";
                      return (
                        <ProductLabelCard
                          key={`${product.id}-${copyIndex}`}
                          product={product}
                          copyIndex={copyIndex}
                          totalCopies={config.copiesPerItem}
                          config={config}
                          qrUrl={qrUrl}
                        />
                      );
                    })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Controls (Hidden on Print) */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800 shrink-0 print:hidden text-xs">
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <Sparkles className="h-4 w-4 text-amber-500" />
            <span>
              Label kompatibel dengan semua scanner barcode 1D laser & kamera smartphone modul Stock Opname.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-5 py-2 rounded-xl shadow-lg transition-all active:scale-95"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak Sekarang (Print Sheet)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Individual Product Label Card with dynamic SVG Barcode and QR code
 */
interface ProductLabelCardProps {
  product: Product;
  copyIndex: number;
  totalCopies: number;
  config: LabelConfig;
  qrUrl: string;
}

const ProductLabelCard: React.FC<ProductLabelCardProps> = ({
  product,
  copyIndex,
  totalCopies,
  config,
  qrUrl,
}) => {
  const barcodeSvgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (barcodeSvgRef.current) {
      const barcodeValue = product.barcode || product.sku;
      const isThermalSmall = config.presetSize === "THERMAL_50x30";
      const isPalletLarge = config.presetSize === "PALLET_100x60";

      renderBarcodeSvg(barcodeSvgRef.current, barcodeValue, config.barcodeType, {
        width: isThermalSmall ? 1.2 : isPalletLarge ? 2.2 : 1.6,
        height: isThermalSmall ? 28 : isPalletLarge ? 55 : 38,
        displayValue: config.showBarcodeText,
        fontSize: isThermalSmall ? 9 : 11,
      });
    }
  }, [product, config.barcodeType, config.presetSize, config.showBarcodeText]);

  const isMini = config.presetSize === "THERMAL_50x30" || config.presetSize === "A4_GRID_40";
  const isPallet = config.presetSize === "PALLET_100x60";

  return (
    <div
      className={`bg-white text-slate-900 border-2 border-dashed border-slate-300 rounded-xl p-3 shadow-sm flex flex-col justify-between print:border print:border-slate-800 print:shadow-none print:break-inside-avoid print:page-break-inside-avoid ${
        isMini ? "min-h-[140px] text-[10px]" : isPallet ? "min-h-[260px] text-xs p-5" : "min-h-[180px] text-xs"
      }`}
    >
      {/* Header */}
      <div className="border-b border-slate-200 pb-1 flex items-center justify-between">
        {config.showBrand && (
          <div className="font-extrabold text-[9px] sm:text-[10px] text-emerald-800 uppercase tracking-wider">
            {config.customSubtext || "ISLAMICITY LOGISTICS HUB"}
          </div>
        )}
        {config.showHalalBadge && product.isHalalCertified && (
          <span className="text-[9px] font-bold px-1.5 py-0.2 bg-emerald-100 text-emerald-800 rounded border border-emerald-300">
            HALAL MUI
          </span>
        )}
      </div>

      {/* Product Title & SKU */}
      <div className="py-1">
        {config.showProductName && (
          <div className={`font-bold text-slate-900 line-clamp-2 leading-tight ${isMini ? "text-[10px]" : "text-xs"}`}>
            {product.name}
          </div>
        )}
        {config.showSku && (
          <div className="font-mono text-[11px] font-bold text-slate-700 flex items-center gap-1.5 mt-0.5">
            <span className="text-slate-400 text-[9px]">SKU:</span>
            <span>{product.sku}</span>
          </div>
        )}
      </div>

      {/* Code Graphic Area */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-1.5 flex items-center justify-center my-1">
        {config.barcodeType === "HYBRID" ? (
          <div className="flex items-center justify-between w-full gap-2">
            <div className="flex-1 flex flex-col items-center">
              <svg
                id={`barcode-svg-${product.id}`}
                ref={barcodeSvgRef}
                className="w-full max-h-12 overflow-visible"
              />
            </div>
            {qrUrl && (
              <div className="shrink-0 bg-white p-1 rounded border border-slate-200">
                <img
                  src={qrUrl}
                  alt="QR Code"
                  className={isMini ? "h-10 w-10" : "h-14 w-14"}
                />
              </div>
            )}
          </div>
        ) : config.barcodeType === "QR_CODE" ? (
          <div className="flex flex-col items-center py-1">
            {qrUrl && (
              <img
                src={qrUrl}
                alt="QR Code"
                className={isMini ? "h-16 w-16" : isPallet ? "h-28 w-28" : "h-20 w-20"}
              />
            )}
            <span className="font-mono text-[10px] text-slate-600 font-bold mt-1">
              {product.sku}
            </span>
          </div>
        ) : (
          <div className="w-full flex flex-col items-center">
            <svg
              id={`barcode-svg-${product.id}`}
              ref={barcodeSvgRef}
              className="w-full max-h-14 overflow-visible"
            />
          </div>
        )}
      </div>

      {/* Footer Info */}
      <div className="border-t border-slate-200 pt-1 flex items-center justify-between text-[9px] text-slate-600 font-medium">
        <div>
          {config.showRack && (
            <span>Rak: <strong className="text-slate-900">{product.defaultRack || "Gudang Utama"}</strong></span>
          )}
          {config.showBatchExp && product.batchNumber && (
            <span className="ml-2">Batch: <strong>{product.batchNumber}</strong></span>
          )}
        </div>

        <div className="text-right">
          {config.showUnit && <span>UoM: <strong>{product.unit}</strong></span>}
          {totalCopies > 1 && (
            <span className="ml-1.5 text-slate-400">({copyIndex}/{totalCopies})</span>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * Custom Label Item Card for free-form barcodes
 */
interface CustomLabelItemProps {
  code: string;
  title: string;
  subtext: string;
  config: LabelConfig;
  qrUrl: string;
}

const CustomLabelItem: React.FC<CustomLabelItemProps> = ({
  code,
  title,
  subtext,
  config,
  qrUrl,
}) => {
  const barcodeSvgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (barcodeSvgRef.current && code) {
      renderBarcodeSvg(barcodeSvgRef.current, code, config.barcodeType, {
        width: 1.8,
        height: 40,
        displayValue: true,
        fontSize: 11,
      });
    }
  }, [code, config.barcodeType]);

  return (
    <div className="bg-white text-slate-900 border-2 border-dashed border-slate-300 rounded-xl p-4 shadow-sm flex flex-col justify-between min-h-[190px] text-xs">
      <div className="border-b border-slate-200 pb-1 flex items-center justify-between">
        <div className="font-extrabold text-[10px] text-emerald-800 uppercase tracking-wider">
          ISLAMICITY LOGISTICS HUB
        </div>
        <span className="text-[9px] font-bold px-1.5 py-0.2 bg-amber-100 text-amber-800 rounded">
          CUSTOM TAG
        </span>
      </div>

      <div className="py-1">
        <div className="font-bold text-slate-900 text-sm">{title || "Custom Pallet Tag"}</div>
        <div className="font-mono text-xs font-bold text-slate-700">{code}</div>
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-lg p-2 flex items-center justify-center my-1">
        {config.barcodeType === "HYBRID" ? (
          <div className="flex items-center justify-between w-full gap-2">
            <svg ref={barcodeSvgRef} className="w-full max-h-12" />
            {qrUrl && <img src={qrUrl} alt="QR" className="h-14 w-14" />}
          </div>
        ) : config.barcodeType === "QR_CODE" ? (
          <div className="flex flex-col items-center">
            {qrUrl && <img src={qrUrl} alt="QR" className="h-20 w-20" />}
            <span className="font-mono text-[10px] font-bold mt-1">{code}</span>
          </div>
        ) : (
          <svg ref={barcodeSvgRef} className="w-full max-h-14" />
        )}
      </div>

      <div className="border-t border-slate-200 pt-1 flex items-center justify-between text-[10px] text-slate-600">
        <span>Lokasi: <strong>{subtext || "Transit Area"}</strong></span>
        <span>Tanggal: <strong>{new Date().toLocaleDateString("id-ID")}</strong></span>
      </div>
    </div>
  );
};
