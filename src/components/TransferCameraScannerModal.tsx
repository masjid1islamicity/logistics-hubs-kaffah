import React, { useEffect, useRef, useState, useCallback } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { Product, Warehouse, TransferItem } from "../types";
import { formatNumber } from "../utils/formatters";
import {
  Camera,
  SwitchCamera,
  CheckCircle2,
  AlertCircle,
  Volume2,
  VolumeX,
  RotateCcw,
  Plus,
  Minus,
  X,
  Package,
  Layers,
  Building2,
  Search,
  Sparkles,
  ArrowRight,
  Check,
  Truck,
} from "lucide-react";

interface TransferCameraScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  sourceWarehouseId: string;
  sourceWarehouseName?: string;
  targetWarehouseName?: string;
  mode: "CREATE_TRANSFER" | "RECEIVE_TRANSFER";
  // For Create mode:
  currentItems?: Array<{ productId: string; qty: number; notes: string }>;
  onAddOrUpdateItem?: (productId: string, quantityToAdd: number, notes?: string) => void;
  // For Receive mode:
  receivingItems?: TransferItem[];
  onReceiveItemScanned?: (productId: string, qtyToAdd: number) => void;
}

// Web Audio API beep sound
const playScanChime = (type: "success" | "warning" | "error" = "success") => {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === "success") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.12);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.12);
    } else if (type === "warning") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.setValueAtTime(330, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.16);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.16);
    }
  } catch {
    // Ignore audio permission or context restrictions
  }
};

