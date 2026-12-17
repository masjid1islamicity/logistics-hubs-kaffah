import React, { useState, useEffect } from "react";
import {
  ProductCategory,
  Product,
  SkuGeneratorInput,
  SkuSuggestion,
} from "../types";
import {
  requestAISkuSuggestions,
  generateLocalStandardizedSku,
  CATEGORY_SKU_CODES,
} from "../services/skuGeneratorService";
import {
  Sparkles,
  Barcode,
  Layers,
  Building2,
  Tag,
  Check,
  Copy,
  ArrowRight,
  ShieldCheck,
  HelpCircle,
  X,
  Sliders,
  CheckCircle2,
  RefreshCw,
  Box,
  Hash,
} from "lucide-react";

interface SkuGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialValues?: {
    name?: string;
    category?: ProductCategory;
    brand?: string;
    variant?: string;
    size?: string;
    unit?: Product["unit"];
    isHalalCertified?: boolean;
  };
  onApplySku?: (suggestion: SkuSuggestion) => void;
}

const POPULAR_BRANDS = [
  "Sania",
  "Bimoli",
  "Gulaku",
  "Indomie",
  "Syamil",
  "Cordoba",
  "Kemenag",
  "Rabbani",
  "Wadimor",
  "Atlas",
  "Dompet Dhuafa",
  "Baznas",
  "Lifebuoy",
  "Wardah",
  "SOS",
];

const POPULAR_SIZES = ["25 Kg", "5 Kg", "1 Kg", "2 Liter", "1 Liter", "500 ml", "A5", "A4", "B5", "XL", "L", "M", "Jumbo", "Standard"];

