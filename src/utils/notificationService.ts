import {
  StockTransfer,
  Warehouse,
  Product,
  NotificationChannel,
  NotificationEventType,
  NotificationLog,
} from "../types";
import { formatNumber, formatCurrency } from "./formatters";

/**
 * Format Indonesian Phone Number for WhatsApp (e.g. 0812... -> 62812...)
 */
export function formatPhoneNumberForWA(phone: string): string {
  let cleaned = phone.replace(/[^0-9]/g, "");
  if (cleaned.startsWith("0")) {
    cleaned = "62" + cleaned.slice(1);
  } else if (cleaned.startsWith("8")) {
    cleaned = "62" + cleaned;
  }
  return cleaned;
}

/**
 * Generate structured notification text for Inter-Warehouse Transfer
 */
export function generateTransferMessage(
  transfer: StockTransfer,
  sourceWh?: Warehouse,
  targetWh?: Warehouse,
  eventType: "CREATED" | "DISPATCHED" | "DELIVERED" = "DISPATCHED"
): { title: string; text: string; emailSubject: string } {
  const isDispatched = eventType === "DISPATCHED";
  const isDelivered = eventType === "DELIVERED";
  const isCreated = eventType === "CREATED";

  const statusLabel = isDelivered
    ? "✅ TELAH DITERIMA & SELESAI"
    : isDispatched
    ? "🚚 SEDANG DIKIRIM (IN-TRANSIT)"
    : "📝 DRAFT SURAT JALAN DISIAPKAN";

  const title = isDelivered
    ? `Penerimaan Transfer ${transfer.suratJalanNumber}`
    : isDispatched
    ? `Pengiriman Transfer ${transfer.suratJalanNumber}`
    : `Pengajuan Transfer ${transfer.suratJalanNumber}`;

  const emailSubject = `[ISLAMICITY LOGISTICS ALERT] ${statusLabel} - ${transfer.suratJalanNumber} (${sourceWh?.name || "Asal"} -> ${targetWh?.name || "Tujuan"})`;

  const totalQty = transfer.items.reduce(
    (sum, it) => sum + (isDelivered ? it.qtyReceived : isDispatched ? it.qtyDispatched : it.qtyRequested),
    0
  );

  const itemsList = transfer.items
    .map(
      (it, idx) =>
        `${idx + 1}. *${it.productName}* (${it.sku})\n   📦 Jumlah: ${
          isDelivered ? it.qtyReceived : isDispatched ? it.qtyDispatched : it.qtyRequested
        } ${it.unit}${it.notes ? ` (Catatan: ${it.notes})` : ""}`
    )
    .join("\n");

  const messageText = `*ISLAMICITY LOGISTICS HUB - PEMBERITAHUAN TRANSFER BARANG*
--------------------------------------------------
*Status:* ${statusLabel}
*No. Surat Jalan (DO):* ${transfer.suratJalanNumber}
*No. Referensi:* ${transfer.transferNumber}
*Waktu:* ${new Date().toLocaleString("id-ID")}

📍 *Rute Pengiriman:*
• *Gudang Asal:* ${sourceWh?.name || "Gudang Asal"} (${sourceWh?.city || "-"})
• *Gudang Tujuan:* ${targetWh?.name || "Gudang Tujuan"} (${targetWh?.city || "-"})
• *PIC Penerima:* ${targetWh?.managerName || "-"} (Telp: ${targetWh?.managerPhone || "-"})

🚛 *Informasi Armada & Driver:*
• *Sopir:* ${transfer.driverName}
• *Kontak Sopir:* ${transfer.driverPhone}
• *Kendaraan:* ${transfer.vehicleType} (${transfer.vehiclePlate})

📋 *Daftar Muatan Barang (${transfer.items.length} SKU - Total ${totalQty} Unit):*
${itemsList}

${transfer.notes ? `💬 *Catatan Pengiriman:* ${transfer.notes}\n` : ""}
${transfer.aiOptimizationTips ? `💡 *SOP/Tips Logistik:* ${transfer.aiOptimizationTips}\n` : ""}
--------------------------------------------------
_Pesan ini dikirim otomatis oleh Sistem ERP & WMS Islamicity Logistics Hub._`;

  return { title, text: messageText, emailSubject };
}

/**
 * Generate structured notification text for Critical / Low Stock Alert
 */
