import React, { useState } from "react";
import { PurchaseOrder } from "../types";
import { useLogistics } from "../context/LogisticsContext";
import {
  PackageCheck,
  X,
  Building2,
  Calendar,
  Truck,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Boxes,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

interface ReceivePurchaseOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  purchaseOrder: PurchaseOrder | null;
}

export const ReceivePurchaseOrderModal: React.FC<ReceivePurchaseOrderModalProps> = ({
  isOpen,
  onClose,
  purchaseOrder,
}) => {
  const { receivePurchaseOrder } = useLogistics();

  if (!isOpen || !purchaseOrder) return null;

  // Initialize received qty per item with remaining unreceived qty
  const [receivedQtys, setReceivedQtys] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    purchaseOrder.items.forEach((item) => {
      const remaining = Math.max(0, item.orderQty - (item.receivedQty || 0));
      init[item.productId] = remaining;
    });
    return init;
  });

  const [receiverName, setReceiverName] = useState("Ust. Ahmad Fauzan, S.T.");
  const [receiptNotes, setReceiptNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Calculate actual lead time estimation
  const todayStr = new Date().toISOString().split("T")[0];
  const orderTime = new Date(purchaseOrder.orderDate).getTime();
  const todayTime = new Date(todayStr).getTime();
  const actualDaysElapsed = Math.max(1, Math.round((todayTime - orderTime) / (1000 * 60 * 60 * 24)));
  const isDelayed = actualDaysElapsed > purchaseOrder.promisedLeadTimeDays;
  const isEarly = actualDaysElapsed < purchaseOrder.promisedLeadTimeDays;
  const delayDays = Math.max(0, actualDaysElapsed - purchaseOrder.promisedLeadTimeDays);

  const handleQtyChange = (productId: string, val: number) => {
    setReceivedQtys((prev) => ({
      ...prev,
      [productId]: Math.max(0, val),
    }));
  };

  const handleReceiveAll = () => {
    const allRemaining: Record<string, number> = {};
    purchaseOrder.items.forEach((item) => {
      allRemaining[item.productId] = Math.max(0, item.orderQty - (item.receivedQty || 0));
    });
    setReceivedQtys(allRemaining);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const receivedItemsPayload = purchaseOrder.items.map((item) => ({
      productId: item.productId,
      receivedQty: Number(receivedQtys[item.productId] || 0),
    }));

    // Verify at least one item has qty > 0
    const totalReceivedCount = receivedItemsPayload.reduce((sum, i) => sum + i.receivedQty, 0);
    if (totalReceivedCount <= 0) {
      alert("Harap masukkan jumlah barang yang diterima (minimal 1 unit).");
      setIsSubmitting(false);
      return;
    }

    receivePurchaseOrder(purchaseOrder.id, receivedItemsPayload, receiverName);
    setIsSubmitting(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-3xl w-full shadow-2xl overflow-hidden my-6 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <PackageCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
                Penerimaan Barang Masuk (Inbound PO)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Verifikasi fisik kedatangan barang dari vendor & update otomatis stok gudang
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5 text-xs">
          {/* PO Overview Card */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
            <div>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase font-bold tracking-wider">
                Nomor Surat Pesanan (PO)
              </span>
              <span className="font-mono font-bold text-sm text-slate-900 dark:text-slate-100">
                {purchaseOrder.poNumber}
              </span>
              <span className="block text-[11px] text-slate-500 mt-0.5">
                Tgl Pesan: {purchaseOrder.orderDate}
              </span>
            </div>

            <div>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase font-bold tracking-wider">
                Pemasok / Vendor
              </span>
              <span className="font-bold text-slate-900 dark:text-slate-100 block truncate">
                {purchaseOrder.supplierName}
              </span>
              <span className="text-[11px] text-slate-500">
                {purchaseOrder.supplierContact} ({purchaseOrder.supplierPhone})
              </span>
            </div>

            <div>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase font-bold tracking-wider">
                Gudang Tujuan Penerimaan
              </span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400 block truncate">
                {purchaseOrder.destinationWarehouseName}
              </span>
              <span className="text-[11px] text-slate-500">Penyimpanan Terpadu</span>
            </div>
          </div>

          {/* Lead Time Tracking Evaluation Banner */}
          <div
            className={`p-3.5 rounded-xl border flex items-center justify-between ${
              isDelayed
                ? "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200"
                : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200"
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`p-2 rounded-lg ${
                  isDelayed
                    ? "bg-amber-200/60 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200"
                    : "bg-emerald-200/60 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200"
                }`}
              >
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <div className="font-bold text-xs">
                  Evaluasi Lead Time: {actualDaysElapsed} Hari Pengiriman
                  {isDelayed ? (
                    <span className="ml-2 px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-100">
                      Terlambat {delayDays} Hari
                    </span>
                  ) : isEarly ? (
                    <span className="ml-2 px-2 py-0.5 rounded text-[10px] font-extrabold bg-emerald-200 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-100">
                      Lebih Cepat
                    </span>
                  ) : (
                    <span className="ml-2 px-2 py-0.5 rounded text-[10px] font-extrabold bg-emerald-200 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-100">
                      Tepat Waktu
                    </span>
                  )}
                </div>
                <div className="text-[11px] opacity-80 mt-0.5">
                  Dijanjikan vendor: {purchaseOrder.promisedLeadTimeDays} hari kerja • Tanggal penerimaan aktual: {todayStr}
                </div>
              </div>
            </div>
          </div>

          {/* Items Inbound Table */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="font-bold text-slate-800 dark:text-slate-200 text-xs flex items-center gap-1.5">
                <Boxes className="h-4 w-4 text-emerald-600" />
                <span>Rincian Barang yang Diterima di Gudang:</span>
              </label>
              <button
                type="button"
                onClick={handleReceiveAll}
                className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 underline"
              >
                Terima Semua Sisa Pesanan
              </button>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2.5 px-3">Item / SKU</th>
                    <th className="py-2.5 px-3 text-center">Satuan</th>
                    <th className="py-2.5 px-3 text-center">Dipesan</th>
                    <th className="py-2.5 px-3 text-center">Sudah Masuk</th>
                    <th className="py-2.5 px-3 text-center">Sisa Pesanan</th>
                    <th className="py-2.5 px-3 text-right w-32">Diterima Hari Ini *</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                  {purchaseOrder.items.map((item) => {
                    const alreadyReceived = item.receivedQty || 0;
                    const remaining = Math.max(0, item.orderQty - alreadyReceived);
                    return (
                      <tr key={item.productId} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{item.productName}</div>
                          <div className="font-mono text-[10px] text-slate-500">{item.sku}</div>
                        </td>
                        <td className="py-2.5 px-3 text-center text-slate-600 dark:text-slate-400">{item.unit}</td>
                        <td className="py-2.5 px-3 text-center font-bold text-slate-700 dark:text-slate-300">
                          {item.orderQty}
                        </td>
                        <td className="py-2.5 px-3 text-center text-emerald-600 dark:text-emerald-400 font-semibold">
                          {alreadyReceived}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-amber-600 dark:text-amber-400">
                          {remaining}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            min="0"
                            max={remaining}
                            value={receivedQtys[item.productId] ?? remaining}
                            onChange={(e) => handleQtyChange(item.productId, parseInt(e.target.value) || 0)}
                            className="w-24 px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg text-right font-bold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Receiver Information & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nama Petugas Penerima Gudang *
              </label>
              <input
                type="text"
                required
                value={receiverName}
                onChange={(e) => setReceiverName(e.target.value)}
                placeholder="Nama staf/manager gudang"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Catatan Kondisi Fisik & Surat Jalan Vendor
              </label>
              <input
                type="text"
                value={receiptNotes}
                onChange={(e) => setReceiptNotes(e.target.value)}
                placeholder="Contoh: Kemasan utuh, segel Halal verified, no. SJ-9912"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Auto Action Note */}
          <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-slate-800 dark:text-slate-200">Sistem Logistik Otomatis: </span>
              Menekan tombol konfirmasi akan langsung menambah stok fisik di{" "}
              <strong className="text-emerald-600 dark:text-emerald-400">{purchaseOrder.destinationWarehouseName}</strong>,
              mencatat kartu mutasi stok (Inbound Purchase), dan memperbarui metrik ketepatan waktu vendor.
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold rounded-xl transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition-all shadow-md hover:shadow-lg disabled:opacity-50"
            >
              <PackageCheck className="h-4 w-4" />
              <span>Konfirmasi Masuk Gudang & Selesaikan</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
