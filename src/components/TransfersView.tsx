import React, { useState } from "react";
import { useLogistics } from "../context/LogisticsContext";
import { StockTransfer, TransferItem } from "../types";
import { getTransferStatusBadge, formatNumber } from "../utils/formatters";
import {
  exportTransfersToCSV,
  generateTransfersReportHTML,
  generateSuratJalanHTML,
  printOrSavePDF,
} from "../utils/exportUtils";
import {
  ArrowLeftRight,
  Plus,
  Truck,
  Printer,
  FileText,
  CheckCircle2,
  XCircle,
  Sparkles,
  ArrowRight,
  Search,
  Building2,
  Calendar,
  User,
  Phone,
  QrCode,
  ShieldCheck,
  AlertCircle,
  Download,
  Share2,
  Send,
  MessageSquare,
  Mail,
  Camera,
} from "lucide-react";
import { NotificationCenterModal } from "./NotificationCenterModal";
import { TransferCameraScannerModal } from "./TransferCameraScannerModal";

interface TransfersViewProps {
  initialCreateOpen?: boolean;
  onCloseCreateModal?: () => void;
}

export const TransfersView: React.FC<TransfersViewProps> = ({
  initialCreateOpen = false,
  onCloseCreateModal,
}) => {
  const {
    transfers,
    warehouses,
    products,
    createTransfer,
    dispatchTransfer,
    receiveTransfer,
    cancelTransfer,
  } = useLogistics();

  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(initialCreateOpen);
  const [selectedTransfer, setSelectedTransfer] = useState<StockTransfer | null>(null);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showReceiveModal, setShowReceiveModal] = useState(false);
  const [showTransferScanner, setShowTransferScanner] = useState(false);
  const [showReceiveScanner, setShowReceiveScanner] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [notificationTargetTransfer, setNotificationTargetTransfer] = useState<StockTransfer | null>(null);
  const [receivingItems, setReceivingItems] = useState<TransferItem[]>([]);
  const [receiverName, setReceiverName] = useState("");

  // AI Route & Dispatch Optimization Loading State
  const [isOptimizingAI, setIsOptimizingAI] = useState(false);
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);

  // New Transfer Form State
  const [sourceWhId, setSourceWhId] = useState(warehouses[0]?.id || "");
  const [targetWhId, setTargetWhId] = useState(warehouses[1]?.id || "");
  const [driverName, setDriverName] = useState("Bang Ahmad");
  const [driverPhone, setDriverPhone] = useState("0812-3344-5566");
  const [vehiclePlate, setVehiclePlate] = useState("B 9210 KZA");
  const [vehicleType, setVehicleType] = useState("Truk Box Sedang (Kapasitas 3 Ton)");
  const [notes, setNotes] = useState("Pengiriman reguler antar-gudang logistik amanah.");
  const [createdBy, setCreatedBy] = useState("Admin Logistik In-House");

  // Selected Transfer Items for creation
  const [itemsToTransfer, setItemsToTransfer] = useState<
    { productId: string; qty: number; notes?: string }[]
  >([{ productId: products[0]?.id || "", qty: 10, notes: "" }]);

  // Filter transfers
  const filteredTransfers = transfers.filter((t) => {
    const matchStatus = filterStatus === "ALL" || t.status === filterStatus;
    const matchSearch =
      t.transferNumber.toLowerCase().includes(search.toLowerCase()) ||
      t.suratJalanNumber.toLowerCase().includes(search.toLowerCase()) ||
      t.driverName.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  const handleAddItemRow = () => {
    const available = products.find((p) => !itemsToTransfer.some((it) => it.productId === p.id));
    if (available) {
      setItemsToTransfer([...itemsToTransfer, { productId: available.id, qty: 5, notes: "" }]);
    }
  };

  const handleRemoveItemRow = (index: number) => {
    setItemsToTransfer(itemsToTransfer.filter((_, i) => i !== index));
  };

  const handleUpdateItemRow = (index: number, field: "productId" | "qty" | "notes", value: any) => {
    const updated = [...itemsToTransfer];
    updated[index] = { ...updated[index], [field]: value };
    setItemsToTransfer(updated);
  };

  const handleAddOrUpdateItemFromScanner = (productId: string, quantityToAdd: number, itemNotes = "") => {
    setItemsToTransfer((prev) => {
      const existingIndex = prev.findIndex((it) => it.productId === productId);
      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          qty: updated[existingIndex].qty + quantityToAdd,
          notes: itemNotes || updated[existingIndex].notes,
        };
        return updated;
      } else {
        // If the only item in transfer is untouched placeholder, replace it
        if (prev.length === 1 && prev[0].qty === 10 && !prev[0].notes) {
          return [{ productId, qty: quantityToAdd, notes: itemNotes }];
        }
        return [...prev, { productId, qty: quantityToAdd, notes: itemNotes }];
      }
    });
  };

  const handleReceiveItemScanned = (productId: string, qtyToAdd: number) => {
    setReceivingItems((prev) =>
      prev.map((it) => {
        if (it.productId === productId) {
          const maxDispatched = it.qtyDispatched || it.qtyRequested;
          const nextQty = Math.min(it.qtyReceived + qtyToAdd, maxDispatched);
          return { ...it, qtyReceived: nextQty };
        }
        return it;
      })
    );
  };

  // Call Gemini AI Optimization for Transfer Route & Packaging
  const handleAIOptimize = async () => {
    const sourceWh = warehouses.find((w) => w.id === sourceWhId);
    const targetWh = warehouses.find((w) => w.id === targetWhId);
    const itemsDetail = itemsToTransfer.map((it) => {
      const p = products.find((prod) => prod.id === it.productId);
      return {
        productName: p?.name,
        sku: p?.sku,
        qty: it.qty,
        unit: p?.unit,
      };
    });

    setIsOptimizingAI(true);
    setAiAdvice(null);

    try {
      const response = await fetch("/api/ai/optimize-transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceWarehouse: sourceWh,
          targetWarehouse: targetWh,
          items: itemsDetail,
          reason: notes,
        }),
      });
      const data = await response.json();
      if (data.success) {
        setAiAdvice(data.recommendation);
      }
    } catch (err) {
      setAiAdvice(
        "Rekomendasi Cerdas: Pastikan barang tersusun rapat dengan pallet wrap, periksa Surat Jalan fisik, dan perhatikan batas tonase truk."
      );
    } finally {
      setIsOptimizingAI(false);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sourceWhId === targetWhId) {
      alert("Gudang asal dan tujuan tidak boleh sama!");
      return;
    }
    if (itemsToTransfer.length === 0) {
      alert("Pilih minimal 1 barang untuk ditransfer!");
      return;
    }

    // Validate stocks at source warehouse
    for (const item of itemsToTransfer) {
      const p = products.find((prod) => prod.id === item.productId);
      const availableStock = p?.stocks[sourceWhId] || 0;
      if (item.qty > availableStock) {
        alert(
          `Stok tidak mencukupi untuk '${p?.name}' di gudang asal! (Tersedia: ${availableStock}, Diminta: ${item.qty})`
        );
        return;
      }
    }

    const formattedItems: TransferItem[] = itemsToTransfer.map((it) => {
      const p = products.find((prod) => prod.id === it.productId)!;
      return {
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        unit: p.unit,
        qtyRequested: Number(it.qty),
        qtyDispatched: 0,
        qtyReceived: 0,
        notes: it.notes || "",
      };
    });

    const newTransfer = createTransfer({
      sourceWarehouseId: sourceWhId,
      targetWarehouseId: targetWhId,
      driverName,
      driverPhone,
      vehiclePlate,
      vehicleType,
      items: formattedItems,
      notes,
      createdBy,
      aiOptimizationTips: aiAdvice || undefined,
    });

    setShowCreateModal(false);
    setSelectedTransfer(newTransfer);
    if (onCloseCreateModal) onCloseCreateModal();
  };

  const handleOpenReceive = (transfer: StockTransfer) => {
    setSelectedTransfer(transfer);
    // Initialize received qty equal to dispatched qty by default
    setReceivingItems(
      transfer.items.map((it) => ({
        ...it,
        qtyReceived: it.qtyDispatched || it.qtyRequested,
      }))
    );
    const targetWh = warehouses.find((w) => w.id === transfer.targetWarehouseId);
    setReceiverName(targetWh?.managerName || "Staf Penerima Gudang");
    setShowReceiveModal(true);
  };

  const handleConfirmReceive = () => {
    if (!selectedTransfer) return;
    receiveTransfer(selectedTransfer.id, receivingItems, receiverName);
    setShowReceiveModal(false);
    setSelectedTransfer(null);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ArrowLeftRight className="h-6 w-6 text-amber-500" />
            Transfer Antar-Gudang & Surat Jalan (DO)
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Pengiriman antar fasilitas fisik, pemotongan stok otomatis saat berangkat, dan verifikasi barang masuk di gudang tujuan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari No. Surat Jalan / Sopir..."
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 w-44 sm:w-56"
            />
          </div>

          {/* Export Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowExportMenu(!showExportMenu)}
              className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors shadow-sm"
              title="Ekspor Data Rekap Transfer"
            >
              <Download className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <span>Ekspor Rekap</span>
            </button>

            {showExportMenu && (
              <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-2 z-50 text-xs space-y-1 animate-fade-in">
                <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 dark:border-slate-700/60 mb-1">
                  Format Laporan Transfer
                </div>

                <button
                  onClick={() => {
                    exportTransfersToCSV(transfers, warehouses);
                    setShowExportMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-amber-50 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 hover:text-amber-700 dark:hover:text-amber-300 text-left transition-colors font-medium"
                >
                  <Download className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <div>
                    <div className="font-bold">Unduh Excel / CSV</div>
                    <div className="text-[10px] text-slate-400">Rekap riwayat & rincian surat jalan</div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    const html = generateTransfersReportHTML(transfers, warehouses);
                    printOrSavePDF(html);
                    setShowExportMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-sky-50 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 hover:text-sky-700 dark:hover:text-sky-300 text-left transition-colors font-medium"
                >
                  <FileText className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  <div>
                    <div className="font-bold">Cetak / Simpan PDF</div>
                    <div className="text-[10px] text-slate-400">Laporan rekapitulasi mutasi logistik</div>
                  </div>
                </button>
              </div>
            )}
          </div>

          <button
            onClick={() => {
              setNotificationTargetTransfer(null);
              setShowNotificationModal(true);
            }}
            className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-sm transition-all"
            title="Pusat Notifikasi & Integrasi Alert Eksternal"
          >
            <Share2 className="h-4 w-4" />
            <span>Kirim Alert (WA/Email)</span>
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-3.5 py-2 rounded-xl shadow-sm transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>Buat Transfer Baru</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        {[
          { id: "ALL", label: `Semua Status (${transfers.length})` },
          { id: "DRAFT", label: `Draft (${transfers.filter((t) => t.status === "DRAFT").length})` },
          {
            id: "IN_TRANSIT",
            label: `Dalam Perjalanan (${transfers.filter((t) => t.status === "IN_TRANSIT").length})`,
          },
          {
            id: "DELIVERED_COMPLETED",
            label: `Selesai (${transfers.filter((t) => t.status === "DELIVERED_COMPLETED").length})`,
          },
          {
            id: "CANCELLED",
            label: `Dibatalkan (${transfers.filter((t) => t.status === "CANCELLED").length})`,
          },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilterStatus(tab.id)}
            className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-all ${
              filterStatus === tab.id
                ? "bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 font-bold"
                : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Transfers List */}
      <div className="grid grid-cols-1 gap-4">
        {filteredTransfers.map((trf) => {
          const sourceWh = warehouses.find((w) => w.id === trf.sourceWarehouseId);
          const targetWh = warehouses.find((w) => w.id === trf.targetWarehouseId);
          const statusBadge = getTransferStatusBadge(trf.status);
          const totalUnits = trf.items.reduce((a, b) => a + b.qtyRequested, 0);

          return (
            <div
              key={trf.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition-all space-y-4"
            >
              {/* Card Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
                    <Truck className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                        {trf.suratJalanNumber}
                      </span>
                      <span className="text-xs text-slate-400">({trf.transferNumber})</span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                      <span>Dibuat: {trf.requestDate}</span>
                      <span>•</span>
                      <span>Oleh: {trf.createdBy}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`text-xs font-bold px-3 py-1 rounded-full border ${statusBadge.color}`}>
                    {statusBadge.label}
                  </span>

                  <button
                    onClick={() => {
                      setNotificationTargetTransfer(trf);
                      setShowNotificationModal(true);
                    }}
                    className="flex items-center gap-1 text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800"
                    title="Kirim Pesan Surat Jalan via WhatsApp, Email, atau Telegram"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>Kirim Alert</span>
                  </button>

                  <button
                    onClick={() => {
                      setSelectedTransfer(trf);
                      setShowPrintModal(true);
                    }}
                    className="flex items-center gap-1 text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700"
                    title="Cetak Surat Jalan Resmi"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Cetak Surat Jalan</span>
                  </button>
                </div>
              </div>

              {/* Transfer Route & Vehicle Info */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs bg-slate-50/70 dark:bg-slate-800/30 p-3.5 rounded-xl">
                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block mb-1">
                    Gudang Pengirim (Asal)
                  </span>
                  <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-slate-400" />
                    <span>{sourceWh?.name}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {sourceWh?.city} • PIC: {sourceWh?.managerName}
                  </div>
                </div>

                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block mb-1">
                    Gudang Penerima (Tujuan)
                  </span>
                  <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-emerald-500" />
                    <span>{targetWh?.name}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {targetWh?.city} • PIC: {targetWh?.managerName}
                  </div>
                </div>

                <div>
                  <span className="text-slate-400 uppercase text-[10px] font-bold block mb-1">
                    Armada & Pengemudi
                  </span>
                  <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-amber-500" />
                    <span>
                      {trf.driverName} ({trf.vehiclePlate})
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {trf.vehicleType} • Telp: {trf.driverPhone}
                  </div>
                </div>
              </div>

              {/* Items List Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100/80 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                      <th className="py-2 px-3">Barang & SKU</th>
                      <th className="py-2 px-3 text-right">Qty Diminta</th>
                      <th className="py-2 px-3 text-right">Qty Dikirim</th>
                      <th className="py-2 px-3 text-right">Qty Diterima</th>
                      <th className="py-2 px-3">Satuan</th>
                      <th className="py-2 px-3">Catatan Khusus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {trf.items.map((it, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-800 dark:text-slate-200">{it.productName}</div>
                          <div className="font-mono text-[10px] text-slate-400">{it.sku}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {formatNumber(it.qtyRequested)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                          {trf.status === "DRAFT" ? "-" : formatNumber(it.qtyDispatched)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {trf.status === "DELIVERED_COMPLETED" ? formatNumber(it.qtyReceived) : "-"}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{it.unit}</td>
                        <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 italic">
                          {it.notes || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* AI Advice Pill if available */}
              {trf.aiOptimizationTips && (
                <div className="bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/60 rounded-xl p-3 text-xs text-teal-900 dark:text-teal-200 flex items-start gap-2">
                  <Sparkles className="h-4 w-4 text-teal-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Tips Logistik Cerdas AI:</span> {trf.aiOptimizationTips}
                  </div>
                </div>
              )}

              {/* Action Buttons for Workflow */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Total Muatan: <strong className="text-slate-900 dark:text-white font-mono">{formatNumber(totalUnits)} unit</strong>
                  {trf.dispatchDate && ` • Diberangkatkan: ${trf.dispatchDate}`}
                  {trf.receivedDate && ` • Diterima: ${trf.receivedDate} (${trf.receivedBy || "PIC"})`}
                </div>

                <div className="flex items-center gap-2">
                  {trf.status === "DRAFT" && (
                    <>
                      <button
                        onClick={() => cancelTransfer(trf.id)}
                        className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 text-xs font-semibold"
                      >
                        Batalkan Transfer
                      </button>
                      <button
                        onClick={() => {
                          if (
                            confirm(
                              `Berangkatkan transfer ${trf.suratJalanNumber}? Stok di '${sourceWh?.name}' akan otomatis dipotong.`
                            )
                          ) {
                            dispatchTransfer(trf.id);
                          }
                        }}
                        className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-sm"
                      >
                        <Truck className="h-3.5 w-3.5" />
                        <span>Kirim & Potong Stok Asal</span>
                      </button>
                    </>
                  )}

                  {trf.status === "IN_TRANSIT" && (
                    <button
                      onClick={() => handleOpenReceive(trf)}
                      className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Verifikasi & Terima di Gudang Tujuan</span>
                    </button>
                  )}

                  {trf.status === "DELIVERED_COMPLETED" && (
                    <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="h-4 w-4" />
                      Stok berhasil ditambahkan ke {targetWh?.name}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal: Create Transfer */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-3xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <ArrowLeftRight className="h-5 w-5 text-amber-500" />
                  Buat Pengiriman Transfer Antar-Gudang
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Surat Jalan & Delivery Order resmi Islamicity Logistics Hub
                </p>
              </div>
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

            <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
              {/* Route Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Gudang Asal (Pengirim) *
                  </label>
                  <select
                    value={sourceWhId}
                    onChange={(e) => setSourceWhId(e.target.value)}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-medium"
                  >
                    {warehouses.map((wh) => (
                      <option key={wh.id} value={wh.id}>
                        📍 {wh.name} ({wh.city})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Gudang Tujuan (Penerima) *
                  </label>
                  <select
                    value={targetWhId}
                    onChange={(e) => setTargetWhId(e.target.value)}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-medium"
                  >
                    {warehouses.map((wh) => (
                      <option key={wh.id} value={wh.id} disabled={wh.id === sourceWhId}>
                        📍 {wh.name} ({wh.city}) {wh.id === sourceWhId ? "(Asal)" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Driver & Vehicle */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nama Sopir / Kurir
                  </label>
                  <input
                    type="text"
                    required
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    No. Plat Kendaraan
                  </label>
                  <input
                    type="text"
                    required
                    value={vehiclePlate}
                    onChange={(e) => setVehiclePlate(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    No. Handphone Driver
                  </label>
                  <input
                    type="text"
                    value={driverPhone}
                    onChange={(e) => setDriverPhone(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Items Picker */}
              <div className="space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>Daftar Barang yang Ditransfer</span>
                    <span className="text-xs font-normal text-slate-400">({itemsToTransfer.length} item)</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      id="btn-scan-transfer-camera"
                      onClick={() => setShowTransferScanner(true)}
                      className="flex items-center gap-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs px-3 py-1.5 rounded-xl shadow-xs transition-all active:scale-95"
                      title="Pindai barcode atau QR code fisik barang menggunakan kamera"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>📷 Pindai Kamera Barcode/QR</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAddItemRow}
                      className="text-emerald-600 dark:text-emerald-400 font-semibold text-xs flex items-center gap-1 hover:underline px-2 py-1"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Tambah Baris</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {itemsToTransfer.map((row, idx) => {
                    const selectedProd = products.find((p) => p.id === row.productId);
                    const availableInSource = selectedProd?.stocks[sourceWhId] || 0;

                    return (
                      <div
                        key={idx}
                        className="flex flex-col sm:flex-row items-start sm:items-center gap-2 p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700"
                      >
                        <div className="flex-1 w-full sm:w-auto flex items-center gap-1.5">
                          <select
                            value={row.productId}
                            onChange={(e) => handleUpdateItemRow(idx, "productId", e.target.value)}
                            className="flex-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                          >
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} (Tersedia: {p.stocks[sourceWhId] || 0} {p.unit} • SKU: {p.sku})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => setShowTransferScanner(true)}
                            title="Pindai barcode item untuk memilih"
                            className="p-1.5 text-slate-400 hover:text-amber-500 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors shrink-0"
                          >
                            <Camera className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-2 w-full sm:w-auto">
                          <div className="w-24">
                            <input
                              type="number"
                              min="1"
                              max={availableInSource}
                              value={row.qty}
                              onChange={(e) => handleUpdateItemRow(idx, "qty", Number(e.target.value))}
                              className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 dark:text-white font-mono font-bold"
                            />
                          </div>
                          <span className="text-slate-500 dark:text-slate-400 shrink-0 w-12">
                            {selectedProd?.unit}
                          </span>

                          <input
                            type="text"
                            placeholder="Catatan item..."
                            value={row.notes}
                            onChange={(e) => handleUpdateItemRow(idx, "notes", e.target.value)}
                            className="flex-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs text-slate-900 dark:text-white"
                          />

                          {itemsToTransfer.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveItemRow(idx)}
                              className="p-1 text-slate-400 hover:text-red-500"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* AI Optimizer trigger button */}
              <div className="p-3 bg-gradient-to-r from-teal-900/20 to-emerald-900/20 rounded-xl border border-teal-700/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-teal-800 dark:text-teal-200">
                  <Sparkles className="h-4 w-4 text-teal-400" />
                  <span>Dapatkan analisis muatan & panduan SOP rute dari Gemini AI</span>
                </div>
                <button
                  type="button"
                  onClick={handleAIOptimize}
                  disabled={isOptimizingAI}
                  className="bg-teal-600 hover:bg-teal-500 text-white px-3 py-1.5 rounded-lg font-semibold text-xs transition-all disabled:opacity-50"
                >
                  {isOptimizingAI ? "Menganalisis Rute..." : "✨ Optimasi Rute AI"}
                </button>
              </div>

              {aiAdvice && (
                <div className="p-3 bg-slate-800 text-teal-200 rounded-xl text-xs whitespace-pre-line border border-teal-700/50">
                  <div className="font-bold text-teal-300 mb-1 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" /> Rekomendasi Gemini AI untuk Transfer Ini:
                  </div>
                  {aiAdvice}
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Catatan Pengiriman / Keperluan Penyaluran
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                />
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
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold shadow-md"
                >
                  Buat Surat Jalan Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Receive Transfer Goods at Target Warehouse */}
      {showReceiveModal && selectedTransfer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                  Penerimaan & Verifikasi Barang Masuk (Gudang Tujuan)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Surat Jalan: {selectedTransfer.suratJalanNumber}
                </p>
              </div>
              <button
                onClick={() => setShowReceiveModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="bg-emerald-50 dark:bg-emerald-950/40 p-3 rounded-xl border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200">
                Pastikan kuantitas fisik yang diturunkan dari truk sesuai dengan data pengiriman. Kuantitas ini akan otomatis menambah stok di gudang tujuan.
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Petugas Penerima di Gudang Tujuan
                </label>
                <input
                  type="text"
                  required
                  value={receiverName}
                  onChange={(e) => setReceiverName(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Daftar Barang Surat Jalan ({receivingItems.length} SKU)
                </span>
                <button
                  type="button"
                  id="btn-scan-receive-camera"
                  onClick={() => setShowReceiveScanner(true)}
                  className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-3 py-1.5 rounded-xl shadow-xs transition-all active:scale-95"
                  title="Pindai barcode barang yang diterima dari armada"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>📷 Scan Barcode Penerimaan (Kamera)</span>
                </button>
              </div>

              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                      <th className="py-2.5 px-3">Nama Barang</th>
                      <th className="py-2.5 px-3 text-right">Qty Dikirim</th>
                      <th className="py-2.5 px-3 text-right w-32">Qty Diterima Fisik</th>
                      <th className="py-2.5 px-3">Satuan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {receivingItems.map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                          {item.productName}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                          {item.qtyDispatched}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            min="0"
                            value={item.qtyReceived}
                            onChange={(e) => {
                              const updated = [...receivingItems];
                              updated[idx].qtyReceived = Number(e.target.value);
                              setReceivingItems(updated);
                            }}
                            className="w-24 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-right font-mono font-bold text-slate-900 dark:text-white"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">{item.unit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowReceiveModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReceive}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-md"
                >
                  Konfirmasi Penerimaan & Update Stok
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Printable Surat Jalan / Delivery Order (DO) */}
      {showPrintModal && selectedTransfer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-white text-slate-900 rounded-2xl max-w-3xl w-full p-8 shadow-2xl space-y-6 max-h-[92vh] overflow-y-auto">
            {/* Header Controls (Non-printed in printer) */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 print:hidden">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-emerald-600" />
                <span className="font-bold text-sm text-slate-800">
                  Pratinjau Surat Jalan Pengiriman Resmi
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const html = generateSuratJalanHTML(selectedTransfer, warehouses);
                    printOrSavePDF(html);
                  }}
                  className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-3.5 py-2 rounded-xl border border-slate-300 shadow-sm"
                  title="Buka / Simpan Format PDF"
                >
                  <FileText className="h-4 w-4 text-emerald-600" />
                  <span>Buka PDF</span>
                </button>
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-md"
                >
                  <Printer className="h-4 w-4" />
                  <span>Cetak Dokumen (Print)</span>
                </button>
                <button
                  onClick={() => setShowPrintModal(false)}
                  className="p-2 text-slate-400 hover:text-slate-600 rounded-lg"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Printable Document Body */}
            <div className="border border-slate-300 p-6 rounded-xl space-y-6 bg-white">
              {/* Document Letterhead */}
              <div className="flex items-start justify-between border-b-2 border-slate-800 pb-4">
                <div>
                  <h2 className="text-xl font-black tracking-tight text-slate-900 uppercase">
                    ISLAMICITY LOGISTICS HUB
                  </h2>
                  <p className="text-xs text-slate-600 font-medium">
                    Sistem ERP & WMS Terpadu • Divisi Logistik & Supply Chain Halal
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Kantor Operasional: Jl. TB Simatupang No. 45, Jakarta Selatan | Telp: (021) 7889-1000
                  </p>
                </div>
                <div className="text-right">
                  <span className="inline-block bg-slate-900 text-white font-bold text-xs uppercase px-3 py-1 rounded">
                    SURAT JALAN (DO)
                  </span>
                  <div className="font-mono text-sm font-bold text-slate-900 mt-1">
                    {selectedTransfer.suratJalanNumber}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    Ref: {selectedTransfer.transferNumber}
                  </div>
                </div>
              </div>

              {/* Details Meta Grid */}
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="space-y-1 bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <div className="text-[10px] uppercase font-bold text-slate-400">Pengirim (Gudang Asal)</div>
                  <div className="font-bold text-slate-900">
                    {warehouses.find((w) => w.id === selectedTransfer.sourceWarehouseId)?.name}
                  </div>
                  <div className="text-slate-600">
                    {warehouses.find((w) => w.id === selectedTransfer.sourceWarehouseId)?.address}
                  </div>
                  <div className="text-slate-500">
                    PIC: {warehouses.find((w) => w.id === selectedTransfer.sourceWarehouseId)?.managerName} (
                    {warehouses.find((w) => w.id === selectedTransfer.sourceWarehouseId)?.managerPhone})
                  </div>
                </div>

                <div className="space-y-1 bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <div className="text-[10px] uppercase font-bold text-slate-400">Penerima (Gudang Tujuan)</div>
                  <div className="font-bold text-slate-900">
                    {warehouses.find((w) => w.id === selectedTransfer.targetWarehouseId)?.name}
                  </div>
                  <div className="text-slate-600">
                    {warehouses.find((w) => w.id === selectedTransfer.targetWarehouseId)?.address}
                  </div>
                  <div className="text-slate-500">
                    PIC: {warehouses.find((w) => w.id === selectedTransfer.targetWarehouseId)?.managerName} (
                    {warehouses.find((w) => w.id === selectedTransfer.targetWarehouseId)?.managerPhone})
                  </div>
                </div>
              </div>

              {/* Vehicle & Courier */}
              <div className="grid grid-cols-3 gap-2 text-xs border-y border-slate-200 py-2">
                <div>
                  <span className="text-slate-500">Tanggal Pengiriman:</span>{" "}
                  <strong>{selectedTransfer.requestDate}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Nama Pengemudi:</span>{" "}
                  <strong>{selectedTransfer.driverName}</strong>
                </div>
                <div>
                  <span className="text-slate-500">No. Kendaraan:</span>{" "}
                  <strong className="font-mono">{selectedTransfer.vehiclePlate}</strong>
                </div>
              </div>

              {/* Items Table */}
              <table className="w-full text-left text-xs border border-slate-300 border-collapse">
                <thead>
                  <tr className="bg-slate-100 font-bold text-slate-800 border-b border-slate-300">
                    <th className="py-2 px-3 border-r border-slate-300 w-10 text-center">No</th>
                    <th className="py-2 px-3 border-r border-slate-300">Kode SKU</th>
                    <th className="py-2 px-3 border-r border-slate-300">Nama Barang / Deskripsi</th>
                    <th className="py-2 px-3 border-r border-slate-300 text-center">Satuan</th>
                    <th className="py-2 px-3 text-right">Kuantitas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {selectedTransfer.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-3 text-center font-mono border-r border-slate-200">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3 font-mono font-semibold border-r border-slate-200">
                        {it.sku}
                      </td>
                      <td className="py-2 px-3 font-semibold text-slate-900 border-r border-slate-200">
                        {it.productName}
                      </td>
                      <td className="py-2 px-3 text-center border-r border-slate-200 text-slate-600">
                        {it.unit}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                        {formatNumber(it.qtyRequested)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Notes */}
              <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <strong>Catatan Khusus:</strong> {selectedTransfer.notes || "Barang wajib dicek saat penerimaan."}
              </div>

              {/* Signatures 3 Columns (Standard Indonesian Surat Jalan) */}
              <div className="grid grid-cols-3 gap-4 pt-6 text-center text-xs">
                <div className="space-y-12">
                  <div className="text-slate-500 font-medium">Pengirim (Gudang Asal)</div>
                  <div>
                    <div className="border-b border-slate-400 w-36 mx-auto"></div>
                    <div className="font-bold text-slate-800 mt-1">
                      {selectedTransfer.createdBy || "Petugas Dispatch"}
                    </div>
                  </div>
                </div>

                <div className="space-y-12">
                  <div className="text-slate-500 font-medium">Pengemudi / Kurir</div>
                  <div>
                    <div className="border-b border-slate-400 w-36 mx-auto"></div>
                    <div className="font-bold text-slate-800 mt-1">{selectedTransfer.driverName}</div>
                  </div>
                </div>

                <div className="space-y-12">
                  <div className="text-slate-500 font-medium">Penerima (Gudang Tujuan)</div>
                  <div>
                    <div className="border-b border-slate-400 w-36 mx-auto"></div>
                    <div className="font-bold text-slate-800 mt-1">
                      {selectedTransfer.receivedBy || "( ......................... )"}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Notification Center Modal */}
      <NotificationCenterModal
        isOpen={showNotificationModal}
        onClose={() => {
          setShowNotificationModal(false);
          setNotificationTargetTransfer(null);
        }}
        initialEventType="TRANSFER"
        initialTransfer={notificationTargetTransfer}
      />

      {/* Camera Barcode / QR Scanner for Create Transfer */}
      <TransferCameraScannerModal
        isOpen={showTransferScanner}
        onClose={() => setShowTransferScanner(false)}
        products={products}
        sourceWarehouseId={sourceWhId}
        sourceWarehouseName={warehouses.find((w) => w.id === sourceWhId)?.name}
        targetWarehouseName={warehouses.find((w) => w.id === targetWhId)?.name}
        mode="CREATE_TRANSFER"
        currentItems={itemsToTransfer.map((it) => ({
          productId: it.productId,
          qty: it.qty,
          notes: it.notes || "",
        }))}
        onAddOrUpdateItem={handleAddOrUpdateItemFromScanner}
      />

      {/* Camera Barcode / QR Scanner for Receive Transfer */}
      {selectedTransfer && (
        <TransferCameraScannerModal
          isOpen={showReceiveScanner}
          onClose={() => setShowReceiveScanner(false)}
          products={products}
          sourceWarehouseId={selectedTransfer.sourceWarehouseId}
          sourceWarehouseName={warehouses.find((w) => w.id === selectedTransfer.sourceWarehouseId)?.name}
          targetWarehouseName={warehouses.find((w) => w.id === selectedTransfer.targetWarehouseId)?.name}
          mode="RECEIVE_TRANSFER"
          receivingItems={receivingItems}
          onReceiveItemScanned={handleReceiveItemScanned}
        />
      )}
    </div>
  );
};
