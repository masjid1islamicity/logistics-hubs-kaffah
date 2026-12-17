import React, { useEffect, useRef, useState, useCallback } from "react";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { StockOpnameItem, Product } from "../types";
import { formatNumber } from "../utils/formatters";
import {
  Camera,
  CameraOff,
  SwitchCamera,
  CheckCircle2,
  AlertCircle,
  Volume2,
  VolumeX,
  Zap,
  RotateCcw,
  Sparkles,
  Search,
  Check,
  Plus,
  Minus,
  X,
  Layers,
  MapPin,
  Barcode,
  Package,
} from "lucide-react";

interface StockOpnameCameraScannerProps {
  isOpen: boolean;
  onClose: () => void;
  items: StockOpnameItem[];
  allProducts: Product[];
  warehouseName?: string;
  onItemScanned: (
    item: StockOpnameItem,
    newPhysicalQty: number,
    mode: "INCREMENT" | "SET" | "FOCUS"
  ) => void;
}

// Audio beep helper using Web Audio API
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
      osc.frequency.setValueAtTime(880, ctx.currentTime); // A5
      osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.08); // E6
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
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
    // Ignore audio permission or context issues
  }
};

export const StockOpnameCameraScanner: React.FC<StockOpnameCameraScannerProps> = ({
  isOpen,
  onClose,
  items,
  allProducts,
  warehouseName,
  onItemScanned,
}) => {
  const [cameras, setCameras] = useState<Array<{ id: string; label: string }>>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");
  const [isScanning, setIsScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [scanMode, setScanMode] = useState<"AUTO_INCREMENT" | "POPUP_CONFIRM" | "FIND_ONLY">("AUTO_INCREMENT");

  // Last recognized item
  const [lastScannedResult, setLastScannedResult] = useState<{
    code: string;
    item?: StockOpnameItem;
    product?: Product;
    timestamp: number;
    success: boolean;
  } | null>(null);

  // Manual counter for POPUP_CONFIRM mode
  const [pendingItem, setPendingItem] = useState<StockOpnameItem | null>(null);
  const [pendingQty, setPendingQty] = useState<number>(0);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const isStoppingRef = useRef(false);
  const lastScannedCodeRef = useRef<{ code: string; time: number }>({ code: "", time: 0 });

  // Get cameras on mount or open
  useEffect(() => {
    if (!isOpen) {
      cleanupScanner();
      return;
    }

    Html5Qrcode.getCameras()
      .then((devices) => {
        if (devices && devices.length > 0) {
          setCameras(devices.map((d) => ({ id: d.id, label: d.label || `Kamera ${d.id}` })));
          // Prefer back/environment camera
          const backCamera = devices.find(
            (d) =>
              d.label.toLowerCase().includes("back") ||
              d.label.toLowerCase().includes("belakang") ||
              d.label.toLowerCase().includes("rear") ||
              d.label.toLowerCase().includes("environment")
          );
          setSelectedCameraId(backCamera ? backCamera.id : devices[0].id);
        } else {
          setCameraError("Tidak ditemukan perangkat kamera pada gawai / komputer ini.");
        }
      })
      .catch((err) => {
        console.error("Camera access error:", err);
        setCameraError(
          "Izin akses kamera diperlukan untuk memindai barcode. Pastikan izin kamera telah disetujui di browser."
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

  // Start scanning when camera is selected
  useEffect(() => {
    if (!isOpen || !selectedCameraId || isScanning) return;

    const startCamera = async () => {
      setCameraError(null);
      try {
        const scannerElementId = "opname-reader-canvas";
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
            // Frame error - ignored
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

      // If the QR code contains JSON payload, extract SKU or barcode
      if (rawCode.startsWith("{") && rawCode.endsWith("}")) {
        try {
          const parsed = JSON.parse(rawCode);
          if (parsed.sku) {
            rawCode = parsed.sku;
          } else if (parsed.barcode) {
            rawCode = parsed.barcode;
          }
        } catch {
          // Ignore JSON parse error and use raw text
        }
      }

      // Debounce rapid continuous detections of the exact same code within 1.2s
      if (
        lastScannedCodeRef.current.code === rawCode &&
        now - lastScannedCodeRef.current.time < 1200
      ) {
        return;
      }
      lastScannedCodeRef.current = { code: rawCode, time: now };

      // Search in current opname session items
      const matchedItem = items.find(
        (it) =>
          it.barcode.toLowerCase() === rawCode.toLowerCase() ||
          it.sku.toLowerCase() === rawCode.toLowerCase()
      );

      // Also search general products catalogue
      const matchedProduct = allProducts.find(
        (p) =>
          p.barcode.toLowerCase() === rawCode.toLowerCase() ||
          p.sku.toLowerCase() === rawCode.toLowerCase()
      );

      if (matchedItem) {
        if (soundEnabled) playScanChime("success");

        setLastScannedResult({
          code: rawCode,
          item: matchedItem,
          product: matchedProduct,
          timestamp: now,
          success: true,
        });

        if (scanMode === "AUTO_INCREMENT") {
          // Increment physical qty by +1
          const newQty = matchedItem.physicalQty + 1;
          onItemScanned(matchedItem, newQty, "INCREMENT");
        } else if (scanMode === "POPUP_CONFIRM") {
          setPendingItem(matchedItem);
          setPendingQty(matchedItem.physicalQty + 1);
        } else {
          // FIND_ONLY
          onItemScanned(matchedItem, matchedItem.physicalQty, "FOCUS");
        }
      } else if (matchedProduct) {
        // Product exists in master catalogue but not yet in this specific audit session
        if (soundEnabled) playScanChime("success");
        const newItem: StockOpnameItem = {
          productId: matchedProduct.id,
          productName: matchedProduct.name,
          sku: matchedProduct.sku,
          barcode: matchedProduct.barcode,
          unit: matchedProduct.unit,
          systemQty: 0,
          physicalQty: 1,
          varianceQty: 1,
          unitCost: matchedProduct.unitCost,
          varianceValue: matchedProduct.unitCost,
          physicalCondition: "BAIK",
          rackLocation: matchedProduct.defaultRack || "Rak Umum",
          checked: true,
          reason: "BELUM_TERCATAT",
        };

        setLastScannedResult({
          code: rawCode,
          item: newItem,
          product: matchedProduct,
          timestamp: now,
          success: true,
        });

        if (scanMode === "AUTO_INCREMENT") {
          onItemScanned(newItem, 1, "INCREMENT");
        } else if (scanMode === "POPUP_CONFIRM") {
          setPendingItem(newItem);
          setPendingQty(1);
        } else {
          onItemScanned(newItem, 1, "SET");
        }
      } else {
        if (soundEnabled) playScanChime("warning");
        setLastScannedResult({
          code: rawCode,
          product: undefined,
          timestamp: now,
          success: false,
        });
      }
    },
    [items, allProducts, soundEnabled, scanMode, onItemScanned]
  );

  const handleManualCodeSubmit = (code: string) => {
    if (code) handleBarcodeDetected(code);
  };

  const handleSavePending = () => {
    if (pendingItem) {
      onItemScanned(pendingItem, pendingQty, "SET");
      setPendingItem(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      id="modal-stock-opname-scanner"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in"
    >
      <div className="bg-slate-900 border border-slate-700/80 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col text-slate-100 max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between p-4 px-5 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-400 flex items-center justify-center">
              <Barcode className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                Scanner Barcode & QR Opname
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800 font-bold">
                  Kamera Aktif
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                Pindai label fisik barang untuk verifikasi hitung stok instan di {warehouseName || "Gudang"}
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

        {/* Mode Selector & Controls Bar */}
        <div className="p-3 bg-slate-800/60 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-1.5 bg-slate-900/90 p-1 rounded-xl border border-slate-700">
            <span className="text-[10px] text-slate-400 font-bold px-2 uppercase tracking-wider">
              Mode:
            </span>
            <button
              onClick={() => setScanMode("AUTO_INCREMENT")}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all flex items-center gap-1 ${
                scanMode === "AUTO_INCREMENT"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Plus className="h-3 w-3" />
              <span>Hitung Cepat (+1 Tiap Scan)</span>
            </button>
            <button
              onClick={() => setScanMode("POPUP_CONFIRM")}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all flex items-center gap-1 ${
                scanMode === "POPUP_CONFIRM"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Package className="h-3 w-3" />
              <span>Konfirmasi Kuantitas</span>
            </button>
            <button
              onClick={() => setScanMode("FIND_ONLY")}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all flex items-center gap-1 ${
                scanMode === "FIND_ONLY"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Search className="h-3 w-3" />
              <span>Sorot Baris SKU</span>
            </button>
          </div>

          {/* Camera Device Selector */}
          {cameras.length > 1 && (
            <div className="flex items-center gap-1.5">
              <SwitchCamera className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={selectedCameraId}
                onChange={(e) => setSelectedCameraId(e.target.value)}
                className="bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-2.5 py-1 focus:ring-1 focus:ring-blue-500"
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
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-md"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Coba Hubungkan Kembali</span>
              </button>
            </div>
          ) : (
            <div className="relative w-full max-w-md aspect-[4/3] rounded-2xl overflow-hidden border-2 border-slate-700 bg-slate-950 flex items-center justify-center shadow-inner">
              {/* HTML5 QR Container */}
              <div id="opname-reader-canvas" className="w-full h-full object-cover" />

              {/* Viewfinder Target Graphic Overlay */}
              <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-6">
                <div className="w-64 h-40 border-2 border-blue-400/80 rounded-xl relative shadow-[0_0_20px_rgba(59,130,246,0.3)]">
                  {/* Corner Accents */}
                  <div className="absolute -top-1 -left-1 w-4 h-4 border-t-2 border-l-2 border-emerald-400"></div>
                  <div className="absolute -top-1 -right-1 w-4 h-4 border-t-2 border-r-2 border-emerald-400"></div>
                  <div className="absolute -bottom-1 -left-1 w-4 h-4 border-b-2 border-l-2 border-emerald-400"></div>
                  <div className="absolute -bottom-1 -right-1 w-4 h-4 border-b-2 border-r-2 border-emerald-400"></div>

                  {/* Red Laser scanline animation */}
                  <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-rose-500 to-transparent shadow-[0_0_8px_#f43f5e] animate-pulse"></div>

                  <div className="absolute bottom-2 inset-x-0 text-center">
                    <span className="text-[10px] bg-slate-950/80 px-2 py-0.5 rounded-md text-slate-300 font-mono">
                      Arahkan Garis Barcode / QR ke Kotak
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Quick Barcode Simulation Buttons for Testing */}
          <div className="mt-3 w-full max-w-md">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
              <span>Uji Coba Cepat (Barcode Sample):</span>
              <span className="text-[10px] text-slate-500 font-mono">Klik untuk scan langsung</span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {items.slice(0, 5).map((it) => (
                <button
                  key={it.productId}
                  onClick={() => handleManualCodeSubmit(it.barcode)}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-mono text-slate-300 whitespace-nowrap transition-colors flex items-center gap-1"
                >
                  <Barcode className="h-3 w-3 text-blue-400" />
                  <span>{it.sku}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Real-time Recognition Feedback Card */}
        <div className="p-4 bg-slate-950 border-t border-slate-800">
          {lastScannedResult ? (
            lastScannedResult.success && lastScannedResult.item ? (
              <div className="p-3 rounded-2xl bg-emerald-950/50 border border-emerald-600/50 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-emerald-600/30 border border-emerald-500/50 text-emerald-400 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white text-sm">
                        {lastScannedResult.item.productName}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-900 text-emerald-200 font-mono font-bold">
                        {lastScannedResult.item.sku}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-3">
                      <span>Barcode: <strong className="text-slate-200 font-mono">{lastScannedResult.item.barcode}</strong></span>
                      <span>Rak: <strong className="text-slate-200 font-mono">{lastScannedResult.item.rackLocation || "-"}</strong></span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 border-t sm:border-t-0 pt-2 sm:pt-0 border-emerald-900/60">
                  <div className="text-right">
                    <div className="text-[10px] text-slate-400">Hasil Hitung Fisik:</div>
                    <div className="font-mono font-bold text-emerald-400 text-sm">
                      {lastScannedResult.item.physicalQty} / {lastScannedResult.item.systemQty} {lastScannedResult.item.unit}
                    </div>
                  </div>

                  {scanMode === "AUTO_INCREMENT" && (
                    <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-emerald-500 text-slate-950 animate-bounce">
                      +1 Unit Bertambah!
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-2xl bg-amber-950/40 border border-amber-600/50 text-xs flex items-center justify-between gap-3 animate-fade-in">
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="h-5 w-5 text-amber-400 shrink-0" />
                  <div>
                    <div className="font-bold text-amber-200">
                      Barcode Dikenali Namun Tidak Ada di Sesi Audit Ini
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      Kode: {lastScannedResult.code} {lastScannedResult.product ? `(${lastScannedResult.product.name})` : ""}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] px-2 py-1 rounded-lg bg-amber-900/60 text-amber-300 font-semibold border border-amber-700">
                  Periksa Filter Kategori
                </span>
              </div>
            )
          ) : (
            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 text-xs text-center text-slate-400 flex items-center justify-center gap-2">
              <Sparkles className="h-4 w-4 text-blue-400 animate-pulse" />
              <span>Kamera siap. Pindai barcode pada kemasan barang untuk memulai verifikasi cepat.</span>
            </div>
          )}
        </div>

        {/* Modal Sub-Counter for Confirmation Mode */}
        {pendingItem && (
          <div className="p-4 bg-slate-900 border-t border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-3 animate-fade-in">
            <div>
              <div className="font-bold text-white text-xs">{pendingItem.productName}</div>
              <div className="text-[11px] text-slate-400">
                Stok Sistem: <strong className="text-white">{pendingItem.systemQty} {pendingItem.unit}</strong>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center border border-slate-700 rounded-xl bg-slate-950 p-1">
                <button
                  onClick={() => setPendingQty(Math.max(0, pendingQty - 1))}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <input
                  type="number"
                  min="0"
                  value={pendingQty}
                  onChange={(e) => setPendingQty(Math.max(0, Number(e.target.value)))}
                  className="w-16 text-center font-mono font-bold bg-transparent text-white text-xs focus:outline-none"
                />
                <button
                  onClick={() => setPendingQty(pendingQty + 1)}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                onClick={() => setPendingQty(pendingItem.systemQty)}
                className="px-2 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-300 border border-slate-700"
              >
                = Sistem ({pendingItem.systemQty})
              </button>

              <button
                onClick={handleSavePending}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md flex items-center gap-1"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Simpan</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
