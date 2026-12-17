import React, { useState } from "react";
import { Product, Warehouse, ProductCategory } from "../types";
import { formatCurrency, formatNumber, getCategoryBadgeColor, getCategoryLabel } from "../utils/formatters";
import {
  AlertTriangle,
  AlertCircle,
  TrendingDown,
  ArrowRight,
  Truck,
  Plus,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Volume2,
  VolumeX,
  X,
  RefreshCw,
  Search,
  Package,
  Building2,
  ShieldAlert,
  ArrowLeftRight,
  CheckCircle2,
  ExternalLink,
  Share2,
  Send,
  SlidersHorizontal,
} from "lucide-react";
import { NotificationCenterModal } from "./NotificationCenterModal";

interface LowStockAlertBannerProps {
  products: Product[];
  warehouses: Warehouse[];
  activeWarehouseId: string;
  onNavigateToTab: (tab: string) => void;
  onOpenNewTransferWithProduct?: (productId: string, sourceWhId?: string, targetWhId?: string) => void;
  onQuickRestockStock: (
    productId: string,
    warehouseId: string,
    quantity: number,
    refNumber: string,
    notes: string
  ) => void;
  onOpenThresholdManager?: () => void;
}

export const LowStockAlertBanner: React.FC<LowStockAlertBannerProps> = ({
  products,
  warehouses,
  activeWarehouseId,
  onNavigateToTab,
  onOpenNewTransferWithProduct,
  onQuickRestockStock,
  onOpenThresholdManager,
}) => {
  const [filterMode, setFilterMode] = useState<"ALL" | "OUT_OF_STOCK" | "CRITICAL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [selectedRestockProduct, setSelectedRestockProduct] = useState<Product | null>(null);
  const [restockWarehouseId, setRestockWarehouseId] = useState<string>("");
  const [restockQty, setRestockQty] = useState<number>(20);
  const [restockPoNumber, setRestockPoNumber] = useState<string>("");
  const [restockNotes, setRestockNotes] = useState<string>("");
  const [restockSuccessMessage, setRestockSuccessMessage] = useState<string | null>(null);

  // AI Rebalance Advice state
  const [aiAnalyzingProduct, setAiAnalyzingProduct] = useState<Product | null>(null);
  const [aiAdviceText, setAiAdviceText] = useState<string | null>(null);
  const [isLoadingAi, setIsLoadingAi] = useState(false);
  const [showNotificationModal, setShowNotificationModal] = useState(false);

  // Calculate low stock items based on activeWarehouseId
  const lowStockData = products
    .map((prod) => {
      const totalStock = Object.values(prod.stocks).reduce<number>((sum, q) => sum + Number(q), 0);
      const currentWhStock =
        activeWarehouseId === "ALL" ? totalStock : prod.stocks[activeWarehouseId] || 0;

      const isOutOfStock = currentWhStock === 0;
      const isCritical = currentWhStock <= prod.minStockAlert;
      const deficit = Math.max(0, prod.minStockAlert - currentWhStock + 10); // buffer 10

      // Find warehouses with surplus (stock > minStockAlert)
      const warehousesWithStock = warehouses
        .map((w) => ({
          warehouse: w,
          qty: prod.stocks[w.id] || 0,
        }))
        .filter((item) => item.qty > 0)
        .sort((a, b) => b.qty - a.qty);

      // Find warehouses with 0 or low stock
      const warehousesDepleted = warehouses
        .map((w) => ({
          warehouse: w,
          qty: prod.stocks[w.id] || 0,
        }))
        .filter((item) => item.qty <= prod.minStockAlert);

      return {
        product: prod,
        currentStock: currentWhStock,
        totalStockAcrossAll: totalStock,
        isOutOfStock,
        isCritical,
        deficit,
        deficitValue: deficit * prod.unitCost,
        warehousesWithStock,
        warehousesDepleted,
      };
    })
    .filter((item) => item.isCritical);

  // Filtered by sub-tabs and search
  const filteredAlerts = lowStockData.filter((item) => {
    if (filterMode === "OUT_OF_STOCK" && !item.isOutOfStock) return false;
    if (filterMode === "CRITICAL" && item.isOutOfStock) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = item.product.name.toLowerCase().includes(q);
      const matchSku = item.product.sku.toLowerCase().includes(q);
      const matchBarcode = item.product.barcode.toLowerCase().includes(q);
      if (!matchName && !matchSku && !matchBarcode) return false;
    }
    return true;
  });

  const outOfStockCount = lowStockData.filter((i) => i.isOutOfStock).length;
  const criticalCount = lowStockData.filter((i) => !i.isOutOfStock && i.isCritical).length;
  const totalDeficitUnits = lowStockData.reduce((sum, i) => sum + i.deficit, 0);
  const totalDeficitValue = lowStockData.reduce((sum, i) => sum + i.deficitValue, 0);

  // Play subtle sound alert when requested
  const playAlertChime = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12); // A5
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.36);
    } catch (e) {
      console.warn("Audio chime not available:", e);
    }
  };

  const handleOpenRestockModal = (product: Product, defaultWhId?: string, suggestedQty: number = 20) => {
    setSelectedRestockProduct(product);
    setRestockWarehouseId(
      defaultWhId || (activeWarehouseId !== "ALL" ? activeWarehouseId : warehouses[0]?.id || "")
    );
    setRestockQty(suggestedQty);
    setRestockPoNumber(`PO-INBOUND-${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, "0")}-${Math.floor(100 + Math.random() * 900)}`);
    setRestockNotes("Restock otomatis dari sistem peringatan dini (Low Stock Alert)");
  };

  const handleExecuteRestock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRestockProduct || !restockWarehouseId || restockQty <= 0) return;

    onQuickRestockStock(
      selectedRestockProduct.id,
      restockWarehouseId,
      restockQty,
      restockPoNumber,
      restockNotes
    );

    const whName = warehouses.find((w) => w.id === restockWarehouseId)?.name || "Gudang";
    setRestockSuccessMessage(
      `✓ Berhasil menambahkan +${restockNumber(restockQty)} ${selectedRestockProduct.unit} ${selectedRestockProduct.name} ke ${whName}.`
    );
    setSelectedRestockProduct(null);

    setTimeout(() => {
      setRestockSuccessMessage(null);
    }, 4500);
  };

  const restockNumber = (num: number) => formatNumber(num);

  const handleRequestAIRebalanceAdvice = async (product: Product) => {
    setAiAnalyzingProduct(product);
    setIsLoadingAi(true);
    setAiAdviceText(null);

    const total = Object.values(product.stocks).reduce<number>((a, b) => a + Number(b), 0);
    const whStockMap = warehouses.map((w) => `${w.name} (${w.city}): ${product.stocks[w.id] || 0} ${product.unit}`);

    const promptText = `Mohon berikan rekomendasi aksi cepat penyeimbangan stok (Inter-Warehouse Rebalancing & Replenishment) untuk barang berikut:
Nama Barang: ${product.name} (SKU: ${product.sku})
Batas Minimum Aman (Min Alert): ${product.minStockAlert} ${product.unit}
Total Stok Saat Ini: ${total} ${product.unit}
Kondisi per Gudang:
${whStockMap.join("\n")}

Berikan rekomendasi konkret:
1. Gudang mana yang harus mengirim transfer stok ke gudang yang kekurangan (beserta estimasi jumlah unit yang ideal agar kedua gudang tetap aman).
2. Jika seluruh gudang kekurangan, hitung jumlah PO restock yang harus segera dipesan ke supplier.
3. Tips penyimpanan & prioritas distribusi.`;

    try {
      const res = await fetch("/api/ai/ask-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: promptText,
          contextData: {
            productName: product.name,
            sku: product.sku,
            minStockAlert: product.minStockAlert,
            unitCost: product.unitCost,
            warehouses: warehouses.map((w) => ({ id: w.id, name: w.name, stock: product.stocks[w.id] || 0 })),
          },
        }),
      });
      const data = await res.json();
      if (data.success && data.answer) {
        setAiAdviceText(data.answer);
      } else {
        setAiAdviceText(
          `Rekomendasi WMS: Lakukan transfer dari gudang dengan stok tertinggi ke gudang yang kosong. Sisakan minimal buffer ${product.minStockAlert} unit di gudang pengirim.`
        );
      }
    } catch (err) {
      setAiAdviceText(
        `Rekomendasi Cerdas: Deteksi stok menunjukkan ketersediaan di gudang utama masih memadai. Segera buat Surat Jalan Transfer untuk mengisi gudang cabang yang menipis.`
      );
    } finally {
      setIsLoadingAi(false);
    }
  };

  // If there are no low stock items at all, show a reassuring green status bar
  if (lowStockData.length === 0) {
    return (
      <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl p-4 text-emerald-900 dark:text-emerald-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="font-bold text-sm flex items-center gap-2">
              <span>Sistem Monitoring Stok Real-Time: Semua SKU Dalam Batas Aman</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-200 dark:bg-emerald-800 text-emerald-800 dark:text-emerald-100 font-semibold">
                100% Optimal
              </span>
            </div>
            <p className="text-xs text-emerald-700 dark:text-emerald-300/80 mt-0.5">
              {activeWarehouseId === "ALL"
                ? `Seluruh ${products.length} SKU pada semua fasilitas gudang memiliki kuantitas di atas ambang batas minimum.`
                : `Semua SKU pada fasilitas ini berada di atas ambang batas minimum operasional.`}
            </p>
          </div>
        </div>

        <button
          onClick={() => onNavigateToTab("inventory")}
          className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 shadow-sm transition-all whitespace-nowrap"
        >
          <span>Buka Master Inventaris</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 border-2 border-rose-200 dark:border-rose-900/60 rounded-2xl shadow-sm overflow-hidden transition-all">
      {/* Toast Notification Success if restocked */}
      {restockSuccessMessage && (
        <div className="bg-emerald-600 text-white px-4 py-2.5 text-xs font-semibold flex items-center justify-between animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{restockSuccessMessage}</span>
          </div>
          <button onClick={() => setRestockSuccessMessage(null)} className="hover:opacity-80">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Alert Header */}
      <div className="bg-gradient-to-r from-rose-500/10 via-amber-500/10 to-rose-500/5 p-4 sm:p-5 border-b border-rose-100 dark:border-rose-900/40">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-rose-500 text-white flex items-center justify-center shadow-md shadow-rose-500/30 shrink-0 relative animate-pulse">
              <AlertTriangle className="h-6 w-6" />
              <span className="absolute -top-1 -right-1 h-4 w-4 bg-amber-400 rounded-full border-2 border-white dark:border-slate-900 flex items-center justify-center text-[9px] font-black text-slate-950">
                {lowStockData.length}
              </span>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                  Pusat Peringatan Otomatis: Stok Menipis & Kritis (Low Stock Alert)
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/90 text-rose-800 dark:text-rose-200 border border-rose-300 dark:border-rose-800 text-[10px] font-black uppercase tracking-wider">
                  Tindakan Diperlukan
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                Terdeteksi <strong className="text-rose-600 dark:text-rose-400 font-bold">{lowStockData.length} SKU</strong> berada di bawah batas stok minimum operasional.
                Total kebutuhan pemulihan: <strong>{formatNumber(totalDeficitUnits)} unit</strong> (Valuasi Defisit: {formatCurrency(totalDeficitValue)}).
              </p>
            </div>
          </div>

          {/* Quick Header Controls */}
          <div className="flex flex-wrap items-center gap-2 self-end lg:self-center">
            {/* Threshold Settings Trigger */}
            {onOpenThresholdManager && (
              <button
                onClick={onOpenThresholdManager}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 shadow-sm transition-all"
                title="Konfigurasi Ambang Batas Minimum per SKU"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-amber-500" />
                <span>Atur Ambang Batas</span>
              </button>
            )}

            {/* Notification Dispatch Button */}
            <button
              onClick={() => setShowNotificationModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition-all"
              title="Kirim Notifikasi Alert Stok Kritis via WhatsApp / Email"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Kirim Alert (WA/Email)</span>
            </button>

            {/* Chime Sound Trigger */}
            <button
              onClick={() => {
                setIsMuted(!isMuted);
                if (isMuted) playAlertChime();
              }}
              title={isMuted ? "Aktifkan Bunyi Peringatan" : "Matikan Bunyi"}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 transition-colors shadow-sm"
            >
              {isMuted ? <VolumeX className="h-3.5 w-3.5 text-slate-400" /> : <Volume2 className="h-3.5 w-3.5 text-rose-500 animate-bounce" />}
              <span className="hidden sm:inline">{isMuted ? "Mute" : "Audio On"}</span>
            </button>

            {/* Collapse/Expand Toggle */}
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white shadow-sm transition-all"
            >
              <span>{isCollapsed ? `Tampilkan Rincian (${lowStockData.length} SKU)` : "Sembunyikan"}</span>
              {isCollapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Filter Chips & Quick Search (Only if not collapsed) */}
        {!isCollapsed && (
          <div className="mt-4 pt-3 border-t border-rose-100/80 dark:border-rose-900/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setFilterMode("ALL")}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition-colors ${
                  filterMode === "ALL"
                    ? "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-sm"
                    : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100"
                }`}
              >
                Semua Peringatan ({lowStockData.length})
              </button>

              <button
                onClick={() => setFilterMode("OUT_OF_STOCK")}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition-colors flex items-center gap-1 ${
                  filterMode === "OUT_OF_STOCK"
                    ? "bg-rose-600 text-white shadow-sm"
                    : "bg-white dark:bg-slate-800 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-50"
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
                <span>Stok Habis / 0 Unit ({outOfStockCount})</span>
              </button>

              <button
                onClick={() => setFilterMode("CRITICAL")}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition-colors ${
                  filterMode === "CRITICAL"
                    ? "bg-amber-600 text-white shadow-sm"
                    : "bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900/60 hover:bg-amber-50"
                }`}
              >
                ⚠️ Kritis / Menipis ({criticalCount})
              </button>
            </div>

            {/* Search Box */}
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari SKU atau Nama Barang..."
                className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-8 pr-3 py-1 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 w-full sm:w-56"
              />
            </div>
          </div>
        )}
      </div>

      {/* Alert List Body */}
      {!isCollapsed && (
        <div className="p-4 sm:p-5 divide-y divide-slate-100 dark:divide-slate-800 space-y-4">
          {filteredAlerts.length === 0 ? (
            <div className="py-8 text-center text-slate-500 text-xs">
              Tidak ada data peringatan yang cocok dengan filter.
            </div>
          ) : (
            filteredAlerts.map((item) => {
              const p = item.product;
              const percentOfMin = Math.min(100, Math.round((item.currentStock / (p.minStockAlert || 1)) * 100));
              const topSurplusWh = item.warehousesWithStock[0];

              return (
                <div
                  key={p.id}
                  className="pt-4 first:pt-0 flex flex-col xl:flex-row xl:items-center justify-between gap-4 hover:bg-slate-50/60 dark:hover:bg-slate-800/30 p-3 rounded-2xl transition-all"
                >
                  {/* Left Column: Product Info & Severity */}
                  <div className="space-y-1.5 flex-1 max-w-xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                        {p.sku}
                      </span>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                        {p.name}
                      </h4>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getCategoryBadgeColor(p.category)}`}>
                        {getCategoryLabel(p.category)}
                      </span>
                    </div>

                    {/* Stock Meter */}
                    <div className="flex items-center gap-3">
                      <div className="flex-1 max-w-xs">
                        <div className="flex items-center justify-between text-[11px] font-semibold mb-1">
                          <span className={item.isOutOfStock ? "text-rose-600 font-bold" : "text-amber-600"}>
                            {item.isOutOfStock ? "🚨 Stok Habis (0 unit)" : `Sisa: ${formatNumber(item.currentStock)} ${p.unit}`}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            Batas Aman: {formatNumber(p.minStockAlert)} {p.unit}
                          </span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              item.isOutOfStock
                                ? "w-1 bg-rose-500"
                                : percentOfMin < 50
                                ? "bg-rose-500"
                                : "bg-amber-500"
                            }`}
                            style={{ width: `${Math.max(4, percentOfMin)}%` }}
                          />
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 block">
                          Defisit: -{formatNumber(item.deficit)} {p.unit}
                        </span>
                        <span className="text-[10px] text-slate-400 block">
                          Est. Nilai: {formatCurrency(item.deficitValue)}
                        </span>
                      </div>
                    </div>

                    {/* Multi-Warehouse Distribution Insights */}
                    <div className="bg-slate-50 dark:bg-slate-800/80 rounded-xl p-2.5 border border-slate-200/80 dark:border-slate-700/60 text-xs">
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                        <Building2 className="h-3 w-3" />
                        <span>Ketersediaan Stok Antar-Fasilitas Gudang Fisik:</span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {warehouses.map((wh) => {
                          const whQty = p.stocks[wh.id] || 0;
                          const isWhDepleted = whQty <= p.minStockAlert;
                          const isWhZero = whQty === 0;

                          return (
                            <span
                              key={wh.id}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                                isWhZero
                                  ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-900"
                                  : isWhDepleted
                                  ? "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-900"
                                  : "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900"
                              }`}
                            >
                              <strong>{wh.name}:</strong> {formatNumber(whQty)} {p.unit}
                              {whQty > p.minStockAlert && " (Surplus ✨)"}
                            </span>
                          );
                        })}
                      </div>

                      {/* Smart Rebalance Hint */}
                      {topSurplusWh && topSurplusWh.qty > p.minStockAlert && (
                        <div className="mt-2 text-[11px] text-emerald-700 dark:text-emerald-300 flex items-center gap-1 font-medium bg-emerald-50/70 dark:bg-emerald-950/40 p-1.5 rounded-lg border border-emerald-200/60 dark:border-emerald-800/40">
                          <Sparkles className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          <span>
                            <strong>Peluang Rebalancing:</strong> {topSurplusWh.warehouse.name} memiliki surplus <strong>{formatNumber(topSurplusWh.qty)} {p.unit}</strong>. Anda dapat mentransfer stok untuk memenuhi kekurangan tanpa biaya pengadaan baru.
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Column: Proactive Action Buttons */}
                  <div className="flex flex-wrap sm:flex-nowrap xl:flex-col items-center sm:items-stretch gap-2 shrink-0 self-end xl:self-center">
                    {/* Action 1: Instant Transfer Rebalancing */}
                    <button
                      onClick={() => {
                        if (onOpenNewTransferWithProduct) {
                          onOpenNewTransferWithProduct(
                            p.id,
                            topSurplusWh?.warehouse.id,
                            item.warehousesDepleted[0]?.warehouse.id
                          );
                        } else {
                          onNavigateToTab("transfers");
                        }
                      }}
                      className="w-full flex items-center justify-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-3 py-2 rounded-xl text-xs shadow-sm transition-all"
                      title="Buat Surat Jalan Transfer Antar-Gudang"
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" />
                      <span>Transfer Rebalance</span>
                    </button>

                    {/* Action 2: Quick Restock Inbound Modal */}
                    <button
                      onClick={() => handleOpenRestockModal(p, undefined, item.deficit)}
                      className="w-full flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-2 rounded-xl text-xs shadow-sm transition-all"
                      title="Terima Barang Masuk / PO Cepat"
                    >
                      <Plus className="h-3.5 w-3.5 shrink-0" />
                      <span>Restock Cepat (PO)</span>
                    </button>

                    {/* Action 3: AI Advice Modal Trigger */}
                    <button
                      onClick={() => handleRequestAIRebalanceAdvice(p)}
                      className="w-full flex items-center justify-center gap-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold px-3 py-1.5 rounded-xl text-xs border border-slate-200 dark:border-slate-700 transition-colors"
                      title="Analisis Cerdas AI Gemini"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-teal-500 shrink-0" />
                      <span>Konsultasi AI</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Restock Modal Dialog */}
      {selectedRestockProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="h-9 w-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                  <Plus className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    Restock Cepat (Inbound PO)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Penerimaan stok instan & update kartu stok WMS
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedRestockProduct(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleExecuteRestock} className="space-y-3.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div className="font-bold text-slate-900 dark:text-white text-sm">
                  {selectedRestockProduct.name}
                </div>
                <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                  SKU: <span className="font-mono">{selectedRestockProduct.sku}</span> • Batas Min: {selectedRestockProduct.minStockAlert} {selectedRestockProduct.unit}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Pilih Fasilitas Gudang Tujuan
                </label>
                <select
                  value={restockWarehouseId}
                  onChange={(e) => setRestockWarehouseId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500"
                  required
                >
                  {warehouses.map((wh) => (
                    <option key={wh.id} value={wh.id}>
                      📍 {wh.name} (Stok Saat Ini: {selectedRestockProduct.stocks[wh.id] || 0} {selectedRestockProduct.unit})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Jumlah Masuk ({selectedRestockProduct.unit})
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={restockQty}
                    onChange={(e) => setRestockQty(Math.max(1, Number(e.target.value)))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    No. Referensi PO / DO
                  </label>
                  <input
                    type="text"
                    value={restockPoNumber}
                    onChange={(e) => setRestockPoNumber(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Catatan Pengadaan / Keterangan
                </label>
                <textarea
                  rows={2}
                  value={restockNotes}
                  onChange={(e) => setRestockNotes(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500"
                  placeholder="Keterangan vendor supplier / PO..."
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedRestockProduct(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md transition-all"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Simpan & Tambah Stok</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* AI Advice Modal Dialog */}
      {aiAnalyzingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="h-9 w-9 rounded-xl bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center font-bold">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                    Rekomendasi Cerdas Gemini AI WMS
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Strategi Rebalancing & Pengadaan Darurat
                  </p>
                </div>
              </div>
              <button
                onClick={() => setAiAnalyzingProduct(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/60 text-xs">
              <div className="font-bold text-teal-900 dark:text-teal-200">
                {aiAnalyzingProduct.name} ({aiAnalyzingProduct.sku})
              </div>
              <div className="text-teal-700 dark:text-teal-400 mt-0.5">
                Batas Minimum: {aiAnalyzingProduct.minStockAlert} {aiAnalyzingProduct.unit} • Harga Pokok: {formatCurrency(aiAnalyzingProduct.unitCost)}
              </div>
            </div>

            {isLoadingAi ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3 text-xs text-slate-500">
                <RefreshCw className="h-6 w-6 text-teal-500 animate-spin" />
                <span>Gemini AI sedang menghitung estimasi buffer stock & optimasi transfer antar-gudang...</span>
              </div>
            ) : (
              <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700 whitespace-pre-wrap">
                {aiAdviceText}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setAiAnalyzingProduct(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
              >
                Tutup Panduan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notification Center Modal */}
      <NotificationCenterModal
        isOpen={showNotificationModal}
        onClose={() => setShowNotificationModal(false)}
        initialEventType="CRITICAL_STOCK"
      />
    </div>
  );
};
