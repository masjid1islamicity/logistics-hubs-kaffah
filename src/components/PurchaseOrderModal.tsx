import React, { useState, useEffect } from "react";
import { PurchaseOrder, PurchaseOrderItem, PaymentTerm } from "../types";
import { useLogistics } from "../context/LogisticsContext";
import {
  FilePlus,
  X,
  Plus,
  Trash2,
  Building2,
  Truck,
  Calendar,
  CreditCard,
  Boxes,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

interface PurchaseOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSupplierId?: string;
  poToEdit?: PurchaseOrder | null;
}

export const PurchaseOrderModal: React.FC<PurchaseOrderModalProps> = ({
  isOpen,
  onClose,
  initialSupplierId,
  poToEdit,
}) => {
  const { suppliers, warehouses, products, createPurchaseOrder, updatePurchaseOrder } = useLogistics();

  const [supplierId, setSupplierId] = useState("");
  const [destinationWarehouseId, setDestinationWarehouseId] = useState("");
  const [promisedLeadTimeDays, setPromisedLeadTimeDays] = useState(3);
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState("");
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerm>("NET_30");
  const [paymentStatus, setPaymentStatus] = useState<PurchaseOrder["paymentStatus"]>("UNPAID");
  const [shippingCost, setShippingCost] = useState(0);
  const [taxRatePercent, setTaxRatePercent] = useState(11);
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<PurchaseOrderItem[]>([]);
  const [issuedBy, setIssuedBy] = useState("Ust. Ahmad Fauzan, S.T.");

  // Helper to calculate expected date based on lead time
  const calculateExpectedDate = (leadTime: number) => {
    const d = new Date();
    d.setDate(d.getDate() + leadTime);
    return d.toISOString().split("T")[0];
  };

  useEffect(() => {
    if (poToEdit) {
      setSupplierId(poToEdit.supplierId);
      setDestinationWarehouseId(poToEdit.destinationWarehouseId);
      setPromisedLeadTimeDays(poToEdit.promisedLeadTimeDays);
      setExpectedDeliveryDate(poToEdit.expectedDeliveryDate);
      setPaymentTerms(poToEdit.paymentTerms);
      setPaymentStatus(poToEdit.paymentStatus);
      setShippingCost(poToEdit.shippingCost);
      setTaxRatePercent(poToEdit.taxRatePercent);
      setNotes(poToEdit.notes || "");
      setItems(poToEdit.items);
      setIssuedBy(poToEdit.issuedBy || "Ust. Ahmad Fauzan, S.T.");
    } else {
      const selectedSup = suppliers.find((s) => s.id === (initialSupplierId || suppliers[0]?.id));
      const targetWh = warehouses[0];

      const lead = selectedSup ? selectedSup.averageLeadTimeDays : 3;
      setSupplierId(selectedSup ? selectedSup.id : "");
      setDestinationWarehouseId(targetWh ? targetWh.id : "");
      setPromisedLeadTimeDays(lead);
      setExpectedDeliveryDate(calculateExpectedDate(lead));
      setPaymentTerms(selectedSup ? selectedSup.paymentTerms : "NET_30");
      setPaymentStatus("UNPAID");
      setShippingCost(0);
      setTaxRatePercent(11);
      setNotes("");
      setIssuedBy("Ust. Ahmad Fauzan, S.T.");

      // Initialize with 1 item from supplier's catalog if available
      if (selectedSup && selectedSup.suppliedItems && selectedSup.suppliedItems.length > 0) {
        const firstItem = selectedSup.suppliedItems[0];
        const matchProd = products.find((p) => p.id === firstItem.productId);
        setItems([
          {
            productId: firstItem.productId,
            productName: firstItem.productName,
            sku: firstItem.sku,
            orderQty: firstItem.moq || 20,
            receivedQty: 0,
            unitPrice: firstItem.unitPrice,
            subtotal: (firstItem.moq || 20) * firstItem.unitPrice,
            unit: matchProd?.unit || "Unit",
          },
        ]);
      } else if (products.length > 0) {
        const p = products[0];
        setItems([
          {
            productId: p.id,
            productName: p.name,
            sku: p.sku,
            orderQty: 25,
            receivedQty: 0,
            unitPrice: p.price * 0.85,
            subtotal: 25 * (p.price * 0.85),
            unit: p.unit,
          },
        ]);
      } else {
        setItems([]);
      }
    }
  }, [poToEdit, initialSupplierId, isOpen]);

  // When supplier changes in create mode, auto-fill lead time, terms & catalog
  const handleSupplierChange = (newSupId: string) => {
    setSupplierId(newSupId);
    const sup = suppliers.find((s) => s.id === newSupId);
    if (sup) {
      setPromisedLeadTimeDays(sup.averageLeadTimeDays);
      setExpectedDeliveryDate(calculateExpectedDate(sup.averageLeadTimeDays));
      setPaymentTerms(sup.paymentTerms);

      if (sup.suppliedItems && sup.suppliedItems.length > 0) {
        const firstItem = sup.suppliedItems[0];
        const matchProd = products.find((p) => p.id === firstItem.productId);
        setItems([
          {
            productId: firstItem.productId,
            productName: firstItem.productName,
            sku: firstItem.sku,
            orderQty: firstItem.moq || 20,
            receivedQty: 0,
            unitPrice: firstItem.unitPrice,
            subtotal: (firstItem.moq || 20) * firstItem.unitPrice,
            unit: matchProd?.unit || "Unit",
          },
        ]);
      }
    }
  };

  const handleLeadTimeChange = (days: number) => {
    setPromisedLeadTimeDays(days);
    setExpectedDeliveryDate(calculateExpectedDate(days));
  };

  const handleAddItem = () => {
    if (products.length === 0) return;
    const sup = suppliers.find((s) => s.id === supplierId);
    let defaultProd = products[0];
    let price = defaultProd.price * 0.85;
    let moq = 10;

    if (sup && sup.suppliedItems && sup.suppliedItems.length > 0) {
      const unusedSupItem = sup.suppliedItems.find(
        (si) => !items.some((i) => i.productId === si.productId)
      ) || sup.suppliedItems[0];
      const match = products.find((p) => p.id === unusedSupItem.productId);
      if (match) {
        defaultProd = match;
        price = unusedSupItem.unitPrice;
        moq = unusedSupItem.moq;
      }
    }

    setItems([
      ...items,
      {
        productId: defaultProd.id,
        productName: defaultProd.name,
        sku: defaultProd.sku,
        orderQty: moq,
        receivedQty: 0,
        unitPrice: price,
        subtotal: moq * price,
        unit: defaultProd.unit,
      },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, idx) => idx !== index));
  };

  const handleItemProductSelect = (index: number, prodId: string) => {
    const prod = products.find((p) => p.id === prodId);
    if (!prod) return;

    const sup = suppliers.find((s) => s.id === supplierId);
    const supItem = sup?.suppliedItems?.find((si) => si.productId === prodId);
    const unitPrice = supItem ? supItem.unitPrice : prod.price * 0.85;
    const orderQty = supItem ? supItem.moq : items[index]?.orderQty || 10;

    const updated = [...items];
    updated[index] = {
      ...updated[index],
      productId: prod.id,
      productName: prod.name,
      sku: prod.sku,
      unit: prod.unit,
      unitPrice,
      orderQty,
      subtotal: orderQty * unitPrice,
    };
    setItems(updated);
  };

  const handleItemQtyChange = (index: number, qty: number) => {
    const updated = [...items];
    const safeQty = Math.max(1, qty);
    updated[index] = {
      ...updated[index],
      orderQty: safeQty,
      subtotal: safeQty * updated[index].unitPrice,
    };
    setItems(updated);
  };

  const handleItemPriceChange = (index: number, price: number) => {
    const updated = [...items];
    const safePrice = Math.max(0, price);
    updated[index] = {
      ...updated[index],
      unitPrice: safePrice,
      subtotal: updated[index].orderQty * safePrice,
    };
    setItems(updated);
  };

  // Financial Calculations
  const subtotalAmount = items.reduce((sum, i) => sum + i.subtotal, 0);
  const taxAmount = taxRatePercent > 0 ? (subtotalAmount * taxRatePercent) / 100 : 0;
  const grandTotalAmount = subtotalAmount + taxAmount + Number(shippingCost || 0);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (items.length === 0) {
      alert("Harap masukkan minimal 1 barang pesanan.");
      return;
    }

    const selectedSup = suppliers.find((s) => s.id === supplierId);
    const selectedWh = warehouses.find((w) => w.id === destinationWarehouseId);

    if (!selectedSup || !selectedWh) {
      alert("Harap pilih pemasok dan gudang tujuan yang valid.");
      return;
    }

    const payload = {
      supplierId: selectedSup.id,
      supplierName: selectedSup.name,
      supplierCode: selectedSup.code,
      supplierContact: selectedSup.contactPerson,
      supplierPhone: selectedSup.phone,
      destinationWarehouseId: selectedWh.id,
      destinationWarehouseName: selectedWh.name,
      destinationAddress: selectedWh.location,
      expectedDeliveryDate,
      promisedLeadTimeDays: Number(promisedLeadTimeDays),
      paymentTerms,
      paymentStatus,
      items,
      subtotalAmount,
      shippingCost: Number(shippingCost || 0),
      taxRatePercent: Number(taxRatePercent || 0),
      taxAmount,
      grandTotalAmount,
      notes,
      issuedBy,
    };

    if (poToEdit) {
      updatePurchaseOrder(poToEdit.id, payload);
    } else {
      createPurchaseOrder(payload);
    }

    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-4xl w-full shadow-2xl overflow-hidden my-6 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <FilePlus className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
                {poToEdit ? `Edit Purchase Order (${poToEdit.poNumber})` : "Buat Purchase Order (PO) Baru"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Terbitkan surat pesanan resmi pengadaan barang ke vendor terdaftar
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

        {/* Body Form */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6 text-xs">
          {/* Vendor & Warehouse Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Vendor Selector */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50/50 dark:bg-slate-800/40 space-y-3">
              <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 text-xs uppercase tracking-wider">
                <Building2 className="h-4 w-4 text-emerald-600" />
                <span>Pilih Pemasok / Vendor *</span>
              </div>
              <select
                required
                value={supplierId}
                onChange={(e) => handleSupplierChange(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-emerald-500"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    [{s.code}] {s.name} ({s.isHalalCertified ? "Halal Verified" : "Vendor"})
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-500 block">Termin Pembayaran:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {paymentTerms.replace("_", " ")}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Lead Time Standar:</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {promisedLeadTimeDays} Hari Kerja
                  </span>
                </div>
              </div>
            </div>

            {/* Destination Warehouse */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50/50 dark:bg-slate-800/40 space-y-3">
              <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 text-xs uppercase tracking-wider">
                <Truck className="h-4 w-4 text-emerald-600" />
                <span>Gudang Tujuan Pengiriman *</span>
              </div>
              <select
                required
                value={destinationWarehouseId}
                onChange={(e) => setDestinationWarehouseId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-emerald-500"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.type}) - {w.location}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <label className="text-slate-500 block font-medium">Estimasi Lead Time (Hari):</label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={promisedLeadTimeDays}
                    onChange={(e) => handleLeadTimeChange(parseInt(e.target.value) || 1)}
                    className="w-full mt-1 px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="text-slate-500 block font-medium">Target Tgl Penerimaan:</label>
                  <input
                    type="date"
                    value={expectedDeliveryDate}
                    onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                    className="w-full mt-1 px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Line Items Table */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="font-bold text-slate-800 dark:text-slate-200 text-xs flex items-center gap-1.5 uppercase tracking-wider">
                <Boxes className="h-4 w-4 text-emerald-600" />
                <span>Rincian Barang Pesanan ({items.length} Item)</span>
              </label>
              <button
                type="button"
                onClick={handleAddItem}
                className="flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>+ Tambah Baris Barang</span>
              </button>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2.5 px-3">Produk / Barang</th>
                    <th className="py-2.5 px-3 text-center w-24">Satuan</th>
                    <th className="py-2.5 px-3 w-28 text-center">Jumlah Order *</th>
                    <th className="py-2.5 px-3 w-36 text-right">Harga Beli Satuan (Rp) *</th>
                    <th className="py-2.5 px-3 w-36 text-right">Subtotal (Rp)</th>
                    <th className="py-2.5 px-3 w-10 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3">
                        <select
                          value={item.productId}
                          onChange={(e) => handleItemProductSelect(idx, e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-medium"
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              [{p.sku}] {p.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-3 text-center text-slate-600 dark:text-slate-400 font-semibold">
                        {item.unit}
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min="1"
                          required
                          value={item.orderQty}
                          onChange={(e) => handleItemQtyChange(idx, parseInt(e.target.value) || 1)}
                          className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg text-center font-bold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min="0"
                          required
                          value={item.unitPrice}
                          onChange={(e) => handleItemPriceChange(idx, parseFloat(e.target.value) || 0)}
                          className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg text-right font-mono text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                        {formatCurrency(item.subtotal)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          disabled={items.length <= 1}
                          onClick={() => handleRemoveItem(idx)}
                          className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded disabled:opacity-30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Financial Calculation & Additional Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Notes & Issuer */}
            <div className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Petugas Penerbit PO
                </label>
                <input
                  type="text"
                  value={issuedBy}
                  onChange={(e) => setIssuedBy(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Catatan Pemesanan / Instruksi Khusus Vendor
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Lampirkan sertifikat uji lab Halal, pengiriman sebelum jam 14.00 WIB"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {/* Financial Summary */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50/50 dark:bg-slate-800/40 space-y-2">
              <div className="flex justify-between items-center py-1">
                <span className="text-slate-600 dark:text-slate-400">Subtotal Barang:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                  {formatCurrency(subtotalAmount)}
                </span>
              </div>

              <div className="flex justify-between items-center py-1">
                <span className="text-slate-600 dark:text-slate-400">Ongkos Kirim Logistik:</span>
                <div className="w-36">
                  <input
                    type="number"
                    min="0"
                    value={shippingCost}
                    onChange={(e) => setShippingCost(parseFloat(e.target.value) || 0)}
                    className="w-full px-2 py-1 text-right border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="flex justify-between items-center py-1">
                <div className="flex items-center gap-2">
                  <span className="text-slate-600 dark:text-slate-400">PPN Pajak (%):</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={taxRatePercent}
                    onChange={(e) => setTaxRatePercent(parseFloat(e.target.value) || 0)}
                    className="w-16 px-1.5 py-0.5 text-center border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 font-mono text-slate-900 dark:text-slate-100 text-[11px]"
                  />
                </div>
                <span className="font-mono text-slate-700 dark:text-slate-300">
                  {formatCurrency(taxAmount)}
                </span>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center bg-emerald-50 dark:bg-emerald-950/40 p-2.5 rounded-lg border border-emerald-200 dark:border-emerald-800">
                <span className="font-bold text-emerald-900 dark:text-emerald-200 text-sm">
                  TOTAL ESTIMASI PO:
                </span>
                <span className="font-mono font-black text-emerald-900 dark:text-emerald-200 text-base">
                  {formatCurrency(grandTotalAmount)}
                </span>
              </div>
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
              className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition-all shadow-md hover:shadow-lg"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{poToEdit ? "Simpan Perubahan PO" : "Terbitkan Purchase Order"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
