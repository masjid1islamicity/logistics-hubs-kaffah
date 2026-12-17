import React, { useState, useMemo } from "react";
import { useLogistics } from "../context/LogisticsContext";
import { Product, ProductCategory } from "../types";
import { formatNumber, formatCurrency, getCategoryLabel, getCategoryBadgeColor } from "../utils/formatters";
import {
  SlidersHorizontal,
  X,
  Search,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  ShieldCheck,
  TrendingDown,
  Save,
} from "lucide-react";

interface ThresholdManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToTab?: (tab: string) => void;
}

export const ThresholdManagerModal: React.FC<ThresholdManagerModalProps> = ({
  isOpen,
  onClose,
  onNavigateToTab,
}) => {
  const { products, updateProduct, activeWarehouseId, warehouses } = useLogistics();

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);

  // Local draft values for thresholds { productId: number }
  const [thresholdDrafts, setThresholdDrafts] = useState<Record<string, number>>({});
  const [savedSuccessMessage, setSavedSuccessMessage] = useState<string | null>(null);

  // Category batch setting
  const [batchCategory, setBatchCategory] = useState<ProductCategory>("SEMBAKO_PANGAN");
  const [batchThresholdValue, setBatchThresholdValue] = useState<number>(25);

  if (!isOpen) return null;

  // Initialize draft values from current product minStockAlert
  const getThreshold = (p: Product): number => {
    return thresholdDrafts[p.id] !== undefined ? thresholdDrafts[p.id] : p.minStockAlert;
  };

  const handleThresholdChange = (productId: string, val: number) => {
    const cleanVal = Math.max(0, Math.floor(val));
    setThresholdDrafts((prev) => ({
      ...prev,
      [productId]: cleanVal,
    }));
  };

  const handleSaveIndividual = (prod: Product) => {
    const newThreshold = getThreshold(prod);
    updateProduct(prod.id, { minStockAlert: newThreshold });
    setSavedSuccessMessage(`Ambang batas ${prod.name} diperbarui ke ${newThreshold} ${prod.unit}.`);
    setTimeout(() => setSavedSuccessMessage(null), 3000);
  };

  const handleSaveAllModified = () => {
    let count = 0;
    Object.entries(thresholdDrafts).forEach(([id, threshold]) => {
      const p = products.find((item) => item.id === id);
      if (p && p.minStockAlert !== threshold) {
        updateProduct(id, { minStockAlert: threshold });
        count++;
      }
    });
    setSavedSuccessMessage(`Berhasil menyimpan perubahan ambang batas untuk ${count} SKU barang.`);
    setThresholdDrafts({});
    setTimeout(() => setSavedSuccessMessage(null), 3500);
  };

  const handleApplyBatchCategory = () => {
    const targetProds = products.filter((p) => p.category === batchCategory);
    targetProds.forEach((p) => {
      updateProduct(p.id, { minStockAlert: batchThresholdValue });
    });
    setSavedSuccessMessage(
      `Ambang batas massal diterapkan: ${targetProds.length} produk kategori ${getCategoryLabel(batchCategory)} diatur ke ${batchThresholdValue} unit.`
    );
    setTimeout(() => setSavedSuccessMessage(null), 3500);
  };

  // Filtered Products
  const filteredProducts = products.filter((p) => {
    const totalStock =
      activeWarehouseId === "ALL"
        ? Object.values(p.stocks).reduce<number>((sum, q) => sum + Number(q), 0)
        : p.stocks[activeWarehouseId] || 0;

    const threshold = getThreshold(p);
    const isLow = totalStock <= threshold;

    const matchSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase()) ||
      p.barcode.includes(search);

    const matchCategory = selectedCategory === "ALL" || p.category === selectedCategory;
    const matchLowStock = !showLowStockOnly || isLow;

    return matchSearch && matchCategory && matchLowStock;
  });

  // Calculate live statistics
  const stats = useMemo(() => {
    let lowCount = 0;
    let zeroCount = 0;
    let totalDeficit = 0;

    products.forEach((p) => {
      const stock =
        activeWarehouseId === "ALL"
          ? Object.values(p.stocks).reduce<number>((sum, q) => sum + Number(q), 0)
          : p.stocks[activeWarehouseId] || 0;
      const th = getThreshold(p);

      if (stock === 0) zeroCount++;
      if (stock <= th) {
        lowCount++;
        totalDeficit += Math.max(0, th - stock);
      }
    });

    return { lowCount, zeroCount, totalDeficit, totalProducts: products.length };
  }, [products, thresholdDrafts, activeWarehouseId]);

  const hasUnsavedChanges = Object.keys(thresholdDrafts).length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4 animate-fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-5 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-md text-white">
              <SlidersHorizontal className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base text-white">
                  Konfigurasi Ambang Batas Peringatan Stok (Inventory Thresholds)
                </h3>
                <span className="text-[10px] bg-indigo-500/30 text-indigo-200 px-2 py-0.5 rounded-full border border-indigo-400/40 font-mono">
                  Real-Time Flags
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Tentukan batas stok minimum (Min Alert) per SKU untuk memicu notifikasi otomatis di Dashboard & WMS.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Live Notification Bar / Stats */}
        <div className="px-6 py-3.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-bold">
              <AlertTriangle className="h-4 w-4" />
              <span>{stats.lowCount} SKU Terflag Menipis</span>
            </div>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <div className="text-slate-600 dark:text-slate-300">
              Stok 0 Unit: <strong className="text-rose-600">{stats.zeroCount} SKU</strong>
            </div>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <div className="text-slate-600 dark:text-slate-300">
              Total Defisit Unit: <strong className="font-mono text-slate-900 dark:text-white">{formatNumber(stats.totalDeficit)}</strong>
            </div>
          </div>

          {savedSuccessMessage && (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-200 font-semibold text-xs animate-fade-in border border-emerald-300 dark:border-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{savedSuccessMessage}</span>
            </div>
          )}
        </div>

        {/* Batch Adjust Section */}
        <div className="px-6 py-3 bg-indigo-50/50 dark:bg-indigo-950/20 border-b border-indigo-100 dark:border-indigo-900/40 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-indigo-900 dark:text-indigo-300 flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
              Atur Ambang Batas Cepat per Kategori:
            </span>
            <select
              value={batchCategory}
              onChange={(e) => setBatchCategory(e.target.value as ProductCategory)}
              className="bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-800 rounded-lg px-2.5 py-1 text-xs text-slate-900 dark:text-white font-medium"
            >
              <option value="SEMBAKO_PANGAN">Sembako & Pangan Halal</option>
              <option value="ALQURAN_LITERATUR">Al-Qur'an & Literatur</option>
              <option value="PERLENGKAPAN_IBADAH">Perlengkapan Ibadah & Busana</option>
              <option value="LOGISTIK_BANTUAN_MEDIS">Bantuan Darurat & Medis</option>
              <option value="KEBERSIHAN_FASILITAS">Kebersihan & Sarana Masjid</option>
            </select>
            <span className="text-slate-500">Nilai Ambang:</span>
            <input
              type="number"
              min="1"
              value={batchThresholdValue}
              onChange={(e) => setBatchThresholdValue(Math.max(1, Number(e.target.value)))}
              className="w-16 bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-800 rounded-lg px-2 py-1 text-xs font-mono font-bold text-slate-900 dark:text-white text-center"
            />
            <button
              onClick={handleApplyBatchCategory}
              className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg shadow-xs transition-colors"
            >
              Terapkan Massal
            </button>
          </div>

          {hasUnsavedChanges && (
            <button
              onClick={handleSaveAllModified}
              className="flex items-center gap-1.5 px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg shadow-xs transition-colors animate-pulse"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Simpan Semua Perubahan</span>
            </button>
          )}
        </div>

        {/* Search & Filter Toolbar */}
        <div className="px-6 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari SKU atau nama barang..."
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-slate-900 dark:text-white font-medium"
            >
              <option value="ALL">Semua Kategori</option>
              <option value="SEMBAKO_PANGAN">Sembako & Pangan</option>
              <option value="ALQURAN_LITERATUR">Al-Qur'an & Literatur</option>
              <option value="PERLENGKAPAN_IBADAH">Perlengkapan Ibadah</option>
              <option value="LOGISTIK_BANTUAN_MEDIS">Bantuan Medis</option>
              <option value="KEBERSIHAN_FASILITAS">Kebersihan Fasilitas</option>
            </select>

            <label className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-medium cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showLowStockOnly}
                onChange={(e) => setShowLowStockOnly(e.target.checked)}
                className="rounded text-rose-600 focus:ring-rose-500"
              />
              <span>Hanya yang di Bawah Ambang Batas ⚠️</span>
            </label>
          </div>

          <div className="text-slate-500 font-mono text-[11px]">
            Menampilkan: <strong>{filteredProducts.length}</strong> SKU
          </div>
        </div>

        {/* Product Threshold Table */}
        <div className="flex-1 overflow-y-auto p-6 space-y-2">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                  <th className="py-2.5 px-3">Kode SKU & Nama Produk</th>
                  <th className="py-2.5 px-3">Kategori</th>
                  <th className="py-2.5 px-3 text-right">Stok Fisik Saat Ini</th>
                  <th className="py-2.5 px-3 text-center w-48">Ambang Batas Minimum (Threshold)</th>
                  <th className="py-2.5 px-3 text-center">Status Peringatan</th>
                  <th className="py-2.5 px-3 text-right">Defisit Pemulihan</th>
                  <th className="py-2.5 px-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredProducts.map((prod) => {
                  const totalStock =
                    activeWarehouseId === "ALL"
                      ? Object.values(prod.stocks).reduce<number>((sum, q) => sum + Number(q), 0)
                      : prod.stocks[activeWarehouseId] || 0;

                  const currentThreshold = getThreshold(prod);
                  const isModified = thresholdDrafts[prod.id] !== undefined && thresholdDrafts[prod.id] !== prod.minStockAlert;
                  const isZero = totalStock === 0;
                  const isLow = totalStock <= currentThreshold;
                  const deficit = Math.max(0, currentThreshold - totalStock);

                  return (
                    <tr
                      key={prod.id}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                        isZero
                          ? "bg-rose-50/40 dark:bg-rose-950/20"
                          : isLow
                          ? "bg-amber-50/30 dark:bg-amber-950/15"
                          : ""
                      }`}
                    >
                      <td className="py-3 px-3 max-w-xs">
                        <div className="font-bold text-slate-900 dark:text-white">{prod.name}</div>
                        <div className="flex items-center gap-2 text-[10px] text-slate-500 font-mono mt-0.5">
                          <span>{prod.sku}</span>
                          <span>• {prod.barcode}</span>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${getCategoryBadgeColor(prod.category)}`}>
                          {getCategoryLabel(prod.category)}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        <span
                          className={`px-2 py-0.5 rounded ${
                            isZero
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                              : isLow
                              ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                              : "text-slate-800 dark:text-slate-200"
                          }`}
                        >
                          {formatNumber(totalStock)} {prod.unit}
                        </span>
                      </td>

                      {/* Threshold Input & Presets */}
                      <td className="py-3 px-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleThresholdChange(prod.id, currentThreshold - 5)}
                            className="w-6 h-6 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 font-bold text-xs"
                            title="Kurangi 5"
                          >
                            -
                          </button>
                          <input
                            type="number"
                            min="0"
                            value={currentThreshold}
                            onChange={(e) => handleThresholdChange(prod.id, Number(e.target.value))}
                            className={`w-16 text-center font-mono font-bold text-xs py-1 rounded-lg border ${
                              isModified
                                ? "bg-amber-50 dark:bg-amber-950/60 border-amber-400 text-amber-800 dark:text-amber-200"
                                : "bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => handleThresholdChange(prod.id, currentThreshold + 5)}
                            className="w-6 h-6 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 font-bold text-xs"
                            title="Tambah 5"
                          >
                            +
                          </button>
                        </div>
                        {isModified && (
                          <div className="text-[10px] text-amber-600 font-medium mt-0.5">
                            Sebelumnya: {prod.minStockAlert}
                          </div>
                        )}
                      </td>

                      {/* Status Warning Badge */}
                      <td className="py-3 px-3 text-center">
                        {isZero ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white uppercase tracking-wider animate-pulse">
                            🚨 Habis (0 Unit)
                          </span>
                        ) : isLow ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300">
                            ⚠️ Stok Menipis
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300">
                            ✓ Optimal (Aman)
                          </span>
                        )}
                      </td>

                      {/* Deficit Amount */}
                      <td className="py-3 px-3 text-right font-mono font-bold">
                        {deficit > 0 ? (
                          <span className="text-rose-600 dark:text-rose-400">
                            -{formatNumber(deficit)} {prod.unit}
                          </span>
                        ) : (
                          <span className="text-slate-400 font-normal">0</span>
                        )}
                      </td>

                      {/* Action Button */}
                      <td className="py-3 px-3 text-center">
                        {isModified ? (
                          <button
                            onClick={() => handleSaveIndividual(prod)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-[11px] shadow-xs transition-colors"
                          >
                            Simpan
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400">Tersimpan</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="text-xs text-slate-500">
            Perubahan ambang batas langsung tersinkronisasi ke <strong>Dashboard Alert Feed</strong> dan <strong>Notification Center</strong>.
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              Tutup
            </button>
            {hasUnsavedChanges && (
              <button
                onClick={handleSaveAllModified}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md transition-all"
              >
                Simpan Semua Perubahan
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
