import React from "react";
import { PurchaseOrder } from "../types";
import {
  Printer,
  Download,
  X,
  Building2,
  CheckCircle2,
  Calendar,
  Truck,
  ShieldCheck,
  CreditCard,
  UserCheck,
  FileText,
} from "lucide-react";

interface PurchaseOrderPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  purchaseOrder: PurchaseOrder | null;
}

export const PurchaseOrderPrintModal: React.FC<PurchaseOrderPrintModalProps> = ({
  isOpen,
  onClose,
  purchaseOrder,
}) => {
  if (!isOpen || !purchaseOrder) return null;

  const handlePrint = () => {
    window.print();
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const getStatusLabel = (status: PurchaseOrder["status"]) => {
    switch (status) {
      case "DRAFT":
        return { text: "DRAFT PESANAN", color: "text-slate-600 border-slate-300" };
      case "SUBMITTED":
        return { text: "TELAH DITERBITKAN", color: "text-blue-600 border-blue-300" };
      case "CONFIRMED":
        return { text: "DIKONFIRMASI VENDOR", color: "text-indigo-600 border-indigo-300" };
      case "IN_TRANSIT":
        return { text: "DALAM PENGIRIMAN", color: "text-amber-600 border-amber-300" };
      case "PARTIALLY_RECEIVED":
        return { text: "DITERIMA SEBAGIAN", color: "text-teal-600 border-teal-300" };
      case "RECEIVED":
        return { text: "SELESAI / DITERIMA LENGKAP", color: "text-emerald-600 border-emerald-300" };
      case "CANCELLED":
        return { text: "DIBATALKAN", color: "text-rose-600 border-rose-300" };
      default:
        return { text: status, color: "text-slate-600 border-slate-300" };
    }
  };

  const statusInfo = getStatusLabel(purchaseOrder.status);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-4xl w-full shadow-2xl overflow-hidden my-6 max-h-[92vh] flex flex-col">
        {/* Modal Top Bar (Hidden in Print) */}
        <div className="print:hidden flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-emerald-600" />
            <h3 className="font-bold text-slate-800 dark:text-slate-100 text-sm sm:text-base">
              Dokumen Resmi Purchase Order (Surat Pesanan Pengadaan)
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition-all shadow-sm"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak / PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Printable Document Area */}
        <div className="overflow-y-auto p-6 sm:p-10 bg-white text-slate-900 print:p-0 print:m-0 print:overflow-visible">
          {/* Header Kop Surat */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b-2 border-slate-900 pb-5 gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-black text-xl shadow-md">
                ILH
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-emerald-800">
                  ISLAMICITY LOGISTICS HUB
                </h1>
                <p className="text-xs text-slate-600 font-medium">
                  Sistem Rantai Pasok & Pengadaan Logistik Berstandar Halal
                </p>
                <p className="text-[11px] text-slate-500">
                  Jl. TB Simatupang No. 45, Cilandak, Jakarta Selatan • Telp: (021) 7890-1234
                </p>
              </div>
            </div>

            <div className="text-right">
              <div className="inline-block px-3 py-1 border font-bold text-xs uppercase rounded-lg mb-1 tracking-wider bg-slate-50 text-slate-800 border-slate-300">
                SURAT PESANAN (PURCHASE ORDER)
              </div>
              <div className="text-base font-black text-slate-900 tracking-tight">
                {purchaseOrder.poNumber}
              </div>
              <div className="text-xs text-slate-600">
                Tanggal: <span className="font-semibold">{purchaseOrder.orderDate}</span>
              </div>
            </div>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 my-6 text-xs">
            {/* Vendor Box */}
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
              <div className="font-bold text-emerald-800 uppercase tracking-wider text-[11px] mb-2 flex items-center gap-1.5 border-b border-slate-200 pb-1">
                <Building2 className="h-3.5 w-3.5" />
                <span>Pemasok / Vendor Tujuan:</span>
              </div>
              <div className="font-black text-sm text-slate-900">{purchaseOrder.supplierName}</div>
              <div className="text-slate-600 mt-1 font-medium">
                Kode Vendor: <span className="font-mono font-bold text-slate-800">{purchaseOrder.supplierCode}</span>
              </div>
              <div className="text-slate-600">U.P.: <span className="font-semibold">{purchaseOrder.supplierContact}</span></div>
              <div className="text-slate-600">Telepon/WA: <span className="font-semibold">{purchaseOrder.supplierPhone}</span></div>
              <div className="mt-2 text-[11px] text-slate-500">
                Termin Pembayaran: <span className="font-bold text-slate-800">{purchaseOrder.paymentTerms.replace("_", " ")}</span>
              </div>
            </div>

            {/* Ship-To Warehouse Box */}
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
              <div className="font-bold text-emerald-800 uppercase tracking-wider text-[11px] mb-2 flex items-center gap-1.5 border-b border-slate-200 pb-1">
                <Truck className="h-3.5 w-3.5" />
                <span>Alamat Pengiriman (Gudang Tujuan):</span>
              </div>
              <div className="font-black text-sm text-slate-900">{purchaseOrder.destinationWarehouseName}</div>
              <div className="text-slate-600 mt-1">{purchaseOrder.destinationAddress}</div>
              <div className="mt-2 pt-2 border-t border-slate-200 flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Estimasi Kirim:</span>
                <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  {purchaseOrder.expectedDeliveryDate} (Lead Time: {purchaseOrder.promisedLeadTimeDays} Hari)
                </span>
              </div>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden mb-6">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold text-[11px] uppercase">
                  <th className="py-2.5 px-3 text-center w-10">No</th>
                  <th className="py-2.5 px-3">Kode SKU</th>
                  <th className="py-2.5 px-3">Deskripsi Barang & Spesifikasi</th>
                  <th className="py-2.5 px-3 text-center">Satuan</th>
                  <th className="py-2.5 px-3 text-right">Jumlah Pesanan</th>
                  <th className="py-2.5 px-3 text-right">Harga Satuan</th>
                  <th className="py-2.5 px-3 text-right">Total Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {purchaseOrder.items.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/50">
                    <td className="py-2.5 px-3 text-center text-slate-500 font-mono">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{item.sku}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{item.productName}</div>
                      {item.notes && <div className="text-[10px] text-slate-500 italic mt-0.5">{item.notes}</div>}
                    </td>
                    <td className="py-2.5 px-3 text-center">{item.unit}</td>
                    <td className="py-2.5 px-3 text-right font-black text-slate-900">{item.orderQty}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                      {formatCurrency(item.unitPrice)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                      {formatCurrency(item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Financial Totals & Terms */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs mb-8">
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/30">
              <div className="font-bold text-slate-900 mb-2 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>Ketentuan Pengadaan & Syarat Halal:</span>
              </div>
              <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-600">
                <li>Barang harus dalam kondisi 100% baru, utuh, dan sesuai spesifikasi.</li>
                <li>Wajib melampirkan Surat Jalan resmi saat pengiriman ke gudang.</li>
                <li>Pemeriksaan fisik & sertifikasi Halal akan dilakukan saat serah terima di gudang tujuan.</li>
                <li>Faktur penagihan dikirimkan bersama dokumen penerimaan barang (BAST).</li>
              </ul>
              {purchaseOrder.notes && (
                <div className="mt-3 pt-2 border-t border-slate-200 text-[11px] text-slate-700">
                  <span className="font-bold text-slate-800">Catatan Khusus: </span>
                  {purchaseOrder.notes}
                </div>
              )}
            </div>

            <div className="border border-slate-200 rounded-xl p-4 space-y-2 bg-slate-50/50">
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-600">Subtotal Barang:</span>
                <span className="font-mono font-bold text-slate-900">{formatCurrency(purchaseOrder.subtotalAmount)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-600">Ongkos Kirim & Logistik:</span>
                <span className="font-mono font-semibold text-slate-800">
                  {purchaseOrder.shippingCost > 0 ? formatCurrency(purchaseOrder.shippingCost) : "Gratis / Termasuk"}
                </span>
              </div>
              {purchaseOrder.taxAmount > 0 && (
                <div className="flex justify-between py-1 border-b border-slate-200">
                  <span className="text-slate-600">PPN ({purchaseOrder.taxRatePercent}%):</span>
                  <span className="font-mono font-semibold text-slate-800">{formatCurrency(purchaseOrder.taxAmount)}</span>
                </div>
              )}
              <div className="flex justify-between py-2 text-sm bg-emerald-50 px-3 rounded-lg border border-emerald-200 mt-2">
                <span className="font-black text-emerald-900">GRAND TOTAL:</span>
                <span className="font-mono font-black text-emerald-900">{formatCurrency(purchaseOrder.grandTotalAmount)}</span>
              </div>
            </div>
          </div>

          {/* Signatures */}
          <div className="grid grid-cols-3 gap-4 text-center text-xs pt-4 border-t border-slate-200">
            <div>
              <p className="text-slate-500 text-[11px] mb-14">Diterbitkan Oleh (Procurement):</p>
              <div className="font-bold text-slate-900 border-b border-slate-400 pb-1 mx-4">
                {purchaseOrder.issuedBy || "Petugas Pengadaan"}
              </div>
              <p className="text-[10px] text-slate-500 mt-0.5">Islamicity Logistics Hub</p>
            </div>

            <div>
              <p className="text-slate-500 text-[11px] mb-14">Disetujui Oleh (Kepala Logistik):</p>
              <div className="font-bold text-slate-900 border-b border-slate-400 pb-1 mx-4">
                Ust. Ahmad Fauzan, S.T.
              </div>
              <p className="text-[10px] text-slate-500 mt-0.5">Manager Logistik Hub</p>
            </div>

            <div>
              <p className="text-slate-500 text-[11px] mb-14">Konfirmasi Pemasok / Vendor:</p>
              <div className="font-bold text-slate-900 border-b border-slate-400 pb-1 mx-4">
                {purchaseOrder.supplierContact}
              </div>
              <p className="text-[10px] text-slate-500 mt-0.5">{purchaseOrder.supplierName}</p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="print:hidden p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 text-xs font-semibold rounded-xl transition-colors"
          >
            Tutup Pratinjau
          </button>
        </div>
      </div>
    </div>
  );
};
