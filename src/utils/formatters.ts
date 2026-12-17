import { ProductCategory, TransferStatus, OpnameStatus, WarehouseType } from "../types";

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
};

export const formatNumber = (val: number): string => {
  return new Intl.NumberFormat("id-ID").format(val);
};

export const getCategoryLabel = (category: ProductCategory): string => {
  switch (category) {
    case "SEMBAKO_PANGAN":
      return "Sembako & Pangan Halal";
    case "ALQURAN_LITERATUR":
      return "Al-Qur'an & Literatur Dakwah";
    case "PERLENGKAPAN_IBADAH":
      return "Perlengkapan Ibadah & Busana";
    case "LOGISTIK_BANTUAN_MEDIS":
      return "Bantuan Darurat & Medis";
    case "KEBERSIHAN_FASILITAS":
      return "Kebersihan & Sarana Masjid";
    case "PERLENGKAPAN_UMUM":
      return "Perlengkapan Umum / Aset";
    default:
      return category;
  }
};

export const getCategoryBadgeColor = (category: ProductCategory): string => {
  switch (category) {
    case "SEMBAKO_PANGAN":
      return "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800";
    case "ALQURAN_LITERATUR":
      return "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800";
    case "PERLENGKAPAN_IBADAH":
      return "bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800";
    case "LOGISTIK_BANTUAN_MEDIS":
      return "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800";
    case "KEBERSIHAN_FASILITAS":
      return "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800";
    default:
      return "bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700";
  }
};

export const getTransferStatusBadge = (status: TransferStatus) => {
  switch (status) {
    case "DRAFT":
      return {
        label: "Draft",
        color: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300",
      };
    case "READY_FOR_DISPATCH":
      return {
        label: "Siap Dikirim",
        color: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300",
      };
    case "IN_TRANSIT":
      return {
        label: "Dalam Perjalanan (In Transit)",
        color: "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 animate-pulse",
      };
    case "DELIVERED_COMPLETED":
      return {
        label: "Selesai Diterima",
        color: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300",
      };
    case "CANCELLED":
      return {
        label: "Dibatalkan",
        color: "bg-red-100 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-300",
      };
  }
};

export const getOpnameStatusBadge = (status: OpnameStatus) => {
  switch (status) {
    case "IN_PROGRESS":
      return {
        label: "Sedang Berlangsung",
        color: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300",
      };
    case "PENDING_REVIEW":
      return {
        label: "Menunggu Review Approval",
        color: "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300",
      };
    case "APPROVED_ADJUSTED":
      return {
        label: "Disetujui & Stok Disesuaikan",
        color: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300",
      };
    case "CANCELLED":
      return {
        label: "Dibatalkan",
        color: "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300",
      };
  }
};

export const getWarehouseTypeLabel = (type: WarehouseType): string => {
  switch (type) {
    case "CENTRAL_HUB":
      return "Hub Logistik Utama";
    case "REGIONAL_DEPOT":
      return "Depot Wilayah / Cabang";
    case "MASJID_DISTRIBUTION":
      return "Titik Distribusi Masjid / Amanah";
    case "COLD_STORAGE":
      return "Cold Chain & Dry Storage";
    case "EMERGENCY_LOGISTICS":
      return "Posko Logistik Tanggap Bencana";
    default:
      return type;
  }
};

export const getMovementLabel = (type: string): string => {
  switch (type) {
    case "TRANSFER_IN":
      return "Transfer Masuk";
    case "TRANSFER_OUT":
      return "Transfer Keluar";
    case "INBOUND_PURCHASE":
      return "Penerimaan Pembelian";
    case "INBOUND_DONATION":
      return "Inbound Donasi / Hibah";
    case "OUTBOUND_DISTRIBUTION":
      return "Penyaluran / Distribusi";
    case "OUTBOUND_DISPOSAL":
      return "Pemusnahan / Kadaluarsa";
    case "STOCK_OPNAME_ADJUSTMENT":
    case "OPNAME_ADJUSTMENT":
      return "Penyesuaian Audit Opname";
    case "DAMAGED_WRITE_OFF":
      return "Penghapusan Barang Rusak";
    default:
      return type;
  }
};
