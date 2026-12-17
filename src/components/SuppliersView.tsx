import React, { useState, useMemo } from "react";
import { useLogistics } from "../context/LogisticsContext";
import {
  Supplier,
  PurchaseOrder,
  PurchaseOrderStatus,
  SupplierCategory,
  PaymentTerm,
} from "../types";
import {
  Building2,
  Truck,
  FilePlus,
  Search,
  Filter,
  Plus,
  Printer,
  PackageCheck,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Star,
  ShieldCheck,
  Phone,
  Mail,
  MapPin,
  CreditCard,
  Eye,
  Edit2,
  Trash2,
  ArrowUpRight,
  ExternalLink,
  DollarSign,
  Boxes,
  RotateCcw,
  Sparkles,
  ChevronRight,
  BarChart3,
  Calendar,
  Layers,
} from "lucide-react";
import { SupplierModal } from "./SupplierModal";
import { PurchaseOrderModal } from "./PurchaseOrderModal";
import { ReceivePurchaseOrderModal } from "./ReceivePurchaseOrderModal";
import { PurchaseOrderPrintModal } from "./PurchaseOrderPrintModal";

export const SuppliersView: React.FC = () => {
  const {
    suppliers,
    purchaseOrders,
    products,
    warehouses,
    deleteSupplier,
    deletePurchaseOrder,
    cancelPurchaseOrder,
    updatePurchaseOrderStatus,
  } = useLogistics();

  // Sub-tab Navigation
  const [activeSubTab, setActiveSubTab] = useState<"DIRECTORI" | "PURCHASE_ORDERS" | "ANALYTICS_RESTOCK">(
    "DIRECTORI"
  );

  // Filters & Search
  const [searchKeyword, setSearchKeyword] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedPoStatus, setSelectedPoStatus] = useState<string>("ALL");
  const [halalFilterOnly, setHalalFilterOnly] = useState(false);

  // Modal States
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [supplierToEdit, setSupplierToEdit] = useState<Supplier | null>(null);

  const [isPoModalOpen, setIsPoModalOpen] = useState(false);
  const [initialSupplierIdForPo, setInitialSupplierIdForPo] = useState<string | undefined>(undefined);
  const [poToEdit, setPoToEdit] = useState<PurchaseOrder | null>(null);

  const [isReceiveModalOpen, setIsReceiveModalOpen] = useState(false);
  const [selectedPoForReceive, setSelectedPoForReceive] = useState<PurchaseOrder | null>(null);

  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [selectedPoForPrint, setSelectedPoForPrint] = useState<PurchaseOrder | null>(null);

  // Currency Formatter
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(val);
  };

  // KPIs
  const totalSuppliersCount = suppliers.length;
  const activeSuppliersCount = suppliers.filter((s) => s.status === "ACTIVE" || s.status === "PREFERRED_PARTNER").length;
  const halalCertifiedCount = suppliers.filter((s) => s.isHalalCertified).length;
  const activePosCount = purchaseOrders.filter((p) => p.status !== "RECEIVED" && p.status !== "CANCELLED").length;
  const totalProcurementValue = purchaseOrders.reduce((sum, p) => sum + p.grandTotalAmount, 0);

  const avgLeadTime = useMemo(() => {
    if (suppliers.length === 0) return 0;
    const sum = suppliers.reduce((acc, s) => acc + s.averageLeadTimeDays, 0);
    return Math.round((sum / suppliers.length) * 10) / 10;
  }, [suppliers]);

  const avgOnTimeRate = useMemo(() => {
    if (suppliers.length === 0) return 100;
    const sum = suppliers.reduce((acc, s) => acc + (s.onTimeDeliveryRate ?? 100), 0);
    return Math.round(sum / suppliers.length);
  }, [suppliers]);

  // Filtered Suppliers
  const filteredSuppliers = useMemo(() => {
    return suppliers.filter((s) => {
      const matchSearch =
        s.name.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        s.code.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        s.contactPerson.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        s.city.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        (s.suppliedItems && s.suppliedItems.some((si) => si.productName.toLowerCase().includes(searchKeyword.toLowerCase())));

      const matchCat = selectedCategory === "ALL" || s.category === selectedCategory;
      const matchHalal = !halalFilterOnly || s.isHalalCertified;

      return matchSearch && matchCat && matchHalal;
    });
  }, [suppliers, searchKeyword, selectedCategory, halalFilterOnly]);

  // Filtered Purchase Orders
  const filteredPurchaseOrders = useMemo(() => {
    return purchaseOrders.filter((po) => {
      const matchSearch =
        po.poNumber.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        po.supplierName.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        po.destinationWarehouseName.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        po.items.some((i) => i.productName.toLowerCase().includes(searchKeyword.toLowerCase()) || i.sku.toLowerCase().includes(searchKeyword.toLowerCase()));

      const matchStatus = selectedPoStatus === "ALL" || po.status === selectedPoStatus;
      return matchSearch && matchStatus;
    });
  }, [purchaseOrders, searchKeyword, selectedPoStatus]);

  // Products that need Restocking (Low Stock)
  const lowStockRestockList = useMemo(() => {
    return products
      .map((p) => {
        const totalStock = Object.values(p.stocks).reduce<number>((a, b) => a + Number(b), 0);
        const isLow = totalStock <= p.minStockAlert;
        // find a supplier that supplies this item
        const matchedSupplier = suppliers.find((s) =>
          s.suppliedItems?.some((si) => si.productId === p.id)
        );
        return {
          product: p,
          totalStock,
          isLow,
          supplier: matchedSupplier,
        };
      })
      .filter((item) => item.isLow);
  }, [products, suppliers]);

  // Handlers
  const handleOpenAddSupplier = () => {
    setSupplierToEdit(null);
    setIsSupplierModalOpen(true);
  };

  const handleOpenEditSupplier = (sup: Supplier) => {
    setSupplierToEdit(sup);
    setIsSupplierModalOpen(true);
  };

  const handleOpenCreatePo = (supplierId?: string) => {
    setPoToEdit(null);
    setInitialSupplierIdForPo(supplierId);
    setIsPoModalOpen(true);
  };

  const handleOpenEditPo = (po: PurchaseOrder) => {
    setPoToEdit(po);
    setIsPoModalOpen(true);
  };

  const handleOpenReceiveModal = (po: PurchaseOrder) => {
    setSelectedPoForReceive(po);
    setIsReceiveModalOpen(true);
  };

  const handleOpenPrintModal = (po: PurchaseOrder) => {
    setSelectedPoForPrint(po);
    setIsPrintModalOpen(true);
  };

  const handleDeleteSupplier = (id: string, name: string) => {
    if (window.confirm(`Apakah Anda yakin ingin menghapus vendor "${name}"?`)) {
      deleteSupplier(id);
    }
  };

  const handleDeletePo = (id: string, poNumber: string) => {
    if (window.confirm(`Hapus Purchase Order ${poNumber}?`)) {
      deletePurchaseOrder(id);
    }
  };

  const handleCancelPo = (id: string, poNumber: string) => {
    const reason = prompt(`Masukkan alasan pembatalan PO ${poNumber}:`, "Penyesuaian kebutuhan logistik");
    if (reason !== null) {
      cancelPurchaseOrder(id, reason);
    }
  };

  const getStatusBadge = (status: PurchaseOrderStatus) => {
    switch (status) {
      case "DRAFT":
        return { label: "Draft", bg: "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300" };
      case "SUBMITTED":
        return { label: "Diterbitkan", bg: "bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-800" };
      case "CONFIRMED":
        return { label: "Dikonfirmasi Vendor", bg: "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800" };
      case "IN_TRANSIT":
        return { label: "Dalam Pengiriman", bg: "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800" };
      case "PARTIALLY_RECEIVED":
        return { label: "Diterima Sebagian", bg: "bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border-teal-300 dark:border-teal-800" };
      case "RECEIVED":
        return { label: "Selesai / Diterima", bg: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800" };
      case "CANCELLED":
        return { label: "Dibatalkan", bg: "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800" };
      default:
        return { label: status, bg: "bg-slate-100 text-slate-700 border-slate-300" };
    }
  };

  const getLeadTimeBadge = (po: PurchaseOrder) => {
    if (po.status !== "RECEIVED" && po.status !== "PARTIALLY_RECEIVED") {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
          <Clock className="h-3 w-3" />
          <span>Dijanjikan {po.promisedLeadTimeDays} Hari</span>
        </span>
      );
    }

    if (po.leadTimeStatus === "EARLY") {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md">
          <CheckCircle2 className="h-3 w-3" />
          <span>{po.actualLeadTimeDays} Hari (Lebih Cepat)</span>
        </span>
      );
    }
    if (po.leadTimeStatus === "ON_TIME") {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md">
          <CheckCircle2 className="h-3 w-3" />
          <span>{po.actualLeadTimeDays} Hari (Tepat Waktu)</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 rounded-md">
        <AlertTriangle className="h-3 w-3" />
        <span>{po.actualLeadTimeDays} Hari (Telat +{po.delayDays}h)</span>
      </span>
    );
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner & Action Bar */}
      <div className="bg-gradient-to-r from-emerald-800 via-teal-900 to-slate-900 text-white rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-10 -translate-y-10 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 uppercase tracking-wider">
                Procurement & Supply Chain
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-slate-200 border border-white/20">
                Halal Verified Vendors
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white flex items-center gap-2.5">
              <Building2 className="h-7 w-7 text-emerald-400" />
              <span>Manajemen Pemasok & Purchase Order</span>
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/80 mt-1 max-w-2xl">
              Pantau profil vendor, perjanjian komersial, audit kepatuhan Halal, metrik lead time aktual,
              dan terbitkan Surat Pesanan Pengadaan barang secara terpadu.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleOpenAddSupplier}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl border border-white/20 transition-all shadow-sm"
            >
              <Plus className="h-4 w-4 text-emerald-300" />
              <span>+ Tambah Pemasok</span>
            </button>
            <button
              onClick={() => handleOpenCreatePo()}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold rounded-xl transition-all shadow-lg hover:shadow-emerald-500/25"
            >
              <FilePlus className="h-4 w-4" />
              <span>+ Buat Purchase Order (PO)</span>
            </button>
          </div>
        </div>

        {/* KPI Metric Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-6 pt-5 border-t border-white/10 text-xs">
          <div className="bg-white/5 backdrop-blur-sm rounded-xl p-3 border border-white/10">
            <span className="text-[10px] text-emerald-200 uppercase font-semibold block">Total Mitra Vendor</span>
            <span className="text-lg font-black text-white">{totalSuppliersCount} Pemasok</span>
            <span className="text-[10px] text-emerald-300/80 block mt-0.5">{activeSuppliersCount} Aktif / Prioritas</span>
          </div>

          <div className="bg-white/5 backdrop-blur-sm rounded-xl p-3 border border-white/10">
            <span className="text-[10px] text-emerald-200 uppercase font-semibold block">Sertifikasi Halal</span>
            <span className="text-lg font-black text-white">{halalCertifiedCount} / {totalSuppliersCount}</span>
            <span className="text-[10px] text-emerald-300/80 block mt-0.5">BPJPH / LPPOM MUI</span>
          </div>

          <div className="bg-white/5 backdrop-blur-sm rounded-xl p-3 border border-white/10">
            <span className="text-[10px] text-emerald-200 uppercase font-semibold block">PO Sedang Berjalan</span>
            <span className="text-lg font-black text-amber-300">{activePosCount} Pesanan</span>
            <span className="text-[10px] text-emerald-300/80 block mt-0.5">Dalam Proses / Kirim</span>
          </div>

          <div className="bg-white/5 backdrop-blur-sm rounded-xl p-3 border border-white/10">
            <span className="text-[10px] text-emerald-200 uppercase font-semibold block">Rata-rata Lead Time</span>
            <span className="text-lg font-black text-white">{avgLeadTime} Hari</span>
            <span className="text-[10px] text-emerald-300/80 block mt-0.5">Kecepatan Pemenuhan</span>
          </div>

          <div className="bg-white/5 backdrop-blur-sm rounded-xl p-3 border border-white/10">
            <span className="text-[10px] text-emerald-200 uppercase font-semibold block">Ketepatan Waktu (OTD)</span>
            <span className="text-lg font-black text-emerald-300">{avgOnTimeRate}%</span>
            <span className="text-[10px] text-emerald-300/80 block mt-0.5">On-Time Delivery Rate</span>
          </div>

          <div className="bg-white/5 backdrop-blur-sm rounded-xl p-3 border border-white/10">
            <span className="text-[10px] text-emerald-200 uppercase font-semibold block">Total Nilai Pengadaan</span>
            <span className="text-sm font-black text-white truncate block">{formatCurrency(totalProcurementValue)}</span>
            <span className="text-[10px] text-emerald-300/80 block mt-0.5">{purchaseOrders.length} Total PO Tercatat</span>
          </div>
        </div>
      </div>

      {/* Sub-Tab Navigation Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveSubTab("DIRECTORI")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeSubTab === "DIRECTORI"
                ? "bg-emerald-600 text-white shadow-md"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            }`}
          >
            <Building2 className="h-4 w-4" />
            <span>Direktori Pemasok ({suppliers.length})</span>
          </button>

          <button
            onClick={() => setActiveSubTab("PURCHASE_ORDERS")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeSubTab === "PURCHASE_ORDERS"
                ? "bg-emerald-600 text-white shadow-md"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            }`}
          >
            <Truck className="h-4 w-4" />
            <span>Riwayat & Pelacakan PO ({purchaseOrders.length})</span>
            {activePosCount > 0 && (
              <span className="px-1.5 py-0.2 text-[10px] bg-amber-400 text-slate-900 font-extrabold rounded-full">
                {activePosCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveSubTab("ANALYTICS_RESTOCK")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeSubTab === "ANALYTICS_RESTOCK"
                ? "bg-emerald-600 text-white shadow-md"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            <span>Analisis Lead Time & Restock</span>
            {lowStockRestockList.length > 0 && (
              <span className="px-1.5 py-0.2 text-[10px] bg-rose-500 text-white font-extrabold rounded-full">
                {lowStockRestockList.length} Kritis
              </span>
            )}
          </button>
        </div>

        {/* Search & Filter Controls */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              placeholder={activeSubTab === "DIRECTORI" ? "Cari vendor, kontak, SKU..." : "Cari no. PO, produk, gudang..."}
              className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 w-48 sm:w-64 focus:ring-2 focus:ring-emerald-500 shadow-sm"
            />
          </div>

          {activeSubTab === "DIRECTORI" && (
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 shadow-sm"
            >
              <option value="ALL">Semua Kategori</option>
              <option value="SEMBAKO_PANGAN">Sembako & Pangan</option>
              <option value="BUKU_DAN_ALQURAN">Buku & Al-Qur'an</option>
              <option value="PERLENGKAPAN_IBADAH">Perlengkapan Ibadah</option>
              <option value="MEDIS_DAN_SANITASI">Medis & Sanitasi</option>
              <option value="KEMASAN_DAN_LOGISTIK">Kemasan Box</option>
            </select>
          )}

          {activeSubTab === "PURCHASE_ORDERS" && (
            <select
              value={selectedPoStatus}
              onChange={(e) => setSelectedPoStatus(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 shadow-sm"
            >
              <option value="ALL">Semua Status PO</option>
              <option value="SUBMITTED">Diterbitkan</option>
              <option value="CONFIRMED">Dikonfirmasi</option>
              <option value="IN_TRANSIT">Dalam Pengiriman</option>
              <option value="PARTIALLY_RECEIVED">Diterima Sebagian</option>
              <option value="RECEIVED">Selesai / Diterima</option>
              <option value="CANCELLED">Dibatalkan</option>
            </select>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SUB-TAB 1: DIREKTORI PEMASOK & LEAD TIMES */}
      {/* ========================================================================= */}
      {activeSubTab === "DIRECTORI" && (
        <div className="space-y-4">
          {filteredSuppliers.length === 0 ? (
            <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <Building2 className="h-12 w-12 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">Tidak ada pemasok yang cocok</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Ubah kata kunci pencarian atau daftarkan pemasok baru ke dalam sistem.
              </p>
              <button
                onClick={handleOpenAddSupplier}
                className="mt-4 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl"
              >
                + Tambah Pemasok Baru
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredSuppliers.map((supplier) => (
                <div
                  key={supplier.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all flex flex-col justify-between overflow-hidden group"
                >
                  <div>
                    {/* Card Top Banner */}
                    <div className="p-4 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-800/30 flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-1.5 mb-1">
                          <span className="font-mono font-bold text-[11px] px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                            {supplier.code}
                          </span>
                          {supplier.isHalalCertified && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                              <ShieldCheck className="h-3 w-3" />
                              <span>Halal</span>
                            </span>
                          )}
                          {supplier.status === "PREFERRED_PARTNER" && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                              Mitra Prioritas
                            </span>
                          )}
                        </div>
                        <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm group-hover:text-emerald-600 transition-colors">
                          {supplier.name}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                          {supplier.category.toLowerCase().replace(/_/g, " ")} • {supplier.city}
                        </p>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleOpenEditSupplier(supplier)}
                          className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg transition-colors"
                          title="Edit Vendor"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteSupplier(supplier.id, supplier.name)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors"
                          title="Hapus Vendor"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Card Stats & Lead Time Info */}
                    <div className="p-4 space-y-3.5 text-xs">
                      {/* Lead Time & On Time Score */}
                      <div className="grid grid-cols-2 gap-2 bg-slate-50 dark:bg-slate-800/40 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                        <div>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase font-medium">
                            Rata Lead Time
                          </span>
                          <span className="font-black text-sm text-slate-900 dark:text-slate-100 flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-emerald-600" />
                            {supplier.averageLeadTimeDays} Hari
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 block uppercase font-medium">
                            Ketepatan (OTD)
                          </span>
                          <span className="font-black text-sm text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {supplier.onTimeDeliveryRate ?? 100}%
                          </span>
                        </div>
                      </div>

                      {/* Contact Info */}
                      <div className="space-y-1.5 text-slate-600 dark:text-slate-400 text-[11px]">
                        <div className="flex items-center gap-2">
                          <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="font-medium text-slate-800 dark:text-slate-200">{supplier.phone}</span>
                          <span className="text-slate-400">({supplier.contactPerson})</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{supplier.email}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <CreditCard className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>Termin: <strong className="text-slate-800 dark:text-slate-200">{supplier.paymentTerms.replace("_", " ")}</strong></span>
                        </div>
                      </div>

                      {/* Supplied Items Preview */}
                      {supplier.suppliedItems && supplier.suppliedItems.length > 0 && (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-1">
                            Katalog Pasokan ({supplier.suppliedItems.length} Produk):
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {supplier.suppliedItems.slice(0, 3).map((item, idx) => (
                              <span
                                key={idx}
                                className="px-2 py-0.5 text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-md truncate max-w-[180px]"
                              >
                                {item.productName} ({formatCurrency(item.unitPrice)})
                              </span>
                            ))}
                            {supplier.suppliedItems.length > 3 && (
                              <span className="px-1.5 py-0.5 text-[10px] text-slate-500">
                                +{supplier.suppliedItems.length - 3} lainnya
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card Bottom CTA */}
                  <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between gap-2">
                    <div className="text-[11px] text-slate-500">
                      <span>Total Pesanan: </span>
                      <strong className="text-slate-800 dark:text-slate-200">{supplier.totalOrdersCompleted} PO</strong>
                    </div>

                    <button
                      onClick={() => handleOpenCreatePo(supplier.id)}
                      className="flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-all shadow-sm"
                    >
                      <FilePlus className="h-3.5 w-3.5" />
                      <span>Buat PO</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 2: RIWAYAT & PELACAKAN PURCHASE ORDER */}
      {/* ========================================================================= */}
      {activeSubTab === "PURCHASE_ORDERS" && (
        <div className="space-y-4">
          {filteredPurchaseOrders.length === 0 ? (
            <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <Truck className="h-12 w-12 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">Tidak ada Purchase Order</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Belum ada pesanan pengadaan yang sesuai dengan filter.
              </p>
              <button
                onClick={() => handleOpenCreatePo()}
                className="mt-4 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl"
              >
                + Buat Purchase Order Sekarang
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredPurchaseOrders.map((po) => {
                const statusBadge = getStatusBadge(po.status);
                const totalOrderedQty = po.items.reduce((s, i) => s + i.orderQty, 0);
                const totalReceivedQty = po.items.reduce((s, i) => s + (i.receivedQty || 0), 0);
                const fulfillmentPercent = totalOrderedQty > 0 ? Math.round((totalReceivedQty / totalOrderedQty) * 100) : 0;
                const canReceive = po.status !== "RECEIVED" && po.status !== "CANCELLED";

                return (
                  <div
                    key={po.id}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm hover:shadow-md transition-all space-y-4"
                  >
                    {/* PO Top Row */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                          <Truck className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-black text-sm text-slate-900 dark:text-slate-100">
                              {po.poNumber}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusBadge.bg}`}
                            >
                              {statusBadge.label}
                            </span>
                            {getLeadTimeBadge(po)}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Pemasok: <strong className="text-slate-800 dark:text-slate-200">{po.supplierName}</strong> ({po.supplierCode}) • Tgl Pesan: {po.orderDate}
                          </p>
                        </div>
                      </div>

                      {/* Right PO Actions */}
                      <div className="flex items-center gap-2">
                        {canReceive && (
                          <button
                            onClick={() => handleOpenReceiveModal(po)}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-all shadow-sm"
                          >
                            <PackageCheck className="h-4 w-4" />
                            <span>Terima Barang (Inbound)</span>
                          </button>
                        )}
                        <button
                          onClick={() => handleOpenPrintModal(po)}
                          className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs rounded-xl transition-colors"
                          title="Cetak Surat Pesanan"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Cetak PO</span>
                        </button>
                        <button
                          onClick={() => handleOpenEditPo(po)}
                          className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                          title="Edit PO"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        {po.status !== "CANCELLED" && po.status !== "RECEIVED" && (
                          <button
                            onClick={() => handleCancelPo(po.id, po.poNumber)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors"
                            title="Batalkan PO"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* PO Middle Information */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                      {/* Destination & Target Date */}
                      <div className="space-y-1 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-500 uppercase font-bold block">
                          Tujuan & Estimasi Pengiriman
                        </span>
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {po.destinationWarehouseName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Target Kirim: <span className="font-semibold text-slate-800 dark:text-slate-200">{po.expectedDeliveryDate}</span>
                        </div>
                        {po.actualDeliveryDate && (
                          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                            Diterima Aktual: {po.actualDeliveryDate} ({po.receivedBy})
                          </div>
                        )}
                      </div>

                      {/* Items Summary & Fulfillment Bar */}
                      <div className="space-y-2 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                        <div className="flex justify-between items-center text-[10px] uppercase font-bold text-slate-500">
                          <span>Pemenuhan Barang:</span>
                          <span className="font-mono text-emerald-600 dark:text-emerald-400">
                            {totalReceivedQty} / {totalOrderedQty} Unit ({fulfillmentPercent}%)
                          </span>
                        </div>
                        <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                          <div
                            className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                            style={{ width: `${Math.min(100, fulfillmentPercent)}%` }}
                          />
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                          {po.items.map((i) => `${i.productName} (${i.orderQty} ${i.unit})`).join(", ")}
                        </div>
                      </div>

                      {/* Financials & Status Changer */}
                      <div className="space-y-1 bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-100 dark:border-slate-800 flex flex-col justify-between">
                        <div>
                          <span className="text-[10px] text-slate-500 uppercase font-bold block">
                            Nilai Pesanan (IDR)
                          </span>
                          <div className="font-mono font-black text-base text-emerald-700 dark:text-emerald-300">
                            {formatCurrency(po.grandTotalAmount)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Termin: {po.paymentTerms.replace("_", " ")} • Bayar: {po.paymentStatus}
                          </div>
                        </div>

                        {/* Quick Status Transition */}
                        {po.status !== "RECEIVED" && po.status !== "CANCELLED" && (
                          <div className="pt-1 flex items-center gap-1.5">
                            <span className="text-[10px] text-slate-500">Ubah:</span>
                            <select
                              value={po.status}
                              onChange={(e) => updatePurchaseOrderStatus(po.id, e.target.value as PurchaseOrderStatus)}
                              className="text-[11px] px-2 py-0.5 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                            >
                              <option value="SUBMITTED">Diterbitkan</option>
                              <option value="CONFIRMED">Dikonfirmasi Vendor</option>
                              <option value="IN_TRANSIT">Dalam Pengiriman</option>
                            </select>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 3: ANALISIS KINERJA VENDOR & RESTOCK CERDAS */}
      {/* ========================================================================= */}
      {activeSubTab === "ANALYTICS_RESTOCK" && (
        <div className="space-y-6">
          {/* Low Stock Restock Automation Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
                    Rekomendasi Restock Otomatis (Stok Kritis)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Daftar barang yang berada di bawah batas minimum stok dan siap dibuatkan Purchase Order ke vendor terkait
                  </p>
                </div>
              </div>

              <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                {lowStockRestockList.length} Item Perlu Restock
              </span>
            </div>

            {lowStockRestockList.length === 0 ? (
              <div className="p-8 text-center bg-emerald-50/40 dark:bg-emerald-950/20 rounded-xl border border-emerald-200 dark:border-emerald-800/40">
                <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto mb-2" />
                <h4 className="font-bold text-emerald-900 dark:text-emerald-200 text-sm">Semua Stok Barang Aman</h4>
                <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-0.5">
                  Tidak ada barang yang berada di bawah batas minimum alert saat ini.
                </p>
              </div>
            ) : (
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-800">
                      <th className="py-2.5 px-3">Kode SKU</th>
                      <th className="py-2.5 px-3">Nama Produk</th>
                      <th className="py-2.5 px-3 text-center">Stok Total</th>
                      <th className="py-2.5 px-3 text-center">Batas Min</th>
                      <th className="py-2.5 px-3">Vendor Rekomendasi</th>
                      <th className="py-2.5 px-3 text-center">Est. Lead Time</th>
                      <th className="py-2.5 px-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {lowStockRestockList.map(({ product, totalStock, supplier }) => (
                      <tr key={product.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-slate-100">
                          {product.sku}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{product.name}</div>
                          <div className="text-[10px] text-slate-500">{product.category}</div>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className="font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded">
                            {totalStock} {product.unit}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center text-slate-600 dark:text-slate-400">
                          {product.minStockAlert} {product.unit}
                        </td>
                        <td className="py-2.5 px-3">
                          {supplier ? (
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {supplier.name}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">Belum dipetakan</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {supplier ? (
                            <span className="font-mono text-emerald-600 dark:text-emerald-400">
                              {supplier.averageLeadTimeDays} Hari
                            </span>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            onClick={() => handleOpenCreatePo(supplier?.id)}
                            className="flex items-center gap-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] rounded-lg transition-all shadow-sm ml-auto"
                          >
                            <FilePlus className="h-3 w-3" />
                            <span>Buat PO Restock</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Lead Time & Vendor Performance Ranking */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Lead Time Comparison */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm flex items-center gap-2">
                <Clock className="h-4 w-4 text-emerald-600" />
                <span>Perbandingan Kecepatan Lead Time Vendor</span>
              </h3>
              <p className="text-xs text-slate-500">Waktu rata-rata dari pemesanan PO hingga barang tiba di gudang</p>

              <div className="space-y-3 pt-2">
                {suppliers.map((s) => (
                  <div key={s.id} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-slate-800 dark:text-slate-200">{s.name}</span>
                      <span className="font-mono text-emerald-600 dark:text-emerald-400">{s.averageLeadTimeDays} Hari Kerja</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                      <div
                        className="bg-emerald-600 h-full rounded-full"
                        style={{ width: `${Math.min(100, (s.averageLeadTimeDays / 10) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* On-Time Delivery Rate Ranking */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm flex items-center gap-2">
                <Star className="h-4 w-4 text-amber-500 fill-amber-400" />
                <span>Peringkat Ketepatan Waktu Pengiriman (OTD)</span>
              </h3>
              <p className="text-xs text-slate-500">Persentase pengiriman pesanan yang tepat waktu sesuai janji</p>

              <div className="space-y-3 pt-2">
                {suppliers.map((s) => (
                  <div key={s.id} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-slate-800 dark:text-slate-200">{s.name}</span>
                      <span className="font-mono text-emerald-600 dark:text-emerald-400">{s.onTimeDeliveryRate ?? 100}% Tepat</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                      <div
                        className="bg-emerald-500 h-full rounded-full"
                        style={{ width: `${s.onTimeDeliveryRate ?? 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODALS */}
      {/* ========================================================================= */}
      <SupplierModal
        isOpen={isSupplierModalOpen}
        onClose={() => setIsSupplierModalOpen(false)}
        supplierToEdit={supplierToEdit}
      />

      <PurchaseOrderModal
        isOpen={isPoModalOpen}
        onClose={() => setIsPoModalOpen(false)}
        initialSupplierId={initialSupplierIdForPo}
        poToEdit={poToEdit}
      />

      <ReceivePurchaseOrderModal
        isOpen={isReceiveModalOpen}
        onClose={() => setIsReceiveModalOpen(false)}
        purchaseOrder={selectedPoForReceive}
      />

      <PurchaseOrderPrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        purchaseOrder={selectedPoForPrint}
      />
    </div>
  );
};
