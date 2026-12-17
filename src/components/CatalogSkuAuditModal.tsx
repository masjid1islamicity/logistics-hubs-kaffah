import React, { useState } from "react";
import { useLogistics } from "../context/LogisticsContext";
import { Product } from "../types";
import { auditCatalogSkuConsistency } from "../services/skuGeneratorService";
import {
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
  X,
  Layers,
  Wand2,
  Check,
  FileCheck,
} from "lucide-react";

interface CatalogSkuAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CatalogSkuAuditModal: React.FC<CatalogSkuAuditModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { products, updateProduct } = useLogistics();
  const [successToast, setSuccessToast] = useState<string | null>(null);

  if (!isOpen) return null;

  const auditReport = auditCatalogSkuConsistency(products);

  const handleApplySingleRecommendation = (productId: string, newSku: string, newName: string) => {
    updateProduct(productId, {
      sku: newSku,
      name: newName,
    });
    setSuccessToast(`SKU produk berhasil distandarisasi ke '${newSku}'`);
    setTimeout(() => setSuccessToast(null), 3000);
  };

  const handleBatchStandardizeAll = () => {
    const inconsistent = auditReport.results.filter((r) => !r.isConsistent);
    if (inconsistent.length === 0) return;

    if (
      confirm(
        `Apakah Anda yakin ingin menstandarisasi ${inconsistent.length} SKU produk yang terdeteksi tidak standar secara otomatis?`
      )
    ) {
      inconsistent.forEach((item) => {
        updateProduct(item.productId, {
          sku: item.recommendedSku,
          name: item.recommendedName,
        });
      });
      setSuccessToast(`Berhasil menstandarisasi ${inconsistent.length} SKU katalog!`);
      setTimeout(() => setSuccessToast(null), 3500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-3xl max-w-4xl w-full p-6 shadow-2xl space-y-5 border border-slate-200 dark:border-slate-800 my-6">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-gradient-to-br from-indigo-500 to-emerald-600 text-white shadow-md">
              <FileCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                Audit Konsistensi SKU & Standarisasi Katalog
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pemeriksaan kepatuhan format SKU, segmentasi kategori-merek, serta deteksi kode acak (random hash)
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

        {/* Success Toast */}
        {successToast && (
          <div className="bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 text-xs px-4 py-2.5 rounded-2xl flex items-center gap-2 font-semibold animate-fade-in shadow-sm">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{successToast}</span>
          </div>
        )}

        {/* Overview Stats Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Tingkat Konsistensi
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className={`text-2xl font-black ${auditReport.overallScore >= 80 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600"}`}>
                {auditReport.overallScore}%
              </span>
              <span className="text-[11px] text-slate-500">Kepatuhan</span>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Total Master SKU
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {auditReport.totalAudited}
            </div>
          </div>

          <div className="bg-emerald-50 dark:bg-emerald-950/30 p-3.5 rounded-2xl border border-emerald-200 dark:border-emerald-800/60">
            <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3" />
              <span>SKU Sesuai Standar</span>
            </div>
            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              {auditReport.consistentCount}
            </div>
          </div>

          <div className="bg-rose-50 dark:bg-rose-950/30 p-3.5 rounded-2xl border border-rose-200 dark:border-rose-800/60">
            <div className="text-[10px] font-bold text-rose-700 dark:text-rose-300 uppercase tracking-wider flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" />
              <span>Perlu Standarisasi</span>
            </div>
            <div className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
              {auditReport.inconsistentCount}
            </div>
          </div>
        </div>

        {/* Action Header */}
        <div className="flex items-center justify-between pt-2">
          <div className="text-xs text-slate-600 dark:text-slate-400 font-medium">
            Rincian Pemeriksaan SKU Produk:
          </div>

          {auditReport.inconsistentCount > 0 && (
            <button
              onClick={handleBatchStandardizeAll}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-3.5 py-1.5 rounded-xl shadow-sm flex items-center gap-1.5 transition-all"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>Standarisasi Otomatis Semua ({auditReport.inconsistentCount})</span>
            </button>
          )}
        </div>

        {/* Results List */}
        <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1 text-xs">
          {auditReport.results.map((item) => (
            <div
              key={item.productId}
              className={`p-3.5 rounded-2xl border transition-all ${
                item.isConsistent
                  ? "bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-800"
                  : "bg-amber-50/40 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800/60"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {item.productName}
                    </span>
                    {item.isConsistent ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                        <Check className="h-3 w-3" />
                        Terstandar ({item.complianceScore}%)
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" />
                        Perlu Perbaikan
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span className="text-slate-400">SKU Saat Ini:</span>
                    <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded font-bold text-slate-700 dark:text-slate-300">
                      {item.currentSku}
                    </span>

                    {!item.isConsistent && (
                      <>
                        <ArrowRight className="h-3.5 w-3.5 text-emerald-500" />
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-300 dark:border-emerald-800">
                          {item.recommendedSku}
                        </span>
                      </>
                    )}
                  </div>

                  {!item.isConsistent && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-1">
                      ⚠️ {item.issueDescription}
                    </p>
                  )}
                </div>

                {!item.isConsistent && (
                  <button
                    onClick={() =>
                      handleApplySingleRecommendation(
                        item.productId,
                        item.recommendedSku,
                        item.recommendedName
                      )
                    }
                    className="self-start sm:self-center px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-sm text-xs flex items-center gap-1 shrink-0 transition-all"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Terapkan Standar</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end pt-3 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
};
