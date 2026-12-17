import JsBarcode from "jsbarcode";
import QRCode from "qrcode";
import { Product, StockOpnameItem } from "../types";

export type BarcodeType = "CODE128" | "EAN13" | "QR_CODE" | "HYBRID";
export type LabelPresetSize = "THERMAL_50x30" | "THERMAL_70x40" | "PALLET_100x60" | "A4_GRID_10" | "A4_GRID_21" | "A4_GRID_40";

export interface LabelConfig {
  barcodeType: BarcodeType;
  presetSize: LabelPresetSize;
  copiesPerItem: number;
  useStockQtyAsCopies: boolean;
  showBrand: boolean;
  showSku: boolean;
  showBarcodeText: boolean;
  showProductName: boolean;
  showCategory: boolean;
  showUnit: boolean;
  showRack: boolean;
  showHalalBadge: boolean;
  showBatchExp: boolean;
  qrPayloadType: "SKU_ONLY" | "BARCODE_ONLY" | "FULL_JSON";
  customSubtext: string;
}

export const DEFAULT_LABEL_CONFIG: LabelConfig = {
  barcodeType: "HYBRID",
  presetSize: "THERMAL_70x40",
  copiesPerItem: 1,
  useStockQtyAsCopies: false,
  showBrand: true,
  showSku: true,
  showBarcodeText: true,
  showProductName: true,
  showCategory: true,
  showUnit: true,
  showRack: true,
  showHalalBadge: true,
  showBatchExp: true,
  qrPayloadType: "SKU_ONLY",
  customSubtext: "ISLAMICITY LOGISTICS HUB",
};

/**
 * Generate QR Code Data URL with customizable options
 */
export async function generateQRCodeDataUrl(
  text: string,
  options?: {
    width?: number;
    margin?: number;
    colorDark?: string;
    colorLight?: string;
  }
): Promise<string> {
  try {
    const dataUrl = await QRCode.toDataURL(text, {
      width: options?.width || 180,
      margin: options?.margin ?? 1,
      color: {
        dark: options?.colorDark || "#0f172a",
        light: options?.colorLight || "#ffffff",
      },
      errorCorrectionLevel: "M",
    });
    return dataUrl;
  } catch (err) {
    console.error("Failed to generate QR Code:", err);
    return "";
  }
}

/**
 * Render Barcode into an SVG element
 */
export function renderBarcodeSvg(
  element: SVGElement,
  value: string,
  type: BarcodeType = "CODE128",
  options?: {
    width?: number;
    height?: number;
    displayValue?: boolean;
    fontSize?: number;
  }
): boolean {
  if (!element || !value) return false;

  try {
    // Sanitize value for EAN13 if needed
    let format = "CODE128";
    let formattedValue = value;

    if (type === "EAN13") {
      // EAN13 requires exactly 12 or 13 digits
      const digitsOnly = value.replace(/\D/g, "");
      if (digitsOnly.length === 12 || digitsOnly.length === 13) {
        format = "EAN13";
        formattedValue = digitsOnly;
      } else {
        // Fallback to CODE128 if invalid EAN
        format = "CODE128";
      }
    }

    JsBarcode(element, formattedValue, {
      format: format,
      width: options?.width || 1.8,
      height: options?.height || 42,
      displayValue: options?.displayValue ?? false,
      fontSize: options?.fontSize || 12,
      font: "monospace",
      textAlign: "center",
      textPosition: "bottom",
      textMargin: 2,
      lineColor: "#0f172a",
      background: "transparent",
      margin: 2,
    });
    return true;
  } catch (err) {
    console.warn(`JsBarcode fallback to CODE128 for ${value}:`, err);
    try {
      JsBarcode(element, value, {
        format: "CODE128",
        width: options?.width || 1.5,
        height: options?.height || 36,
        displayValue: options?.displayValue ?? false,
        lineColor: "#0f172a",
        background: "transparent",
        margin: 2,
      });
      return true;
    } catch (e2) {
      console.error("Barcode generation failed completely:", e2);
      return false;
    }
  }
}

/**
 * Generate QR code payload based on user selection
 */
export function buildQrPayload(product: Product, payloadType: "SKU_ONLY" | "BARCODE_ONLY" | "FULL_JSON"): string {
  if (payloadType === "SKU_ONLY") {
    return product.sku;
  }
  if (payloadType === "BARCODE_ONLY") {
    return product.barcode || product.sku;
  }
  return JSON.stringify({
    app: "ISLAMICITY_LOGISTICS",
    id: product.id,
    sku: product.sku,
    barcode: product.barcode,
    name: product.name,
    unit: product.unit,
    rack: product.defaultRack || "",
    batch: product.batchNumber || "",
  });
}
