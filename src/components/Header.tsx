import React, { useState } from "react";
import { useLogistics } from "../context/LogisticsContext";
import { TabType } from "./Navigation";
import {
  Boxes,
  Building2,
  ScanLine,
  ArrowLeftRight,
  ClipboardCheck,
  Plus,
  Sparkles,
  Download,
  Upload,
  RotateCcw,
  Search,
  CheckCircle2,
  Sun,
  Moon,
  Bell,
  AlertTriangle,
  ArrowRight,
  Share2,
  Send,
  MessageSquare,
  Mail,
  Settings,
} from "lucide-react";
import { NotificationCenterModal } from "./NotificationCenterModal";

interface HeaderProps {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  onOpenTransferModal: () => void;
  onOpenOpnameModal: () => void;
  onOpenProductModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  darkMode,
  toggleDarkMode,
  onOpenTransferModal,
  onOpenOpnameModal,
  onOpenProductModal,
}) => {
  const {
    warehouses,
    activeWarehouseId,
    setActiveWarehouseId,
    searchQuery,
    setSearchQuery,
    exportDatabase,
    importDatabase,
    resetToDefault,
    products,
  } = useLogistics();

  const [showBackupMenu, setShowBackupMenu] = useState(false);
  const [showNotificationMenu, setShowNotificationMenu] = useState(false);
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [notifModalTab, setNotifModalTab] = useState<"DISPATCH" | "HISTORY" | "SETTINGS">("DISPATCH");
  const [importSuccess, setImportSuccess] = useState(false);
  const [showScanModal, setShowScanModal] = useState(false);
  const [scanInput, setScanInput] = useState("");
  const [scanResult, setScanResult] = useState<any | null>(null);

  // Compute low stock items
  const lowStockProducts = products.filter((p) => {
    const total = Object.values(p.stocks).reduce<number>((sum, q) => sum + Number(q), 0);
    const stock = activeWarehouseId === "ALL" ? total : p.stocks[activeWarehouseId] || 0;
    return stock <= p.minStockAlert;
  });

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        if (text) {
          const success = importDatabase(text);
          if (success) {
            setImportSuccess(true);
            setTimeout(() => setImportSuccess(false), 3000);
          } else {
            alert("Format file JSON tidak valid.");
          }
        }
      };
      reader.readAsText(file);
    }
  };

  const handleBarcodeSearch = (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) {
      setScanResult(null);
      return;
    }
    const found = products.find(
      (p) =>
        p.barcode.toLowerCase() === trimmed.toLowerCase() ||
        p.sku.toLowerCase() === trimmed.toLowerCase() ||
        p.name.toLowerCase().includes(trimmed.toLowerCase())
    );
    setScanResult(found || "NOT_FOUND");
  };

  return (
    <header className="sticky top-0 z-30 bg-slate-900 border-b border-slate-800 text-white shadow-md">
      {/* Top Banner & Hub Controls */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Logo & Platform Title */}
          <div
            onClick={() => setActiveTab("dashboard")}
            className="flex items-center gap-3 cursor-pointer select-none"
          >
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center shadow-lg shadow-emerald-900/30 text-white font-bold text-lg ring-2 ring-emerald-400/30">
              <Boxes className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold tracking-tight text-lg text-white">
                  Islamicity <span className="text-emerald-400">Logistics Hub</span>
                </span>
                <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full bg-emerald-900/80 text-emerald-300 border border-emerald-700/50 hidden sm:inline-block">
                  ERP & WMS Cerdas
                </span>
              </div>
              <p className="text-xs text-slate-400 hidden sm:block">
                Multi-Gudang • Transfer Antar-Gudang • Audit Stok Opname Praktis
              </p>
            </div>
          </div>

          {/* Search & Active Warehouse Switcher */}
          <div className="flex items-center gap-2 sm:gap-3 flex-1 max-w-xl justify-end">
            {/* Warehouse Filter Selector */}
            <div className="flex items-center gap-1.5 bg-slate-800/90 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs shadow-inner">
              <Building2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <select
                value={activeWarehouseId}
                onChange={(e) => setActiveWarehouseId(e.target.value)}
                className="bg-transparent text-slate-200 font-medium text-xs focus:outline-none cursor-pointer pr-1"
              >
                <option value="ALL" className="bg-slate-800 text-white">
                  🌐 Semua Gudang Fisik ({warehouses.length})
                </option>
                {warehouses.map((wh) => (
                  <option key={wh.id} value={wh.id} className="bg-slate-800 text-white">
                    📍 {wh.name} ({wh.city})
                  </option>
                ))}
              </select>
            </div>

            {/* Fast Barcode Scanner Trigger */}
            <button
              onClick={() => setShowScanModal(true)}
              title="Scan Barcode / Cari Cepat"
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-2.5 sm:px-3 py-1.5 rounded-xl shadow-sm transition-all hover:shadow-emerald-600/30 shrink-0"
            >
              <ScanLine className="h-4 w-4" />
              <span className="hidden md:inline">Scan SKU</span>
            </button>

            {/* Notification Bell (Low Stock Early Warning) */}
            <div className="relative shrink-0">
              <button
                onClick={() => setShowNotificationMenu(!showNotificationMenu)}
                className={`relative p-2 rounded-xl border transition-colors ${
                  lowStockProducts.length > 0
                    ? "bg-rose-500/20 text-rose-400 border-rose-500/40 hover:bg-rose-500/30"
                    : "text-slate-400 hover:text-slate-200 bg-slate-800 border-slate-700"
                }`}
                title="Pemberitahuan & Peringatan Stok"
              >
                <Bell className="h-4 w-4" />
                {lowStockProducts.length > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 w-4 bg-rose-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center animate-pulse">
                    {lowStockProducts.length}
                  </span>
                )}
              </button>

              {showNotificationMenu && (
                <div className="absolute right-0 mt-2 w-80 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-3 z-50 text-xs text-slate-200 divide-y divide-slate-800">
                  <div className="pb-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-rose-400" />
                      <span className="font-bold text-white text-xs">Pusat Peringatan Otomatis</span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-950 text-rose-300 font-bold border border-rose-800">
                      {lowStockProducts.length} Peringatan
                    </span>
                  </div>

                  <div className="py-2 max-h-60 overflow-y-auto space-y-2">
                    {lowStockProducts.length === 0 ? (
                      <div className="py-4 text-center text-slate-400 text-xs">
                        ✓ Seluruh stok barang berada dalam batas aman.
                      </div>
                    ) : (
                      lowStockProducts.map((p) => {
                        const total = Object.values(p.stocks).reduce<number>((s, q) => s + Number(q), 0);
                        const isZero = total === 0;

                        return (
                          <div
                            key={p.id}
                            onClick={() => {
                              setActiveTab("dashboard");
                              setShowNotificationMenu(false);
                            }}
                            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/60 cursor-pointer transition-colors"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-white truncate max-w-[180px]">{p.name}</span>
                              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${isZero ? "bg-rose-500 text-white" : "bg-amber-500 text-slate-950"}`}>
                                {isZero ? "Habis (0)" : "Kritis"}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                              <span>Sisa: <strong className="text-white">{total} {p.unit}</strong></span>
                              <span>Min: {p.minStockAlert} {p.unit}</span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="pt-2 space-y-1.5">
                    <button
                      onClick={() => {
                        setNotifModalTab("DISPATCH");
                        setShowNotificationModal(true);
                        setShowNotificationMenu(false);
                      }}
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors shadow-sm"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>Kirim Alert Eksternal (WA/Email)</span>
                    </button>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => {
                          setActiveTab("dashboard");
                          setShowNotificationMenu(false);
                        }}
                        className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] font-medium transition-colors"
                      >
                        <AlertTriangle className="h-3 w-3 text-rose-400" />
                        <span>Dashboard Alert</span>
                      </button>

                      <button
                        onClick={() => {
                          setNotifModalTab("SETTINGS");
                          setShowNotificationModal(true);
                          setShowNotificationMenu(false);
                        }}
                        className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[11px] font-medium transition-colors"
                      >
                        <Settings className="h-3 w-3 text-emerald-400" />
                        <span>Pengaturan</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Dark Mode Toggle */}
            <button
              onClick={toggleDarkMode}
              className="p-2 text-slate-400 hover:text-slate-200 bg-slate-800 border border-slate-700 rounded-xl transition-colors shrink-0"
              title={darkMode ? "Ganti ke Mode Terang" : "Ganti ke Mode Gelap"}
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-blue-400" />}
            </button>

            {/* Backup / Data Management Menu */}
            <div className="relative shrink-0">
              <button
                onClick={() => setShowBackupMenu(!showBackupMenu)}
                className="p-2 text-slate-400 hover:text-slate-200 bg-slate-800 border border-slate-700 rounded-xl transition-colors"
                title="Kelola Data & Cadangan"
              >
                <RotateCcw className="h-4 w-4" />
              </button>

              {showBackupMenu && (
                <div className="absolute right-0 mt-2 w-56 bg-slate-800 border border-slate-700 rounded-xl shadow-xl p-2 z-50 text-xs text-slate-200">
                  <div className="px-2 py-1 font-semibold text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-700/60 mb-1">
                    Cadangan & Sinkronisasi
                  </div>
                  <button
                    onClick={() => {
                      exportDatabase();
                      setShowBackupMenu(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-700 text-slate-300 hover:text-white text-left transition-colors"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Ekspor Data (Backup JSON)</span>
                  </button>

                  <label className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer transition-colors">
                    <Upload className="h-3.5 w-3.5 text-blue-400" />
                    <span>Impor Data Cadangan</span>
                    <input
                      type="file"
                      accept=".json"
                      onChange={(e) => {
                        handleFileUpload(e);
                        setShowBackupMenu(false);
                      }}
                      className="hidden"
                    />
                  </label>

                  <button
                    onClick={() => {
                      if (confirm("Reset seluruh data ke kondisi awal contoh logistik Islamicity?")) {
                        resetToDefault();
                        setShowBackupMenu(false);
                      }
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-red-950/60 text-red-400 hover:text-red-300 text-left transition-colors mt-1"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset Data ke Standar Awal</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Import Notification Banner */}
        {importSuccess && (
          <div className="bg-emerald-900/80 border border-emerald-700 text-emerald-200 text-xs px-3 py-1.5 rounded-md my-2 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>Data logistik berhasil dipulihkan dari cadangan JSON!</span>
          </div>
        )}
      </div>

      {/* Quick Operations Sub-Bar */}
      <div className="bg-slate-950/70 border-t border-slate-800/80 px-4 sm:px-6 lg:px-8 py-2">
        <div className="max-w-7xl mx-auto flex items-center justify-between text-xs overflow-x-auto gap-2 scrollbar-none">
          <div className="flex items-center gap-2 text-slate-400 shrink-0">
            <span className="font-semibold text-slate-300 text-[11px]">Aksi Cepat WMS:</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onOpenTransferModal}
              className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 hover:text-white px-2.5 py-1 rounded-lg transition-colors font-medium text-xs"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-amber-400" />
              <span>Transfer Antar-Gudang</span>
            </button>

            <button
              onClick={onOpenOpnameModal}
              className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 hover:text-white px-2.5 py-1 rounded-lg transition-colors font-medium text-xs"
            >
              <ClipboardCheck className="h-3.5 w-3.5 text-blue-400" />
              <span>Mulai Stok Opname</span>
            </button>

            <button
              onClick={onOpenProductModal}
              className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 hover:text-white px-2.5 py-1 rounded-lg transition-colors font-medium text-xs"
            >
              <Plus className="h-3.5 w-3.5 text-emerald-400" />
              <span>Tambah Master Barang</span>
            </button>

            <button
              onClick={() => setActiveTab("ai_advisor")}
              className="flex items-center gap-1.5 bg-gradient-to-r from-teal-900/60 to-emerald-900/60 hover:from-teal-800 hover:to-emerald-800 border border-teal-700/50 text-teal-200 px-2.5 py-1 rounded-lg transition-all font-medium text-xs"
            >
              <Sparkles className="h-3.5 w-3.5 text-teal-300" />
              <span>Asisten Virtual Cerdas</span>
            </button>
          </div>
        </div>
      </div>

      {/* Barcode Quick Scanner Modal */}
      {showScanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <ScanLine className="h-4 w-4 text-emerald-500" />
                Pemindai Barcode & SKU Cepat
              </h3>
              <button
                onClick={() => {
                  setShowScanModal(false);
                  setScanInput("");
                  setScanResult(null);
                }}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-500 mb-1">
                  Masukkan No. Barcode EAN-13 atau SKU Barang:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    autoFocus
                    value={scanInput}
                    onChange={(e) => {
                      setScanInput(e.target.value);
                      handleBarcodeSearch(e.target.value);
                    }}
                    placeholder="Contoh: 8992026001018 atau ISL-BRS..."
                    className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              {scanResult && scanResult !== "NOT_FOUND" && (
                <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-emerald-500/40 space-y-2">
                  <div className="font-bold text-sm text-emerald-600 dark:text-emerald-400">
                    {scanResult.name}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500">
                    SKU: {scanResult.sku} • Barcode: {scanResult.barcode}
                  </div>
                  <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Lokasi Rak Bawaan: {scanResult.defaultRack || "Rak Umum"}
                  </div>

                  <div className="border-t border-slate-200 dark:border-slate-700 pt-2 space-y-1">
                    <div className="font-semibold text-slate-800 dark:text-slate-200">
                      Stok Fisik Tersedia di Seluruh Gudang:
                    </div>
                    {warehouses.map((w) => (
                      <div key={w.id} className="flex items-center justify-between text-[11px]">
                        <span>{w.name}:</span>
                        <span className="font-mono font-bold">
                          {scanResult.stocks[w.id] || 0} {scanResult.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {scanResult === "NOT_FOUND" && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-rose-700 dark:text-rose-300 text-center">
                  Barang dengan barcode/SKU tersebut tidak ditemukan di master data.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Notification Center Modal */}
      <NotificationCenterModal
        isOpen={showNotificationModal}
        onClose={() => setShowNotificationModal(false)}
        initialTab={notifModalTab}
        initialEventType={lowStockProducts.length > 0 ? "CRITICAL_STOCK" : "CUSTOM"}
      />
    </header>
  );
};