export const TransferCameraScannerModal: React.FC<TransferCameraScannerModalProps> = ({
  isOpen,
  onClose,
  products,
  sourceWarehouseId,
  sourceWarehouseName = "Gudang Asal",
  targetWarehouseName = "Gudang Tujuan",
  mode,
  currentItems = [],
  onAddOrUpdateItem,
  receivingItems = [],
  onReceiveItemScanned,
}) => {
  const [cameras, setCameras] = useState<Array<{ id: string; label: string }>>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");
  const [isScanning, setIsScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [scanMode, setScanMode] = useState<"AUTO_ADD" | "CUSTOM_QTY">("AUTO_ADD");

  // Quantity dialog when CUSTOM_QTY is active
  const [pendingProduct, setPendingProduct] = useState<Product | null>(null);
  const [pendingQty, setPendingQty] = useState<number>(1);
  const [pendingNotes, setPendingNotes] = useState<string>("");

  // Last scan feedback banner
  const [lastScannedResult, setLastScannedResult] = useState<{
    code: string;
    product?: Product;
    timestamp: number;
    success: boolean;
    message: string;
  } | null>(null);

  // Manual fallback search input
  const [manualCode, setManualCode] = useState("");

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const isStoppingRef = useRef(false);
  const lastScannedCodeRef = useRef<{ code: string; time: number }>({ code: "", time: 0 });

  // Enumerate camera devices
  useEffect(() => {
    if (!isOpen) {
      cleanupScanner();
      return;
    }

    Html5Qrcode.getCameras()
      .then((devices) => {
        if (devices && devices.length > 0) {
          setCameras(devices.map((d) => ({ id: d.id, label: d.label || `Kamera ${d.id}` })));
          // Prefer back/environment camera for logistics barcode scanning
          const backCamera = devices.find(
            (d) =>
              d.label.toLowerCase().includes("back") ||
              d.label.toLowerCase().includes("belakang") ||
              d.label.toLowerCase().includes("rear") ||
              d.label.toLowerCase().includes("environment")
          );
          setSelectedCameraId(backCamera ? backCamera.id : devices[0].id);
        } else {
          setCameraError("Tidak ditemukan perangkat kamera pada gawai atau komputer ini.");
        }
      })
      .catch((err) => {
        console.error("Camera access error:", err);
        setCameraError(
          "Izin akses kamera browser diperlukan untuk memindai barcode/QR. Pastikan izin kamera telah disetujui."
        );
      });

    return () => {
      cleanupScanner();
    };
  }, [isOpen]);

  const cleanupScanner = useCallback(async () => {
    if (scannerRef.current && isScanning && !isStoppingRef.current) {
      isStoppingRef.current = true;
      try {
        await scannerRef.current.stop();
        await scannerRef.current.clear();
      } catch (e) {
        // Safe ignore
      } finally {
        scannerRef.current = null;
        setIsScanning(false);
        isStoppingRef.current = false;
      }
    }
  }, [isScanning]);

  // Start video stream when camera is selected
  useEffect(() => {
    if (!isOpen || !selectedCameraId || isScanning) return;

    const startCamera = async () => {
      setCameraError(null);
      try {
        const scannerElementId = "transfer-reader-canvas";
        const element = document.getElementById(scannerElementId);
        if (!element) return;

        if (scannerRef.current) {
          await cleanupScanner();
        }

        const scanner = new Html5Qrcode(scannerElementId, {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.QR_CODE,
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.ITF,
          ],
          verbose: false,
        });

        scannerRef.current = scanner;

        await scanner.start(
          selectedCameraId,
          {
            fps: 15,
            qrbox: { width: 280, height: 180 },
            aspectRatio: 1.333333,
          },
          (decodedText) => {
            handleBarcodeDetected(decodedText);
          },
          () => {
            // Frame error - ignore
          }
        );

        setIsScanning(true);
      } catch (err: any) {
        console.error("Error starting camera:", err);
        setCameraError(
          err.message || "Gagal menyalakan video feed kamera. Periksa izin kamera atau coba kamera lain."
        );
      }
    };

    const timer = setTimeout(() => {
      startCamera();
    }, 150);

    return () => clearTimeout(timer);
  }, [isOpen, selectedCameraId]);

  // Process detected barcode/QR code
  const handleBarcodeDetected = useCallback(
    (decodedText: string) => {
      let rawCode = decodedText.trim();
      const now = Date.now();

      // If QR code contains JSON payload, extract SKU or barcode
      if (rawCode.startsWith("{") && rawCode.endsWith("}")) {
        try {
          const parsed = JSON.parse(rawCode);
          if (parsed.sku) {
            rawCode = parsed.sku;
          } else if (parsed.barcode) {
            rawCode = parsed.barcode;
          }
        } catch {
          // Ignore JSON parse error and use raw string
        }
      }

      // Debounce rapid continuous detections of identical code within 1.2 seconds
      if (
        lastScannedCodeRef.current.code === rawCode &&
        now - lastScannedCodeRef.current.time < 1200
      ) {
        return;
      }
      lastScannedCodeRef.current = { code: rawCode, time: now };

      // Find product in catalog by barcode or SKU
      const matchedProduct = products.find(
        (p) =>
          p.barcode.toLowerCase() === rawCode.toLowerCase() ||
          p.sku.toLowerCase() === rawCode.toLowerCase()
      );

      if (!matchedProduct) {
        if (soundEnabled) playScanChime("warning");
        setLastScannedResult({
          code: rawCode,
          timestamp: now,
          success: false,
          message: `Kode "${rawCode}" tidak terdaftar di katalog master barang.`,
        });
        return;
      }

      // Handle based on mode
      if (mode === "CREATE_TRANSFER") {
        const availableStock = matchedProduct.stocks[sourceWarehouseId] || 0;
        const currentItem = currentItems.find((it) => it.productId === matchedProduct.id);
        const currentQtyInTransfer = currentItem?.qty || 0;

        if (availableStock <= 0) {
          if (soundEnabled) playScanChime("warning");
          setLastScannedResult({
            code: rawCode,
            product: matchedProduct,
            timestamp: now,
            success: false,
            message: `Stok '${matchedProduct.name}' habis di ${sourceWarehouseName} (Tersedia: 0 ${matchedProduct.unit})`,
          });
          return;
        }

        if (scanMode === "AUTO_ADD") {
          // Check if adding 1 exceeds stock
          if (currentQtyInTransfer + 1 > availableStock) {
            if (soundEnabled) playScanChime("warning");
            setLastScannedResult({
              code: rawCode,
              product: matchedProduct,
              timestamp: now,
              success: false,
              message: `Maksimal transfer tercapai (${availableStock} ${matchedProduct.unit} di ${sourceWarehouseName}).`,
            });
            return;
          }

          if (soundEnabled) playScanChime("success");
          if (onAddOrUpdateItem) {
            onAddOrUpdateItem(matchedProduct.id, 1);
          }

          setLastScannedResult({
            code: rawCode,
            product: matchedProduct,
            timestamp: now,
            success: true,
            message: `+1 ${matchedProduct.unit} '${matchedProduct.name}' ditambahkan ke transfer (Total: ${currentQtyInTransfer + 1} ${matchedProduct.unit}).`,
          });
        } else {
          // CUSTOM_QTY popup
          if (soundEnabled) playScanChime("success");
          setPendingProduct(matchedProduct);
          setPendingQty(Math.min(10, availableStock));
          setPendingNotes(currentItem?.notes || "");
        }
      } else {
        // RECEIVE_TRANSFER mode
        const receivingItem = receivingItems.find((it) => it.productId === matchedProduct.id);
        if (!receivingItem) {
          if (soundEnabled) playScanChime("warning");
          setLastScannedResult({
            code: rawCode,
            product: matchedProduct,
            timestamp: now,
            success: false,
            message: `'${matchedProduct.name}' tidak ada dalam manifes surat jalan transfer ini.`,
          });
          return;
        }

        const maxDispatched = receivingItem.qtyDispatched || receivingItem.qtyRequested;
        if (receivingItem.qtyReceived >= maxDispatched) {
          if (soundEnabled) playScanChime("warning");
          setLastScannedResult({
            code: rawCode,
            product: matchedProduct,
            timestamp: now,
            success: false,
            message: `Seluruh kuantitas '${matchedProduct.name}' telah diterima lengkap (${receivingItem.qtyReceived}/${maxDispatched} ${receivingItem.unit}).`,
          });
          return;
        }

        if (soundEnabled) playScanChime("success");
        if (onReceiveItemScanned) {
          onReceiveItemScanned(matchedProduct.id, 1);
        }

        setLastScannedResult({
          code: rawCode,
          product: matchedProduct,
          timestamp: now,
          success: true,
          message: `Verifikasi diterima: +1 ${receivingItem.unit} '${matchedProduct.name}' (${receivingItem.qtyReceived + 1}/${maxDispatched} ${receivingItem.unit}).`,
        });
      }
    },
    [
      products,
      sourceWarehouseId,
      sourceWarehouseName,
      mode,
      currentItems,
      receivingItems,
      scanMode,
      soundEnabled,
      onAddOrUpdateItem,
      onReceiveItemScanned,
    ]
  );

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualCode.trim()) {
      handleBarcodeDetected(manualCode.trim());
      setManualCode("");
    }
  };

  const handleSavePendingQty = () => {
    if (!pendingProduct || !onAddOrUpdateItem) return;
    const available = pendingProduct.stocks[sourceWarehouseId] || 0;
    const finalQty = Math.min(Math.max(1, pendingQty), available);
    onAddOrUpdateItem(pendingProduct.id, finalQty, pendingNotes);
    setPendingProduct(null);
    setLastScannedResult({
      code: pendingProduct.sku,
      product: pendingProduct,
      timestamp: Date.now(),
      success: true,
      message: `${finalQty} ${pendingProduct.unit} '${pendingProduct.name}' disetel ke transfer.`,
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-md animate-fade-in">
      <div className="bg-slate-900 border border-slate-700/80 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col text-slate-100 max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between p-4 px-5 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center">
              <Camera className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base text-white flex items-center gap-2">
                <span>
                  {mode === "CREATE_TRANSFER"
                    ? "Scanner Barcode & QR Transfer Barang"
                    : "Scanner Verifikasi Penerimaan Barang"}
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800 font-bold">
                  Kamera Browser Aktif
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                {mode === "CREATE_TRANSFER"
                  ? `Pindai label barang untuk menambah item transfer dari ${sourceWarehouseName} ke ${targetWarehouseName}`
                  : `Pindai barcode barang yang tiba di ${targetWarehouseName} untuk pencocokan surat jalan`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Audio Toggle */}
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`p-2 rounded-xl border transition-colors ${
                soundEnabled
                  ? "bg-slate-800 text-emerald-400 border-slate-700 hover:bg-slate-700"
                  : "bg-slate-800/50 text-slate-500 border-slate-800"
              }`}
              title={soundEnabled ? "Suara Beep Aktif" : "Suara Beep Dimatikan"}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>

            {/* Close Button */}
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white border border-slate-700 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mode Selector & Controls Bar (Only in Create Mode) */}
        {mode === "CREATE_TRANSFER" && (
          <div className="p-3 bg-slate-800/60 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-1.5 bg-slate-900/90 p-1 rounded-xl border border-slate-700">
              <span className="text-[10px] text-slate-400 font-bold px-2 uppercase tracking-wider">
                Mode:
              </span>
              <button
                onClick={() => setScanMode("AUTO_ADD")}
                className={`px-3 py-1 rounded-lg font-semibold transition-all flex items-center gap-1.5 ${
                  scanMode === "AUTO_ADD"
                    ? "bg-amber-500 text-slate-950 font-bold shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Otomatis Tambah (+1 Tiap Scan)</span>
              </button>
              <button
                onClick={() => setScanMode("CUSTOM_QTY")}
                className={`px-3 py-1 rounded-lg font-semibold transition-all flex items-center gap-1.5 ${
                  scanMode === "CUSTOM_QTY"
                    ? "bg-amber-500 text-slate-950 font-bold shadow-sm"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Package className="h-3.5 w-3.5" />
                <span>Input Kuantitas Batch</span>
              </button>
            </div>

            {/* Camera Device Selector */}
            {cameras.length > 1 && (
              <div className="flex items-center gap-1.5">
                <SwitchCamera className="h-3.5 w-3.5 text-slate-400" />
                <select
                  value={selectedCameraId}
                  onChange={(e) => setSelectedCameraId(e.target.value)}
                  className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-2.5 py-1 focus:ring-1 focus:ring-amber-500"
                >
                  {cameras.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* Camera Viewport Section */}
        <div className="p-4 flex flex-col items-center justify-center relative bg-black/40 overflow-y-auto">
          {cameraError ? (
            <div className="py-10 px-6 text-center space-y-3 max-w-md">
              <div className="h-12 w-12 rounded-full bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center mx-auto">
                <AlertCircle className="h-6 w-6" />
              </div>
              <h4 className="font-bold text-white text-sm">Kendala Akses Kamera</h4>
              <p className="text-xs text-slate-400 leading-relaxed">{cameraError}</p>
              <button
                onClick={() => {
                  setCameraError(null);
                  setSelectedCameraId((prev) => prev);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-all shadow-md"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Coba Hubungkan Kembali</span>
              </button>
            </div>
          ) : (
            <div className="relative w-full max-w-md aspect-[4/3] rounded-2xl overflow-hidden border-2 border-slate-700 bg-slate-950 flex items-center justify-center shadow-inner">
              {/* HTML5 QR Container */}
              <div id="transfer-reader-canvas" className="w-full h-full object-cover" />

              {/* Viewfinder Target Graphic Overlay */}
              <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-6">
                <div className="w-64 h-40 border-2 border-amber-400/80 rounded-xl relative shadow-[0_0_20px_rgba(245,158,11,0.3)]">
                  {/* Corner Accents */}
                  <div className="absolute -top-1 -left-1 w-4 h-4 border-t-2 border-l-2 border-amber-400"></div>
                  <div className="absolute -top-1 -right-1 w-4 h-4 border-t-2 border-r-2 border-amber-400"></div>
                  <div className="absolute -bottom-1 -left-1 w-4 h-4 border-b-2 border-l-2 border-amber-400"></div>
                  <div className="absolute -bottom-1 -right-1 w-4 h-4 border-b-2 border-r-2 border-amber-400"></div>

                  {/* Animated Laser Scanning Line */}
                  <div className="absolute left-2 right-2 h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent animate-pulse top-1/2 -translate-y-1/2"></div>
                </div>

                <div className="mt-3 px-3 py-1 rounded-full bg-slate-900/80 backdrop-blur-sm border border-slate-700 text-[11px] text-amber-300 font-medium flex items-center gap-1.5">
                  <Sparkles className="h-3 w-3" />
                  <span>Arahkan kamera ke barcode EAN-13 atau QR code barang</span>
                </div>
              </div>
            </div>
          )}

          {/* Real-time Scan Feedback Banner */}
          {lastScannedResult && (
            <div
              className={`w-full max-w-md mt-3 p-3 rounded-xl border text-xs flex items-start gap-2.5 animate-fade-in ${
                lastScannedResult.success
                  ? "bg-emerald-950/80 border-emerald-700 text-emerald-200"
                  : "bg-rose-950/80 border-rose-700 text-rose-200"
              }`}
            >
              {lastScannedResult.success ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <div className="font-bold flex items-center justify-between">
                  <span>{lastScannedResult.success ? "Berhasil Dipindai" : "Peringatan"}</span>
                  <span className="font-mono text-[10px] opacity-75">{lastScannedResult.code}</span>
                </div>
                <div className="mt-0.5 text-[11px]">{lastScannedResult.message}</div>
              </div>
            </div>
          )}

          {/* Pending Custom Qty Modal Drawer */}
          {pendingProduct && (
            <div className="w-full max-w-md mt-3 p-4 bg-slate-800 border border-slate-700 rounded-2xl space-y-3 animate-fade-in">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-white text-xs">{pendingProduct.name}</h4>
                  <div className="text-[10px] text-slate-400 font-mono">SKU: {pendingProduct.sku}</div>
                </div>
                <span className="text-[11px] font-bold text-amber-400 bg-amber-950/60 px-2 py-0.5 rounded-lg border border-amber-800">
                  Tersedia: {pendingProduct.stocks[sourceWarehouseId] || 0} {pendingProduct.unit}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <label className="text-xs text-slate-300 font-semibold shrink-0">Kuantitas Transfer:</label>
                <div className="flex items-center gap-2 flex-1">
                  <button
                    type="button"
                    onClick={() => setPendingQty((q) => Math.max(1, q - 1))}
                    className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-bold"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    type="number"
                    min="1"
                    max={pendingProduct.stocks[sourceWarehouseId] || 1}
                    value={pendingQty}
                    onChange={(e) => setPendingQty(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-1.5 text-center font-mono font-bold text-sm text-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setPendingQty((q) =>
                        Math.min(q + 1, pendingProduct.stocks[sourceWarehouseId] || q + 1)
                      )
                    }
                    className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-bold"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <span className="text-xs text-slate-400">{pendingProduct.unit}</span>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingProduct(null)}
                  className="flex-1 py-1.5 rounded-xl border border-slate-600 text-slate-300 hover:bg-slate-700 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSavePendingQty}
                  className="flex-1 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow-md"
                >
                  Tambahkan ke Transfer
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Fallback Manual Code Input & Summary Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/80 space-y-3">
          <form onSubmit={handleManualSubmit} className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                placeholder="Atau ketik Barcode / SKU manual (misal: 899... atau ISL-001)..."
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:ring-1 focus:ring-amber-500"
              />
            </div>
            <button
              type="submit"
              className="bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs px-3.5 py-1.5 rounded-xl border border-slate-700 transition-colors"
            >
              Cari & Tambah
            </button>
          </form>

          {/* Live Scanned Items Recap */}
          {mode === "CREATE_TRANSFER" && (
            <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
              <div>
                Item dalam Transfer:{" "}
                <strong className="text-white">{currentItems.length} macam barang</strong>
              </div>
              <div>
                Total Kuantitas:{" "}
                <strong className="text-amber-400 font-mono">
                  {currentItems.reduce((acc, it) => acc + Number(it.qty || 0), 0)} unit
                </strong>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-md transition-all text-center"
            >
              Selesai Memindai & Kembali
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