export const SkuGeneratorModal: React.FC<SkuGeneratorModalProps> = ({
  isOpen,
  onClose,
  initialValues,
  onApplySku,
}) => {
  const [category, setCategory] = useState<ProductCategory>(
    initialValues?.category || "SEMBAKO_PANGAN"
  );
  const [brand, setBrand] = useState(initialValues?.brand || "");
  const [productName, setProductName] = useState(initialValues?.name || "");
  const [variant, setVariant] = useState(initialValues?.variant || "");
  const [size, setSize] = useState(initialValues?.size || "");
  const [packagingUnit, setPackagingUnit] = useState<string>(
    initialValues?.unit || "Pcs"
  );
  const [isHalal, setIsHalal] = useState<boolean>(
    initialValues?.isHalalCertified ?? true
  );
  const [prefix, setPrefix] = useState("ISL");

  const [isLoading, setIsLoading] = useState(false);
  const [isAiPowered, setIsAiPowered] = useState(false);
  const [suggestions, setSuggestions] = useState<SkuSuggestion[]>([]);
  const [standardizedTitle, setStandardizedTitle] = useState("");
  const [selectedSuggestionId, setSelectedSuggestionId] = useState<string>("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Parse initial values on open
  useEffect(() => {
    if (isOpen) {
      if (initialValues?.category) setCategory(initialValues.category);
      if (initialValues?.name) {
        setProductName(initialValues.name);
        // Try auto-extracting brand & size if empty
        if (!brand) {
          const firstWord = initialValues.name.split(" ")[0];
          if (firstWord && firstWord.length > 2) setBrand(firstWord);
        }
      }
      if (initialValues?.isHalalCertified !== undefined) {
        setIsHalal(initialValues.isHalalCertified);
      }
      if (initialValues?.unit) setPackagingUnit(initialValues.unit);

      // Generate initial local suggestions
      runGenerate(false);
    }
  }, [isOpen, initialValues]);

  if (!isOpen) return null;

  const runGenerate = async (useAi: boolean = true) => {
    setIsLoading(true);
    const input: SkuGeneratorInput = {
      category,
      brandOrPublisher: brand.trim() || undefined,
      productName: productName.trim() || undefined,
      variantOrType: variant.trim() || productName.trim() || undefined,
      sizeOrWeight: size.trim() || undefined,
      packagingUnit,
      isHalalCertified: isHalal,
      customPrefix: prefix.trim() || "ISL",
    };

    if (useAi) {
      const result = await requestAISkuSuggestions(input);
      setSuggestions(result.suggestions);
      setStandardizedTitle(result.standardizedTitle);
      setIsAiPowered(result.isAiGenerated);
      if (result.suggestions.length > 0) {
        setSelectedSuggestionId(result.suggestions[0].id);
      }
    } else {
      const result = generateLocalStandardizedSku(input);
      setSuggestions(result.suggestions);
      setStandardizedTitle(result.standardizedTitle);
      setIsAiPowered(false);
      if (result.suggestions.length > 0) {
        setSelectedSuggestionId(result.suggestions[0].id);
      }
    }
    setIsLoading(false);
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleSelectAndApply = (sug: SkuSuggestion) => {
    if (onApplySku) {
      onApplySku(sug);
    }
    onClose();
  };

  const selectedSuggestion = suggestions.find((s) => s.id === selectedSuggestionId) || suggestions[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-3xl max-w-4xl w-full p-6 shadow-2xl space-y-5 border border-slate-200 dark:border-slate-800 my-6">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white shadow-md">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-base text-slate-900 dark:text-white">
                  AI SKU Generator & Tata Nama Katalog Standar
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 flex items-center gap-1">
                  <Sparkles className="h-2.5 w-2.5" />
                  WMS Naming Standard
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Standarisasi kode SKU terstruktur (Prefix-Kategori-Brand-Tipe-Ukuran) untuk efisiensi barcode picking & audit multi-gudang
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Studio Grid: Inputs on Left (40%), Output Cards on Right (60%) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          {/* Left Column: Attribute Form */}
          <div className="lg:col-span-5 space-y-4 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Sliders className="h-3.5 w-3.5 text-emerald-500" />
                  <span>Atribut & Parameter Produk</span>
                </span>
                <span className="text-[10px] text-slate-400 font-mono">
                  Prefix: {prefix}
                </span>
              </div>

              {/* Category */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Kategori Logistik *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ProductCategory)}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-medium"
                >
                  <option value="SEMBAKO_PANGAN">Sembako & Pangan Halal (SMB)</option>
                  <option value="ALQURAN_LITERATUR">Al-Qur'an & Literatur (ALQ)</option>
                  <option value="PERLENGKAPAN_IBADAH">Perlengkapan Ibadah (IBD)</option>
                  <option value="LOGISTIK_BANTUAN_MEDIS">Bantuan & Medis (MED)</option>
                  <option value="KEBERSIHAN_FASILITAS">Kebersihan Fasilitas (KBH)</option>
                  <option value="PERLENGKAPAN_UMUM">Perlengkapan Umum (UMM)</option>
                </select>
              </div>

              {/* Brand / Publisher */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    Merek / Produsen / Penerbit
                  </label>
                  <span className="text-[10px] text-slate-400">Penting untuk hierarki SKU</span>
                </div>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Contoh: Sania, Syamil, Indomie, Rabbani..."
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                />
                {/* Brand quick chips */}
                <div className="flex flex-wrap gap-1 mt-1.5 max-h-16 overflow-y-auto">
                  {POPULAR_BRANDS.slice(0, 8).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBrand(b)}
                      className={`text-[10px] px-2 py-0.5 rounded-lg border transition-all ${
                        brand.toLowerCase() === b.toLowerCase()
                          ? "bg-emerald-600 text-white border-emerald-600 font-bold"
                          : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100"
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>

              {/* Product Name / Type */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama / Tipe Barang
                </label>
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => {
                    setProductName(e.target.value);
                    if (!variant) setVariant(e.target.value);
                  }}
                  placeholder="Contoh: Minyak Goreng Sawit Pouch"
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                />
              </div>

              {/* Size / Weight & Packaging */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Ukuran / Berat / Volume
                  </label>
                  <input
                    type="text"
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    placeholder="25 Kg, 2 Liter, A5..."
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                  />
                  <div className="flex flex-wrap gap-1 mt-1">
                    {POPULAR_SIZES.slice(0, 4).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSize(s)}
                        className={`text-[9px] px-1.5 py-0.5 rounded border ${
                          size === s
                            ? "bg-emerald-600 text-white border-emerald-600 font-bold"
                            : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Satuan Kemasan (UoM)
                  </label>
                  <select
                    value={packagingUnit}
                    onChange={(e) => setPackagingUnit(e.target.value)}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                  >
                    <option value="Pcs">Pcs</option>
                    <option value="Box">Box</option>
                    <option value="Dus">Dus</option>
                    <option value="Sak 25kg">Sak 25kg</option>
                    <option value="Karton">Karton</option>
                    <option value="Botol">Botol</option>
                    <option value="Paket">Paket</option>
                  </select>
                </div>
              </div>

              {/* Halal & Prefix */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="flex items-center gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isHalal}
                    onChange={(e) => setIsHalal(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                  />
                  <span className="font-semibold text-[11px] text-slate-800 dark:text-slate-200 flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                    Halal Certified
                  </span>
                </label>

                <div className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] text-slate-400 font-semibold">Prefix:</span>
                  <input
                    type="text"
                    maxLength={4}
                    value={prefix}
                    onChange={(e) => setPrefix(e.target.value.toUpperCase())}
                    className="w-16 bg-slate-100 dark:bg-slate-700 border-0 rounded px-2 py-0.5 font-mono font-bold text-xs uppercase"
                  />
                </div>
              </div>
            </div>

            {/* Action Trigger Button */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => runGenerate(true)}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold py-2.5 px-4 rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>Menganalisis Naming Convention (AI)...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>✨ Generate Standar SKU & Nama (AI)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right Column: Suggestions Cards & Breakdown */}
          <div className="lg:col-span-7 space-y-4">
            {/* Header info */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div>
                <span className="font-bold text-slate-800 dark:text-slate-200 text-xs flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-emerald-500" />
                  <span>Rekomendasi Format SKU ({suggestions.length} Pola Standar)</span>
                </span>
                {isAiPowered && (
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 mt-0.5">
                    <Sparkles className="h-3 w-3" />
                    Didukung Gemini AI Flash Model untuk taksonomi industri
                  </span>
                )}
              </div>

              {selectedSuggestion && onApplySku && (
                <button
                  type="button"
                  onClick={() => handleSelectAndApply(selectedSuggestion)}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-3.5 py-1.5 rounded-xl shadow-sm flex items-center gap-1.5 transition-all"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Terapkan SKU Pilihan</span>
                </button>
              )}
            </div>

            {/* Standardized Title Banner */}
            {standardizedTitle && (
              <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 rounded-2xl text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
                    Nama Katalog Standar yang Direkomendasikan
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(standardizedTitle, "std-title")}
                    className="text-[10px] text-emerald-600 hover:text-emerald-800 font-semibold flex items-center gap-1"
                  >
                    {copiedId === "std-title" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedId === "std-title" ? "Tersalin!" : "Salin Nama"}</span>
                  </button>
                </div>
                <div className="font-bold text-slate-900 dark:text-white text-xs">
                  {standardizedTitle}
                </div>
              </div>
            )}

            {/* Suggestion Cards */}
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {suggestions.map((sug) => {
                const isSelected = sug.id === selectedSuggestionId;

                return (
                  <div
                    key={sug.id}
                    onClick={() => setSelectedSuggestionId(sug.id)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-3 ${
                      isSelected
                        ? "bg-white dark:bg-slate-800/90 border-emerald-500 ring-2 ring-emerald-500/20 shadow-md"
                        : "bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-slate-300"
                    }`}
                  >
                    {/* Top row: SKU Code & Style Badge */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-black text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-900 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 tracking-wide">
                            {sug.sku}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopy(sug.sku, sug.id);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                            title="Salin SKU"
                          >
                            {copiedId === sug.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                        <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 mt-1">
                          {sug.styleName}
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                          {sug.confidenceScore}% Akurat
                        </span>
                        <div className="text-[10px] text-slate-400 font-mono mt-1">
                          Barcode: {sug.suggestedBarcode}
                        </div>
                      </div>
                    </div>

                    {/* Segments Visual Breakdown */}
                    <div className="space-y-1.5 bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                        <Layers className="h-3 w-3" />
                        <span>Struktur & Segmentasi Kode:</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {sug.segments.map((seg, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[10px]"
                            title={`${seg.label}: ${seg.meaning}`}
                          >
                            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              {seg.code}
                            </span>
                            <span className="text-slate-400 text-[9px]">({seg.label})</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Explanation */}
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      {sug.explanation}
                    </p>

                    {/* Footer Actions */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <div className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Box className="h-3 w-3 text-slate-400" />
                        <span>Saran Lokasi: <strong>{sug.recommendedRack || "Zona A"}</strong></span>
                      </div>

                      {onApplySku && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectAndApply(sug);
                          }}
                          className={`text-xs font-bold px-3 py-1.5 rounded-xl flex items-center gap-1 transition-all ${
                            isSelected
                              ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm"
                              : "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-300"
                          }`}
                        >
                          <Check className="h-3 w-3" />
                          <span>Gunakan SKU Ini</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800 text-xs">
          <div className="text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <Barcode className="h-4 w-4 text-emerald-500" />
            <span>Format SKU yang dipilih otomatis kompatibel dengan EAN-13 Barcode & QR Code Rak.</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
            >
              Tutup
            </button>
            {selectedSuggestion && onApplySku && (
              <button
                type="button"
                onClick={() => handleSelectAndApply(selectedSuggestion)}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-md active:scale-95 transition-all flex items-center gap-1.5"
              >
                <Check className="h-4 w-4" />
                <span>Terapkan: {selectedSuggestion.sku}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
