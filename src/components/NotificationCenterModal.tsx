import React, { useState, useEffect } from "react";
import { useLogistics } from "../context/LogisticsContext";
import {
  NotificationChannel,
  NotificationEventType,
  StockTransfer,
  Warehouse,
  Product,
} from "../types";
import {
  generateTransferMessage,
  generateCriticalStockMessage,
  createWhatsAppShareLink,
  createTelegramShareLink,
  createMailtoLink,
  sendWebhookNotification,
} from "../utils/notificationService";
import {
  Bell,
  Mail,
  MessageSquare,
  Send,
  Share2,
  CheckCircle2,
  AlertTriangle,
  Truck,
  ExternalLink,
  Copy,
  Settings,
  History,
  X,
  Radio,
  Building2,
  User,
  Phone,
  RefreshCw,
  Trash2,
  Globe,
  Check,
} from "lucide-react";

interface NotificationCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: "DISPATCH" | "HISTORY" | "SETTINGS";
  initialEventType?: "CRITICAL_STOCK" | "TRANSFER" | "CUSTOM";
  initialTransfer?: StockTransfer | null;
}

export const NotificationCenterModal: React.FC<NotificationCenterModalProps> = ({
  isOpen,
  onClose,
  initialTab = "DISPATCH",
  initialEventType = "CRITICAL_STOCK",
  initialTransfer = null,
}) => {
  const {
    warehouses,
    products,
    transfers,
    activeWarehouseId,
    notificationLogs,
    notificationSettings,
    updateNotificationSettings,
    addNotificationLog,
    clearNotificationLogs,
  } = useLogistics();

  const [activeSubTab, setActiveSubTab] = useState<"DISPATCH" | "HISTORY" | "SETTINGS">(initialTab);
  const [eventType, setEventType] = useState<"CRITICAL_STOCK" | "TRANSFER" | "CUSTOM">(initialEventType);
  const [selectedChannel, setSelectedChannel] = useState<NotificationChannel>("WHATSAPP");

  // Transfer specific
  const [selectedTransferId, setSelectedTransferId] = useState<string>(
    initialTransfer?.id || transfers[0]?.id || ""
  );

  // Critical Stock specific
  const [targetWarehouseId, setTargetWarehouseId] = useState<string>(
    activeWarehouseId === "ALL" ? "" : activeWarehouseId
  );

  // Custom / Live Message Inputs
  const [customRecipient, setCustomRecipient] = useState<string>("");
  const [messageTitle, setMessageTitle] = useState<string>("");
  const [messageBody, setMessageBody] = useState<string>("");
  const [emailSubject, setEmailSubject] = useState<string>("");

  // Feedback states
  const [copySuccess, setCopySuccess] = useState(false);
  const [webhookSending, setWebhookSending] = useState(false);
  const [webhookResult, setWebhookResult] = useState<{ success: boolean; message: string } | null>(
    null
  );

  // Settings State form
  const [settingsForm, setSettingsForm] = useState(notificationSettings);
  const [settingsSaved, setSettingsSaved] = useState(false);

  // Calculate critical products
  const criticalProductsList = products
    .map((prod) => {
      const totalStock = Object.values(prod.stocks).reduce<number>((s, q) => s + Number(q), 0);
      const currentWhStock = targetWarehouseId
        ? prod.stocks[targetWarehouseId] || 0
        : totalStock;
      const isCritical = currentWhStock <= prod.minStockAlert;
      const deficit = Math.max(0, prod.minStockAlert - currentWhStock + 10);
      return { product: prod, currentStock: currentWhStock, deficit, isCritical };
    })
    .filter((item) => item.isCritical);

  // Synchronize message when selections change
  useEffect(() => {
    if (eventType === "TRANSFER") {
      const trf = transfers.find((t) => t.id === selectedTransferId) || transfers[0];
      if (trf) {
        const srcWh = warehouses.find((w) => w.id === trf.sourceWarehouseId);
        const tgtWh = warehouses.find((w) => w.id === trf.targetWarehouseId);
        const evtStatus =
          trf.status === "DELIVERED_COMPLETED"
            ? "DELIVERED"
            : trf.status === "IN_TRANSIT"
            ? "DISPATCHED"
            : "CREATED";

        const generated = generateTransferMessage(trf, srcWh, tgtWh, evtStatus);
        setMessageTitle(generated.title);
        setMessageBody(generated.text);
        setEmailSubject(generated.emailSubject);

        if (selectedChannel === "WHATSAPP") {
          setCustomRecipient(trf.driverPhone || notificationSettings.defaultWhatsAppNumber);
        } else if (selectedChannel === "EMAIL") {
          setCustomRecipient(notificationSettings.defaultEmailRecipients);
        } else if (selectedChannel === "TELEGRAM") {
          setCustomRecipient(notificationSettings.defaultTelegramChat);
        } else {
          setCustomRecipient(notificationSettings.webhookUrl || "");
        }
      }
    } else if (eventType === "CRITICAL_STOCK") {
      const selectedWh = warehouses.find((w) => w.id === targetWarehouseId);
      const generated = generateCriticalStockMessage(criticalProductsList, selectedWh);
      setMessageTitle(generated.title);
      setMessageBody(generated.text);
      setEmailSubject(generated.emailSubject);

      if (selectedChannel === "WHATSAPP") {
        setCustomRecipient(
          selectedWh?.managerPhone || notificationSettings.defaultWhatsAppNumber
        );
      } else if (selectedChannel === "EMAIL") {
        setCustomRecipient(notificationSettings.defaultEmailRecipients);
      } else if (selectedChannel === "TELEGRAM") {
        setCustomRecipient(notificationSettings.defaultTelegramChat);
      } else {
        setCustomRecipient(notificationSettings.webhookUrl || "");
      }
    } else if (eventType === "CUSTOM") {
      if (!messageTitle) setMessageTitle("Pemberitahuan Khusus Tim Logistik");
      if (!messageBody)
        setMessageBody(
          `*PEMBERITAHUAN LOGISTIK ISLAMICITY*\n--------------------------------------------------\nHarap koordinasikan jadwal bongkar muat barang di gudang utama hari ini.\n\nWaktu: ${new Date().toLocaleString(
            "id-ID"
          )}`
        );
      if (!emailSubject) setEmailSubject("[ISLAMICITY LOGISTICS] Pemberitahuan Khusus Tim Gudang");
    }
  }, [
    eventType,
    selectedTransferId,
    targetWarehouseId,
    selectedChannel,
    transfers,
    warehouses,
    products,
    notificationSettings,
  ]);

  if (!isOpen) return null;

  const handleCopyMessage = () => {
    navigator.clipboard.writeText(messageBody);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2500);
  };

  const handleDispatchNotification = async () => {
    let evtType: NotificationEventType = "CUSTOM_ALERT";
    if (eventType === "TRANSFER") {
      const trf = transfers.find((t) => t.id === selectedTransferId);
      evtType =
        trf?.status === "DELIVERED_COMPLETED"
          ? "TRANSFER_DELIVERED"
          : trf?.status === "IN_TRANSIT"
          ? "TRANSFER_DISPATCHED"
          : "TRANSFER_CREATED";
    } else if (eventType === "CRITICAL_STOCK") {
      evtType = "CRITICAL_STOCK_ALERT";
    }

    if (selectedChannel === "WHATSAPP") {
      const waLink = createWhatsAppShareLink(customRecipient, messageBody);
      window.open(waLink, "_blank", "noopener,noreferrer");

      addNotificationLog({
        channel: "WHATSAPP",
        eventType: evtType,
        title: messageTitle,
        message: messageBody,
        recipient: customRecipient || "WhatsApp Umum",
        status: "SENT",
        directLink: waLink,
      });
    } else if (selectedChannel === "EMAIL") {
      const mailtoLink = createMailtoLink(
        customRecipient || notificationSettings.defaultEmailRecipients,
        emailSubject,
        messageBody
      );
      window.location.href = mailtoLink;

      addNotificationLog({
        channel: "EMAIL",
        eventType: evtType,
        title: emailSubject,
        message: messageBody,
        recipient: customRecipient || notificationSettings.defaultEmailRecipients,
        status: "SENT",
        directLink: mailtoLink,
      });
    } else if (selectedChannel === "TELEGRAM") {
      const tgLink = createTelegramShareLink(messageBody, customRecipient);
      window.open(tgLink, "_blank", "noopener,noreferrer");

      addNotificationLog({
        channel: "TELEGRAM",
        eventType: evtType,
        title: messageTitle,
        message: messageBody,
        recipient: customRecipient || notificationSettings.defaultTelegramChat,
        status: "SENT",
        directLink: tgLink,
      });
    } else if (selectedChannel === "WEBHOOK") {
      const webhookUrl = customRecipient || notificationSettings.webhookUrl;
      if (!webhookUrl) {
        setWebhookResult({ success: false, message: "Masukkan Webhook URL tujuan." });
        return;
      }

      setWebhookSending(true);
      setWebhookResult(null);

      const res = await sendWebhookNotification(webhookUrl, {
        eventType: evtType,
        title: messageTitle,
        message: messageBody,
        timestamp: new Date().toISOString(),
        meta: {
          emailSubject,
          recipient: customRecipient,
        },
      });

      setWebhookSending(false);
      setWebhookResult(res);

      addNotificationLog({
        channel: "WEBHOOK",
        eventType: evtType,
        title: messageTitle,
        message: messageBody,
        recipient: webhookUrl,
        status: res.success ? "SENT" : "FAILED",
      });
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateNotificationSettings(settingsForm);
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 3000);
  };

  const currentTransferObj = transfers.find((t) => t.id === selectedTransferId);
  const currentTransferSrcWh = warehouses.find((w) => w.id === currentTransferObj?.sourceWarehouseId);
  const currentTransferTgtWh = warehouses.find((w) => w.id === currentTransferObj?.targetWarehouseId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-4xl w-full p-4 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-start justify-between pb-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md">
              <Share2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-bold text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
                Pusat Notifikasi & Integrasi Alert Eksternal
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-300 dark:border-emerald-800">
                  WA • Email • TG • Webhook
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Kirimkan notifikasi mutasi transfer antar-gudang dan peringatan stok kritis otomatis langsung ke gawai tim & mitra.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* SubTab Navigation */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => setActiveSubTab("DISPATCH")}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeSubTab === "DISPATCH"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <Send className="h-3.5 w-3.5" />
              <span>Kirim Alert Cepat</span>
            </button>

            <button
              onClick={() => setActiveSubTab("HISTORY")}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeSubTab === "HISTORY"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>Riwayat Pengiriman</span>
              {notificationLogs.length > 0 && (
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                  {notificationLogs.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveSubTab("SETTINGS")}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeSubTab === "SETTINGS"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Pengaturan Saluran</span>
            </button>
          </div>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {activeSubTab === "DISPATCH" && (
            <div className="space-y-4">
              {/* Event Type Selector */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 block">
                  1. Pilih Jenis Kejadian / Pemicu Alert (Event Trigger)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setEventType("CRITICAL_STOCK")}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs text-left transition-all ${
                      eventType === "CRITICAL_STOCK"
                        ? "bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-700 dark:text-rose-300 font-bold ring-2 ring-rose-500/20"
                        : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300"
                    }`}
                  >
                    <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0" />
                    <div>
                      <div className="font-bold">Stok Menipis / Kritis</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                        {criticalProductsList.length} SKU butuh restock
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEventType("TRANSFER")}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs text-left transition-all ${
                      eventType === "TRANSFER"
                        ? "bg-amber-50 dark:bg-amber-950/40 border-amber-500 text-amber-800 dark:text-amber-300 font-bold ring-2 ring-amber-500/20"
                        : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300"
                    }`}
                  >
                    <Truck className="h-4 w-4 text-amber-500 shrink-0" />
                    <div>
                      <div className="font-bold">Transfer Antar-Gudang</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                        Surat Jalan & Berangkat
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEventType("CUSTOM")}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs text-left transition-all ${
                      eventType === "CUSTOM"
                        ? "bg-blue-50 dark:bg-blue-950/40 border-blue-500 text-blue-800 dark:text-blue-300 font-bold ring-2 ring-blue-500/20"
                        : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300"
                    }`}
                  >
                    <MessageSquare className="h-4 w-4 text-blue-500 shrink-0" />
                    <div>
                      <div className="font-bold">Broadcast Logistik Kustom</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                        Pengumuman tim bebas
                      </div>
                    </div>
                  </button>
                </div>

                {/* Sub-selectors depending on Event */}
                {eventType === "TRANSFER" && (
                  <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center gap-2 text-xs">
                    <span className="text-slate-600 dark:text-slate-400 font-medium shrink-0">
                      Pilih Surat Jalan Transfer:
                    </span>
                    <select
                      value={selectedTransferId}
                      onChange={(e) => setSelectedTransferId(e.target.value)}
                      className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 flex-1 w-full sm:w-auto"
                    >
                      {transfers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.suratJalanNumber} ({t.status}) • Driver: {t.driverName} • {t.items.length} Barang
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {eventType === "CRITICAL_STOCK" && (
                  <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center gap-2 text-xs">
                    <span className="text-slate-600 dark:text-slate-400 font-medium shrink-0">
                      Filter Fasilitas Gudang:
                    </span>
                    <select
                      value={targetWarehouseId}
                      onChange={(e) => setTargetWarehouseId(e.target.value)}
                      className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-rose-500"
                    >
                      <option value="">Semua Fasilitas (Konsolidasi Multi-Gudang)</option>
                      {warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({w.city})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Channel Selector */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 block">
                  2. Pilih Saluran Notifikasi Eksternal (Dispatch Channel)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedChannel("WHATSAPP")}
                    className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                      selectedChannel === "WHATSAPP"
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-md ring-2 ring-emerald-500/20"
                        : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300"
                    }`}
                  >
                    <MessageSquare className="h-4 w-4 text-emerald-400" />
                    <span>WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedChannel("EMAIL")}
                    className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                      selectedChannel === "EMAIL"
                        ? "bg-blue-600 text-white border-blue-600 shadow-md ring-2 ring-blue-500/20"
                        : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300"
                    }`}
                  >
                    <Mail className="h-4 w-4 text-blue-400" />
                    <span>Email Alert</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedChannel("TELEGRAM")}
                    className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                      selectedChannel === "TELEGRAM"
                        ? "bg-sky-600 text-white border-sky-600 shadow-md ring-2 ring-sky-500/20"
                        : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300"
                    }`}
                  >
                    <Send className="h-4 w-4 text-sky-300" />
                    <span>Telegram</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedChannel("WEBHOOK")}
                    className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                      selectedChannel === "WEBHOOK"
                        ? "bg-purple-600 text-white border-purple-600 shadow-md ring-2 ring-purple-500/20"
                        : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300"
                    }`}
                  >
                    <Globe className="h-4 w-4 text-purple-400" />
                    <span>Webhook JSON</span>
                  </button>
                </div>
              </div>

              {/* Recipient Target & Quick Presets */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-emerald-500" />
                    <span>
                      {selectedChannel === "WHATSAPP"
                        ? "Nomor WhatsApp Penerima (Contoh: 081233445566 atau 6281233445566):"
                        : selectedChannel === "EMAIL"
                        ? "Alamat Email Penerima (bisa lebih dari satu, pisahkan koma):"
                        : selectedChannel === "TELEGRAM"
                        ? "Username / Grup Telegram (Contoh: @islamicity_logistik_hub):"
                        : "Webhook Destination URL (POST endpoint):"}
                    </span>
                  </label>

                  {/* Presets */}
                  <div className="flex items-center gap-1 text-[10px]">
                    <span className="text-slate-400">Pilih Cepat:</span>
                    {eventType === "TRANSFER" && currentTransferObj && (
                      <>
                        <button
                          type="button"
                          onClick={() => setCustomRecipient(currentTransferObj.driverPhone)}
                          className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 font-semibold hover:underline"
                        >
                          Sopir ({currentTransferObj.driverName})
                        </button>
                        {currentTransferTgtWh && (
                          <button
                            type="button"
                            onClick={() =>
                              setCustomRecipient(
                                selectedChannel === "EMAIL"
                                  ? "manager.bandung@islamicity.org"
                                  : currentTransferTgtWh.managerPhone
                              )
                            }
                            className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-semibold hover:underline"
                          >
                            PIC {currentTransferTgtWh.name}
                          </button>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setCustomRecipient(
                          selectedChannel === "EMAIL"
                            ? notificationSettings.defaultEmailRecipients
                            : selectedChannel === "WHATSAPP"
                            ? notificationSettings.defaultWhatsAppNumber
                            : selectedChannel === "TELEGRAM"
                            ? notificationSettings.defaultTelegramChat
                            : notificationSettings.webhookUrl || ""
                        )
                      }
                      className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold hover:underline"
                    >
                      Default Pengaturan
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={customRecipient}
                  onChange={(e) => setCustomRecipient(e.target.value)}
                  placeholder={
                    selectedChannel === "WHATSAPP"
                      ? "Contoh: 0812-3344-5566"
                      : selectedChannel === "EMAIL"
                      ? "Contoh: masjid1.islamicity@gmail.com, logistik@islamicity.org"
                      : selectedChannel === "TELEGRAM"
                      ? "Contoh: @islamicity_logistik_hub"
                      : "https://your-server.com/api/webhooks/logistics"
                  }
                  className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              {/* Email Subject if Email Channel */}
              {selectedChannel === "EMAIL" && (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Subjek Email (Subject Line):
                  </label>
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              )}

              {/* Message Content Preview Box */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Pratinjau Isi Pesan (Message Body):
                  </label>
                  <button
                    type="button"
                    onClick={handleCopyMessage}
                    className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 font-semibold"
                  >
                    {copySuccess ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        <span className="text-emerald-600 dark:text-emerald-400">Tersalin!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Salin Pesan</span>
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  rows={8}
                  value={messageBody}
                  onChange={(e) => setMessageBody(e.target.value)}
                  className="w-full bg-slate-900 text-slate-100 font-mono text-xs p-3 rounded-xl border border-slate-700 focus:ring-2 focus:ring-emerald-500 focus:outline-none leading-relaxed"
                />
              </div>

              {/* Webhook Result Banner if Webhook */}
              {webhookResult && (
                <div
                  className={`p-3 rounded-xl text-xs flex items-start gap-2 ${
                    webhookResult.success
                      ? "bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
                      : "bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200"
                  }`}
                >
                  {webhookResult.success ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <span className="font-bold">
                      {webhookResult.success ? "Pengiriman Berhasil: " : "Pengiriman Gagal: "}
                    </span>
                    {webhookResult.message}
                  </div>
                </div>
              )}

              {/* Big Action Button */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {selectedChannel === "WHATSAPP" && "Pesan akan dibuka langsung di WhatsApp Web / Aplikasi seluler dengan format siap kirim."}
                  {selectedChannel === "EMAIL" && "Klien email default Anda akan otomatis dibuka dengan subjek dan body terisi."}
                  {selectedChannel === "TELEGRAM" && "Membuka dialog share resmi Telegram."}
                  {selectedChannel === "WEBHOOK" && "Payload JSON terstruktur akan dikirim via HTTP POST."}
                </span>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 sm:flex-none px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    Tutup
                  </button>

                  <button
                    type="button"
                    onClick={handleDispatchNotification}
                    disabled={webhookSending}
                    className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2 rounded-xl text-white text-xs font-bold shadow-lg transition-all active:scale-95 disabled:opacity-50 ${
                      selectedChannel === "WHATSAPP"
                        ? "bg-emerald-600 hover:bg-emerald-500 ring-2 ring-emerald-500/20"
                        : selectedChannel === "EMAIL"
                        ? "bg-blue-600 hover:bg-blue-500 ring-2 ring-blue-500/20"
                        : selectedChannel === "TELEGRAM"
                        ? "bg-sky-600 hover:bg-sky-500 ring-2 ring-sky-500/20"
                        : "bg-purple-600 hover:bg-purple-500 ring-2 ring-purple-500/20"
                    }`}
                  >
                    {webhookSending ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        <span>Mengirim Webhook...</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        <span>
                          {selectedChannel === "WHATSAPP" && "Kirim via WhatsApp (wa.me)"}
                          {selectedChannel === "EMAIL" && "Kirim via Email Client (mailto)"}
                          {selectedChannel === "TELEGRAM" && "Buka di Telegram"}
                          {selectedChannel === "WEBHOOK" && "Kirim Webhook Sekarang"}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeSubTab === "HISTORY" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Daftar Notifikasi yang Pernah Dikirim ({notificationLogs.length} Entri):
                </span>
                {notificationLogs.length > 0 && (
                  <button
                    type="button"
                    onClick={clearNotificationLogs}
                    className="flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Hapus Riwayat</span>
                  </button>
                )}
              </div>

              {notificationLogs.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-xs">
                  Belum ada catatan pengiriman alert. Gunakan tab 'Kirim Alert Cepat' untuk membagikan info ke tim.
                </div>
              ) : (
                <div className="space-y-2">
                  {notificationLogs.map((log) => {
                    const isWa = log.channel === "WHATSAPP";
                    const isEmail = log.channel === "EMAIL";
                    const isTg = log.channel === "TELEGRAM";
                    const isWebhook = log.channel === "WEBHOOK";

                    return (
                      <div
                        key={log.id}
                        className="bg-white dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-xl p-3.5 shadow-sm space-y-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                isWa
                                  ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800"
                                  : isEmail
                                  ? "bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800"
                                  : isTg
                                  ? "bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 border border-sky-300 dark:border-sky-800"
                                  : "bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-800"
                              }`}
                            >
                              {log.channel}
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {log.title}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 text-[11px] text-slate-400">
                            <span>{log.timestamp}</span>
                            <span className="text-emerald-500 font-semibold flex items-center gap-0.5">
                              <CheckCircle2 className="h-3 w-3" />
                              {log.status}
                            </span>
                          </div>
                        </div>

                        <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/60 p-2 rounded-lg font-mono line-clamp-2">
                          {log.message}
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                          <span>Penerima: <strong className="text-slate-800 dark:text-slate-200">{log.recipient}</strong></span>
                          {log.directLink && (
                            <a
                              href={log.directLink}
                              target="_blank"
                              rel="noreferrer"
                              className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline flex items-center gap-1"
                            >
                              <span>Buka Tautan</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeSubTab === "SETTINGS" && (
            <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-3">
                <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Bell className="h-4 w-4 text-emerald-500" />
                  <span>Pemicu Alert Otomatis (Automated Triggers)</span>
                </h4>

                <div className="space-y-2">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsForm.autoAlertOnTransferDispatch}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          autoAlertOnTransferDispatch: e.target.checked,
                        })
                      }
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                    />
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        Catat Notifikasi Otomatis Saat Transfer Diberangkatkan (IN-TRANSIT)
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Otomatis membuat log riwayat dan menyiapkan link WhatsApp untuk sopir saat tombol 'Kirim & Potong Stok Asal' ditekan.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsForm.autoAlertOnCriticalStock}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          autoAlertOnCriticalStock: e.target.checked,
                        })
                      }
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                    />
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        Peringatan Otomatis Ambang Batas Stok Kritis (Buffer Stock Alert)
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Menampilkan badge peringatan merah di header dan banner konsolidasi saat barang berada di bawah minStockAlert.
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-3">
                <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Share2 className="h-4 w-4 text-blue-500" />
                  <span>Daftar Kontak & Saluran Default</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                      Email Tujuan Default (Pisahkan Koma):
                    </label>
                    <input
                      type="text"
                      value={settingsForm.defaultEmailRecipients}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, defaultEmailRecipients: e.target.value })
                      }
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                      placeholder="masjid1.islamicity@gmail.com, logistik@islamicity.org"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                      Nomor WhatsApp Koordinator / Hotline:
                    </label>
                    <input
                      type="text"
                      value={settingsForm.defaultWhatsAppNumber}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, defaultWhatsAppNumber: e.target.value })
                      }
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                      placeholder="0812-3344-5566"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                      Username / Grup Telegram:
                    </label>
                    <input
                      type="text"
                      value={settingsForm.defaultTelegramChat}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, defaultTelegramChat: e.target.value })
                      }
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                      placeholder="@islamicity_logistik_hub"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                      Webhook URL (Slack / Discord / Custom ERP):
                    </label>
                    <input
                      type="text"
                      value={settingsForm.webhookUrl || ""}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, webhookUrl: e.target.value })
                      }
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                      placeholder="https://hooks.slack.com/services/..."
                    />
                  </div>
                </div>
              </div>

              {settingsSaved && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  <span>Pengaturan notifikasi berhasil disimpan dan diaktifkan.</span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-5 py-2 rounded-xl shadow-md transition-all text-xs"
                >
                  Simpan Pengaturan
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