export function generateCriticalStockMessage(
  criticalItems: Array<{
    product: Product;
    currentStock: number;
    deficit: number;
  }>,
  warehouse?: Warehouse | null
): { title: string; text: string; emailSubject: string } {
  const whName = warehouse ? warehouse.name : "Konsolidasi Multi-Gudang";
  const title = `⚠️ Peringatan Stok Menipis/Kritis (${criticalItems.length} SKU) - ${whName}`;
  const emailSubject = `[URGENT RESTOCK ALERT] Stok Kritis ${criticalItems.length} SKU di ${whName}`;

  const itemsList = criticalItems
    .map((item, idx) => {
      const isZero = item.currentStock === 0;
      const statusIcon = isZero ? "🚨 HABIS (0)" : "⚠️ KRITIS";
      return `${idx + 1}. *${item.product.name}* [${item.product.sku}]
   Status: ${statusIcon}
   Sisa Stok Saat Ini: *${item.currentStock} ${item.product.unit}*
   Batas Minimum: ${item.product.minStockAlert} ${item.product.unit}
   Estimasi Kebutuhan Restock: +${item.deficit} ${item.product.unit}`;
    })
    .join("\n\n");

  const messageText = `*ISLAMICITY LOGISTICS HUB - PERINGATAN STOK KRITIS*
--------------------------------------------------
🚨 *Perhatian:* Ditemukan ${criticalItems.length} barang dengan kuantitas stok di bawah batas aman (Buffer Stock Threshold).
🏛️ *Fasilitas:* ${whName}
📅 *Waktu Audit:* ${new Date().toLocaleString("id-ID")}

📋 *Rincian Barang Butuh Restock Segera:*
${itemsList}

⚡ *Rekomendasi Tindakan Cepat:*
1. Ajukan Purchase Order (PO) / Permohonan Donasi Segera.
2. Lakukan Transfer Antar-Gudang dari hub surplus terdekat.
3. Informasikan kepada Divisi Pengadaan & Distribusi Zakat/Pangan.

--------------------------------------------------
_Akses Dashboard ERP Islamicity untuk eksekusi mutasi atau restock cepat._`;

  return { title, text: messageText, emailSubject };
}

/**
 * Construct WhatsApp Direct Link
 */
export function createWhatsAppShareLink(phone: string, message: string): string {
  const formattedPhone = formatPhoneNumberForWA(phone);
  const encodedText = encodeURIComponent(message);
  if (formattedPhone) {
    return `https://wa.me/${formattedPhone}?text=${encodedText}`;
  }
  return `https://wa.me/?text=${encodedText}`;
}

/**
 * Construct Telegram Share Link
 */
export function createTelegramShareLink(message: string, usernameOrChat?: string): string {
  const encodedText = encodeURIComponent(message);
  if (usernameOrChat && usernameOrChat.startsWith("@")) {
    const cleanUser = usernameOrChat.replace("@", "");
    return `https://t.me/${cleanUser}?text=${encodedText}`;
  }
  return `https://t.me/share/url?url=${encodeURIComponent(
    window.location.origin
  )}&text=${encodedText}`;
}

/**
 * Construct Mailto Link
 */
export function createMailtoLink(to: string, subject: string, body: string): string {
  const encodedSubject = encodeURIComponent(subject);
  const encodedBody = encodeURIComponent(body);
  return `mailto:${encodeURIComponent(to)}?subject=${encodedSubject}&body=${encodedBody}`;
}

/**
 * Send Webhook Notification to an external endpoint (Slack, Discord, Custom ERP, etc.)
 */
export async function sendWebhookNotification(
  webhookUrl: string,
  payload: {
    eventType: NotificationEventType;
    title: string;
    message: string;
    timestamp: string;
    meta?: Record<string, any>;
  }
): Promise<{ success: boolean; message: string; responseData?: any }> {
  try {
    const response = await fetch("/api/notifications/send-webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        webhookUrl,
        payload,
      }),
    });

    const data = await response.json();
    if (response.ok && data.success) {
      return { success: true, message: data.message || "Webhook berhasil dikirim." };
    }
    return {
      success: false,
      message: data.error || "Gagal mengirim webhook ke endpoint target.",
    };
  } catch (error: any) {
    return {
      success: false,
      message: error.message || "Terjadi kesalahan jaringan saat memanggil webhook.",
    };
  }
}
