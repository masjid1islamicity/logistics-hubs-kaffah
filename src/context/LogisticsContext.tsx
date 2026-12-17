import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import {
  Warehouse,
  Product,
  StockTransfer,
  StockOpnameSession,
  StockMovementLog,
  StockOpnameItem,
  TransferItem,
  NotificationLog,
  NotificationSettings,
  AuditScheduleRule,
  NotificationChannel,
  Supplier,
  PurchaseOrder,
  PurchaseOrderStatus,
  SDGGoalId,
  SDGInitiative,
  SDGTargetConfig,
} from "../types";
import {
  INITIAL_WAREHOUSES,
  INITIAL_PRODUCTS,
  INITIAL_TRANSFERS,
  INITIAL_OPNAME_SESSIONS,
  INITIAL_MOVEMENT_LOGS,
  INITIAL_SUPPLIERS,
  INITIAL_PURCHASE_ORDERS,
  INITIAL_SDG_INITIATIVES,
  INITIAL_SDG_TARGETS,
} from "../data/initialData";
import {
  INITIAL_AUDIT_SCHEDULE_RULES,
  calculateNextScheduledDate,
  evaluateWarehouseAuditHealth,
} from "../services/auditScheduleService";

interface LogisticsContextType {
  warehouses: Warehouse[];
  products: Product[];
  transfers: StockTransfer[];
  opnames: StockOpnameSession[];
  logs: StockMovementLog[];
  movementLogs: StockMovementLog[];
  notificationLogs: NotificationLog[];
  notificationSettings: NotificationSettings;
  auditScheduleRules: AuditScheduleRule[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  sdgInitiatives: SDGInitiative[];
  sdgTargets: SDGTargetConfig[];
  activeWarehouseId: string; // 'ALL' or specific warehouse id
  setActiveWarehouseId: (id: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;

  // Supplier & Vendor Actions
  addSupplier: (sup: Omit<Supplier, "id" | "createdAt" | "totalOrdersCompleted" | "totalOrderValue">) => Supplier;
  updateSupplier: (id: string, sup: Partial<Supplier>) => void;
  deleteSupplier: (id: string) => void;

  // Purchase Order Actions
  createPurchaseOrder: (
    po: Omit<PurchaseOrder, "id" | "poNumber" | "status" | "orderDate" | "actualDeliveryDate" | "actualLeadTimeDays" | "leadTimeStatus" | "delayDays">
  ) => PurchaseOrder;
  updatePurchaseOrder: (id: string, po: Partial<PurchaseOrder>) => void;
  updatePurchaseOrderStatus: (id: string, status: PurchaseOrderStatus, notes?: string) => void;
  receivePurchaseOrder: (
    poId: string,
    receivedItems: { productId: string; receivedQty: number }[],
    receiverName?: string
  ) => void;
  cancelPurchaseOrder: (id: string, reason?: string) => void;
  deletePurchaseOrder: (id: string) => void;

  // Notification Actions
  updateNotificationSettings: (settings: Partial<NotificationSettings>) => void;
  addNotificationLog: (log: Omit<NotificationLog, "id" | "timestamp">) => NotificationLog;
  clearNotificationLogs: () => void;

  // Warehouse Actions
  addWarehouse: (wh: Omit<Warehouse, "id">) => void;
  updateWarehouse: (id: string, wh: Partial<Warehouse>) => void;
  deleteWarehouse: (id: string) => void;

  // Product Actions
  addProduct: (product: Omit<Product, "id">) => void;
  updateProduct: (id: string, product: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  adjustProductStock: (
    productId: string,
    warehouseId: string,
    delta: number,
    type: StockMovementLog["type"],
    referenceNumber: string,
    notes?: string,
    operatorName?: string
  ) => void;

  // Transfer Actions
  createTransfer: (
    transfer: Omit<StockTransfer, "id" | "transferNumber" | "suratJalanNumber" | "status" | "requestDate">
  ) => StockTransfer;
  dispatchTransfer: (transferId: string, operatorName?: string) => void;
  receiveTransfer: (transferId: string, receivedItems: TransferItem[], receiverName?: string) => void;
  cancelTransfer: (transferId: string) => void;

  // Stock Opname Actions
  createOpnameSession: (
    warehouseId: string,
    title: string,
    auditorName: string,
    categoryFilter?: string
  ) => StockOpnameSession;
  updateOpnameItemCount: (
    sessionId: string,
    productId: string,
    physicalQty: number,
    physicalCondition?: StockOpnameItem["physicalCondition"],
    reason?: StockOpnameItem["reason"],
    notes?: string
  ) => void;
  saveOpnameAIAnalysis: (sessionId: string, aiAnalysis: string) => void;
  approveAndAdjustOpname: (sessionId: string, approverName?: string) => void;
  deleteOpnameSession: (sessionId: string) => void;

  // Audit Schedule & Auto-Inspection Actions
  addAuditScheduleRule: (rule: Omit<AuditScheduleRule, "id" | "createdAt">) => AuditScheduleRule;
  updateAuditScheduleRule: (id: string, rule: Partial<AuditScheduleRule>) => void;
  deleteAuditScheduleRule: (id: string) => void;
  toggleAuditScheduleRule: (id: string) => void;
  triggerAuditFromScheduleOrFlag: (
    warehouseId: string,
    ruleId?: string,
    auditorName?: string,
    categoryFilter?: string
  ) => StockOpnameSession;
  sendAuditReminder: (warehouseId: string, channel?: NotificationChannel) => NotificationLog | null;

  // SDGs & Sustainability Actions
  addSdgInitiative: (initiative: Omit<SDGInitiative, "id">) => SDGInitiative;
  updateSdgInitiative: (id: string, updates: Partial<SDGInitiative>) => void;
  deleteSdgInitiative: (id: string) => void;
  updateSdgTarget: (goalId: SDGGoalId, targetScore: number) => void;

  // Import / Export & Reset
  exportDatabase: () => void;
  importDatabase: (jsonData: string) => boolean;
  resetToDefault: () => void;
}

const STORAGE_KEYS = {
  WAREHOUSES: "isl_logistics_warehouses_v1",
  PRODUCTS: "isl_logistics_products_v1",
  TRANSFERS: "isl_logistics_transfers_v1",
  OPNAMES: "isl_logistics_opnames_v1",
  LOGS: "isl_logistics_logs_v1",
  ACTIVE_WH: "isl_logistics_active_wh_v1",
  NOTIFICATIONS: "isl_logistics_notifications_v1",
  NOTIF_SETTINGS: "isl_logistics_notif_settings_v1",
  AUDIT_RULES: "isl_logistics_audit_rules_v1",
  SUPPLIERS: "isl_logistics_suppliers_v1",
  PURCHASE_ORDERS: "isl_logistics_purchase_orders_v1",
  SDG_INITIATIVES: "isl_logistics_sdg_initiatives_v1",
  SDG_TARGETS: "isl_logistics_sdg_targets_v1",
};

const INITIAL_NOTIFICATION_LOGS: NotificationLog[] = [
  {
    id: "notif-1",
    timestamp: "22/08/2026 12:45:10",
    channel: "WHATSAPP",
    eventType: "TRANSFER_DISPATCHED",
    title: "Pengiriman Transfer SJ/ISL/VIII/2026/001",
    message:
      "Barang telah diberangkatkan dari Gudang Pusat Cilandak menuju Hub Amanah Bandung dengan armada Truk Box (B 9210 KZA).",
    recipient: "0812-3344-5566 (Driver Bang Ahmad)",
    status: "SENT",
  },
  {
    id: "notif-2",
    timestamp: "22/08/2026 11:30:00",
    channel: "EMAIL",
    eventType: "CRITICAL_STOCK_ALERT",
    title: "Urgent: Stok Beras Ramos Cianjur Kritis",
    message:
      "Stok Beras Ramos Cianjur di Gudang Pusat Cilandak tersisa 15 Sak (Batas Min: 20 Sak). Harap lakukan restock.",
    recipient: "masjid1.islamicity@gmail.com",
    status: "SENT",
  },
  {
    id: "notif-3",
    timestamp: "22/08/2026 10:15:22",
    channel: "TELEGRAM",
    eventType: "TRANSFER_DELIVERED",
    title: "Penerimaan Selesai SJ/ISL/VIII/2026/002",
    message:
      "100 Box Al-Qur'an Terjemah telah diverifikasi dan masuk rak di Depot Rungkut Surabaya.",
    recipient: "@islamicity_logistik_hub",
    status: "SENT",
  },
];

const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  autoAlertOnTransferDispatch: true,
  autoAlertOnCriticalStock: true,
  defaultEmailRecipients: "masjid1.islamicity@gmail.com, logistik@islamicity.org",
  defaultWhatsAppNumber: "0812-3344-5566",
  defaultTelegramChat: "@islamicity_logistik_hub",
  webhookUrl: "",
};

const LogisticsContext = createContext<LogisticsContextType | undefined>(undefined);

export const LogisticsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [warehouses, setWarehouses] = useState<Warehouse[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.WAREHOUSES);
    return saved ? JSON.parse(saved) : INITIAL_WAREHOUSES;
  });

  const [products, setProducts] = useState<Product[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
    return saved ? JSON.parse(saved) : INITIAL_PRODUCTS;
  });

  const [transfers, setTransfers] = useState<StockTransfer[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.TRANSFERS);
    return saved ? JSON.parse(saved) : INITIAL_TRANSFERS;
  });

  const [opnames, setOpnames] = useState<StockOpnameSession[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.OPNAMES);
    return saved ? JSON.parse(saved) : INITIAL_OPNAME_SESSIONS;
  });

  const [logs, setLogs] = useState<StockMovementLog[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.LOGS);
    return saved ? JSON.parse(saved) : INITIAL_MOVEMENT_LOGS;
  });

  const [notificationLogs, setNotificationLogs] = useState<NotificationLog[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.NOTIFICATIONS);
    return saved ? JSON.parse(saved) : INITIAL_NOTIFICATION_LOGS;
  });

  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.NOTIF_SETTINGS);
    return saved ? JSON.parse(saved) : DEFAULT_NOTIFICATION_SETTINGS;
  });

  const [auditScheduleRules, setAuditScheduleRules] = useState<AuditScheduleRule[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.AUDIT_RULES);
    return saved ? JSON.parse(saved) : INITIAL_AUDIT_SCHEDULE_RULES;
  });

  const [suppliers, setSuppliers] = useState<Supplier[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.SUPPLIERS);
    return saved ? JSON.parse(saved) : INITIAL_SUPPLIERS;
  });

  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.PURCHASE_ORDERS);
    return saved ? JSON.parse(saved) : INITIAL_PURCHASE_ORDERS;
  });

  const [sdgInitiatives, setSdgInitiatives] = useState<SDGInitiative[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.SDG_INITIATIVES);
    return saved ? JSON.parse(saved) : INITIAL_SDG_INITIATIVES;
  });

  const [sdgTargets, setSdgTargets] = useState<SDGTargetConfig[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.SDG_TARGETS);
    return saved ? JSON.parse(saved) : INITIAL_SDG_TARGETS;
  });

  const [activeWarehouseId, setActiveWarehouseId] = useState<string>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.ACTIVE_WH);
    return saved || "ALL";
  });

  const [searchQuery, setSearchQuery] = useState("");

  // Sync to LocalStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SDG_INITIATIVES, JSON.stringify(sdgInitiatives));
  }, [sdgInitiatives]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SDG_TARGETS, JSON.stringify(sdgTargets));
  }, [sdgTargets]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SUPPLIERS, JSON.stringify(suppliers));
  }, [suppliers]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PURCHASE_ORDERS, JSON.stringify(purchaseOrders));
  }, [purchaseOrders]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.AUDIT_RULES, JSON.stringify(auditScheduleRules));
  }, [auditScheduleRules]);

  // Sync to LocalStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.WAREHOUSES, JSON.stringify(warehouses));
  }, [warehouses]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.TRANSFERS, JSON.stringify(transfers));
  }, [transfers]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.OPNAMES, JSON.stringify(opnames));
  }, [opnames]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(logs));
  }, [logs]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notificationLogs));
  }, [notificationLogs]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.NOTIF_SETTINGS, JSON.stringify(notificationSettings));
  }, [notificationSettings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_WH, activeWarehouseId);
  }, [activeWarehouseId]);

  // Notification methods
  const updateNotificationSettings = (settings: Partial<NotificationSettings>) => {
    setNotificationSettings((prev) => ({ ...prev, ...settings }));
  };

  const addNotificationLog = (logData: Omit<NotificationLog, "id" | "timestamp">): NotificationLog => {
    const newLog: NotificationLog = {
      ...logData,
      id: "notif-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6),
      timestamp: new Date().toLocaleString("id-ID"),
    };
    setNotificationLogs((prev) => [newLog, ...prev]);
    return newLog;
  };

  const clearNotificationLogs = () => {
    setNotificationLogs([]);
  };


  // Helper for logging stock movements
  const logMovement = (
    warehouseId: string,
    productId: string,
    productName: string,
    sku: string,
    type: StockMovementLog["type"],
    qtyChanged: number,
    qtyBefore: number,
    qtyAfter: number,
    referenceNumber: string,
    operatorName = "Petugas WMS",
    notes = ""
  ) => {
    const newLog: StockMovementLog = {
      id: "log-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6),
      timestamp: new Date().toLocaleString("id-ID"),
      warehouseId,
      productId,
      productName,
      sku,
      type,
      qtyChanged,
      qtyBefore,
      qtyAfter,
      referenceNumber,
      operatorName,
      notes,
    };
    setLogs((prev) => [newLog, ...prev]);
  };

  // Warehouse Actions
  const addWarehouse = (wh: Omit<Warehouse, "id">) => {
    const newWarehouse: Warehouse = {
      ...wh,
      id: "wh-" + Date.now(),
    };
    setWarehouses((prev) => [...prev, newWarehouse]);
  };

  const updateWarehouse = (id: string, whData: Partial<Warehouse>) => {
    setWarehouses((prev) =>
      prev.map((wh) => (wh.id === id ? { ...wh, ...whData } : wh))
    );
  };

  const deleteWarehouse = (id: string) => {
    setWarehouses((prev) => prev.filter((wh) => wh.id !== id));
    if (activeWarehouseId === id) {
      setActiveWarehouseId("ALL");
    }
  };

  // Product Actions
  const addProduct = (prodData: Omit<Product, "id">) => {
    const newProd: Product = {
      ...prodData,
      id: "prod-" + Date.now(),
    };
    setProducts((prev) => [newProd, ...prev]);
  };

  const updateProduct = (id: string, prodData: Partial<Product>) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...prodData } : p))
    );
  };

  const deleteProduct = (id: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
  };

  const adjustProductStock = (
    productId: string,
    warehouseId: string,
    delta: number,
    type: StockMovementLog["type"],
    referenceNumber: string,
    notes = "",
    operatorName = "Petugas WMS"
  ) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id === productId) {
          const current = p.stocks[warehouseId] || 0;
          const nextStock = Math.max(0, current + delta);
          logMovement(
            warehouseId,
            p.id,
            p.name,
            p.sku,
            type,
            delta,
            current,
            nextStock,
            referenceNumber,
            operatorName,
            notes
          );
          return {
            ...p,
            stocks: {
              ...p.stocks,
              [warehouseId]: nextStock,
            },
          };
        }
        return p;
      })
    );
  };

  // Transfer Actions
  const createTransfer = (
    transferData: Omit<StockTransfer, "id" | "transferNumber" | "suratJalanNumber" | "status" | "requestDate">
  ): StockTransfer => {
    const now = new Date();
    const count = transfers.length + 1;
    const transferNumber = `TRF-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}${String(count).padStart(2, "0")}`;
    const romanMonths = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
    const suratJalanNumber = `SJ/ISL/${romanMonths[now.getMonth()]}/${now.getFullYear()}/${String(count).padStart(3, "0")}`;

    const newTransfer: StockTransfer = {
      ...transferData,
      id: "trf-" + Date.now(),
      transferNumber,
      suratJalanNumber,
      status: "DRAFT",
      requestDate: now.toLocaleString("id-ID"),
    };

    setTransfers((prev) => [newTransfer, ...prev]);
    return newTransfer;
  };

  const dispatchTransfer = (transferId: string, operatorName = "Kepala Gudang Asal") => {
    setTransfers((prev) =>
      prev.map((trf) => {
        if (trf.id === transferId) {
          // Deduct stocks from source warehouse
          trf.items.forEach((item) => {
            adjustProductStock(
              item.productId,
              trf.sourceWarehouseId,
              -item.qtyRequested,
              "TRANSFER_OUT",
              trf.suratJalanNumber,
              `Surat Jalan Transfer ke ${trf.targetWarehouseId}`,
              operatorName
            );
          });

          return {
            ...trf,
            status: "IN_TRANSIT",
            dispatchDate: new Date().toLocaleString("id-ID"),
            items: trf.items.map((it) => ({
              ...it,
              qtyDispatched: it.qtyRequested,
            })),
          };
        }
        return trf;
      })
    );

    // Auto-log notification if enabled
    const targetTrf = transfers.find((t) => t.id === transferId);
    if (targetTrf) {
      const srcWh = warehouses.find((w) => w.id === targetTrf.sourceWarehouseId);
      const tgtWh = warehouses.find((w) => w.id === targetTrf.targetWarehouseId);
      addNotificationLog({
        channel: "WHATSAPP",
        eventType: "TRANSFER_DISPATCHED",
        title: `Pengiriman: ${targetTrf.suratJalanNumber}`,
        message: `Truk (${targetTrf.vehiclePlate} - ${targetTrf.driverName}) telah berangkat dari ${srcWh?.name || "Gudang Asal"} menuju ${tgtWh?.name || "Gudang Tujuan"}.`,
        recipient: `${targetTrf.driverPhone} (${targetTrf.driverName}) & PIC ${tgtWh?.name || "Tujuan"}`,
        status: "SENT",
      });
    }
  };

  const receiveTransfer = (
    transferId: string,
    receivedItems: TransferItem[],
    receiverName = "Kepala Gudang Tujuan"
  ) => {
    setTransfers((prev) =>
      prev.map((trf) => {
        if (trf.id === transferId) {
          // Add stocks into target warehouse
          receivedItems.forEach((item) => {
            adjustProductStock(
              item.productId,
              trf.targetWarehouseId,
              item.qtyReceived,
              "TRANSFER_IN",
              trf.suratJalanNumber,
              `Penerimaan Transfer dari ${trf.sourceWarehouseId}`,
              receiverName
            );
          });

          return {
            ...trf,
            status: "DELIVERED_COMPLETED",
            receivedDate: new Date().toLocaleString("id-ID"),
            receivedBy: receiverName,
            items: receivedItems,
          };
        }
        return trf;
      })
    );

    const targetTrf = transfers.find((t) => t.id === transferId);
    if (targetTrf) {
      const tgtWh = warehouses.find((w) => w.id === targetTrf.targetWarehouseId);
      addNotificationLog({
        channel: "EMAIL",
        eventType: "TRANSFER_DELIVERED",
        title: `Penerimaan Selesai: ${targetTrf.suratJalanNumber}`,
        message: `Barang transfer telah diterima dan diverifikasi di ${tgtWh?.name || "Gudang Tujuan"} oleh ${receiverName}.`,
        recipient: notificationSettings.defaultEmailRecipients,
        status: "SENT",
      });
    }
  };

  const cancelTransfer = (transferId: string) => {
    setTransfers((prev) =>
      prev.map((trf) => {
        if (trf.id === transferId) {
          // If already in transit, revert deducted stock
          if (trf.status === "IN_TRANSIT") {
            trf.items.forEach((item) => {
              adjustProductStock(
                item.productId,
                trf.sourceWarehouseId,
                item.qtyDispatched || item.qtyRequested,
                "TRANSFER_IN",
                trf.suratJalanNumber,
                `Pembatalan Transfer ${trf.transferNumber} (Stock Revert)`,
                "Sistem ERP"
              );
            });
          }
          return {
            ...trf,
            status: "CANCELLED",
          };
        }
        return trf;
      })
    );
  };

  // Stock Opname Actions
  const createOpnameSession = (
    warehouseId: string,
    title: string,
    auditorName: string,
    categoryFilter?: string
  ): StockOpnameSession => {
    const now = new Date();
    const count = opnames.length + 1;
    const sessionNumber = `SO/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${String(count).padStart(3, "0")}`;

    // Filter products for this warehouse
    const targetProducts = products.filter((p) => {
      if (categoryFilter && categoryFilter !== "ALL" && p.category !== categoryFilter) {
        return false;
      }
      return true;
    });

    const opnameItems: StockOpnameItem[] = targetProducts.map((p) => {
      const currentQty = p.stocks[warehouseId] || 0;
      return {
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        barcode: p.barcode,
        unit: p.unit,
        systemQty: currentQty,
        physicalQty: currentQty, // default initial same
        varianceQty: 0,
        unitCost: p.unitCost,
        varianceValue: 0,
        physicalCondition: "BAIK",
        rackLocation: p.defaultRack || "Rak Umum",
        checked: false,
      };
    });

    const newSession: StockOpnameSession = {
      id: "so-" + Date.now(),
      sessionNumber,
      title,
      warehouseId,
      auditDate: now.toISOString().split("T")[0],
      auditorName,
      status: "IN_PROGRESS",
      items: opnameItems,
      totalItemsAudited: opnameItems.length,
      totalDiscrepancies: 0,
      totalVarianceValue: 0,
    };

    setOpnames((prev) => [newSession, ...prev]);
    return newSession;
  };

  const updateOpnameItemCount = (
    sessionId: string,
    productId: string,
    physicalQty: number,
    physicalCondition: StockOpnameItem["physicalCondition"] = "BAIK",
    reason?: StockOpnameItem["reason"],
    notes = ""
  ) => {
    setOpnames((prev) =>
      prev.map((sess) => {
        if (sess.id === sessionId) {
          const itemExists = sess.items.some((it) => it.productId === productId);
          let updatedItems: StockOpnameItem[];

          if (itemExists) {
            updatedItems = sess.items.map((item) => {
              if (item.productId === productId) {
                const varianceQty = physicalQty - item.systemQty;
                const varianceValue = varianceQty * item.unitCost;
                return {
                  ...item,
                  physicalQty,
                  varianceQty,
                  varianceValue,
                  physicalCondition,
                  reason: varianceQty === 0 ? undefined : reason || item.reason || "SELISIH_HITUNG",
                  notes: notes || item.notes,
                  checked: true,
                };
              }
              return item;
            });
          } else {
            const prod = products.find((p) => p.id === productId);
            if (prod) {
              const currentSystemQty = prod.stocks[sess.warehouseId] || 0;
              const varianceQty = physicalQty - currentSystemQty;
              const newItem: StockOpnameItem = {
                productId: prod.id,
                productName: prod.name,
                sku: prod.sku,
                barcode: prod.barcode,
                unit: prod.unit,
                systemQty: currentSystemQty,
                physicalQty,
                varianceQty,
                unitCost: prod.unitCost,
                varianceValue: varianceQty * prod.unitCost,
                physicalCondition,
                reason: varianceQty === 0 ? undefined : reason || "TEMUAN_FISIK_BARU",
                notes: notes || "Ditambahkan via scan kamera barcode",
                rackLocation: prod.defaultRack || "Rak Umum",
                checked: true,
              };
              updatedItems = [newItem, ...sess.items];
            } else {
              updatedItems = sess.items;
            }
          }

          const totalDiscrepancies = updatedItems.filter((it) => it.varianceQty !== 0).length;
          const totalVarianceValue = updatedItems.reduce((acc, it) => acc + it.varianceValue, 0);

          return {
            ...sess,
            items: updatedItems,
            totalItemsAudited: updatedItems.length,
            totalDiscrepancies,
            totalVarianceValue,
          };
        }
        return sess;
      })
    );
  };

  const saveOpnameAIAnalysis = (sessionId: string, aiAnalysis: string) => {
    setOpnames((prev) =>
      prev.map((sess) => (sess.id === sessionId ? { ...sess, aiAnalysis } : sess))
    );
  };

  const approveAndAdjustOpname = (sessionId: string, approverName = "Manajer Operasional Logistik") => {
    const session = opnames.find((s) => s.id === sessionId);
    if (!session) return;

    // Apply adjustments to actual inventory
    session.items.forEach((item) => {
      if (item.varianceQty !== 0) {
        adjustProductStock(
          item.productId,
          session.warehouseId,
          item.varianceQty,
          "OPNAME_ADJUSTMENT",
          session.sessionNumber,
          `Penyesuaian Opname: Fisik ${item.physicalQty} vs Sistem ${item.systemQty} (${item.reason || "Audit"})`,
          approverName
        );
      }
    });

    setOpnames((prev) =>
      prev.map((sess) =>
        sess.id === sessionId
          ? {
              ...sess,
              status: "APPROVED_ADJUSTED",
              approvedBy: approverName,
              approvedAt: new Date().toLocaleString("id-ID"),
            }
          : sess
      )
    );
  };

  const deleteOpnameSession = (sessionId: string) => {
    setOpnames((prev) => prev.filter((s) => s.id !== sessionId));
  };

  // Audit Schedule & Auto-Inspection Actions
  const addAuditScheduleRule = (
    ruleData: Omit<AuditScheduleRule, "id" | "createdAt">
  ): AuditScheduleRule => {
    const newRule: AuditScheduleRule = {
      ...ruleData,
      id: "rule-" + Date.now(),
      createdAt: new Date().toISOString().split("T")[0],
    };
    setAuditScheduleRules((prev) => [newRule, ...prev]);
    return newRule;
  };

  const updateAuditScheduleRule = (id: string, updates: Partial<AuditScheduleRule>) => {
    setAuditScheduleRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...updates } : r))
    );
  };

  const deleteAuditScheduleRule = (id: string) => {
    setAuditScheduleRules((prev) => prev.filter((r) => r.id !== id));
  };

  const toggleAuditScheduleRule = (id: string) => {
    setAuditScheduleRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, isActive: !r.isActive } : r))
    );
  };

  const triggerAuditFromScheduleOrFlag = (
    warehouseId: string,
    ruleId?: string,
    auditorName?: string,
    categoryFilter?: string
  ): StockOpnameSession => {
    const wh = warehouses.find((w) => w.id === warehouseId);
    const rule = ruleId
      ? auditScheduleRules.find((r) => r.id === ruleId)
      : auditScheduleRules.find((r) => r.warehouseId === warehouseId || r.warehouseId === "ALL");

    const finalAuditor = auditorName || rule?.targetAuditor || wh?.managerName || "Auditor WMS Internal";
    const finalCategory = categoryFilter || (rule?.categoryFilter === "ALL" ? undefined : rule?.categoryFilter);
    const title = `Audit Rutin: ${wh?.name || "Gudang"} (${new Date().toLocaleDateString("id-ID", { month: "short", year: "numeric" })})`;

    const newSession = createOpnameSession(warehouseId, title, finalAuditor, finalCategory);

    // Update rule schedule if rule exists
    if (rule) {
      const nextDate = calculateNextScheduledDate(
        rule.frequency,
        new Date().toISOString(),
        rule.intervalDays
      );
      updateAuditScheduleRule(rule.id, {
        lastRunDate: new Date().toISOString().split("T")[0],
        nextScheduledDate: nextDate,
      });
    }

    // Auto notification
    if (rule?.autoNotifySupervisor || true) {
      addNotificationLog({
        channel: rule?.notificationChannel || "WHATSAPP",
        eventType: "AUDIT_SCHEDULE_REMINDER",
        title: `Inspeksi Terjadwal Dimulai: ${wh?.name}`,
        message: `Sesi audit fisik ${newSession.sessionNumber} telah dibuka untuk ${wh?.name} oleh ${finalAuditor}.`,
        recipient: wh?.managerPhone ? `${wh.managerPhone} (${wh.managerName})` : notificationSettings.defaultWhatsAppNumber,
        status: "SENT",
      });
    }

    return newSession;
  };

  const sendAuditReminder = (
    warehouseId: string,
    channel: NotificationChannel = "WHATSAPP"
  ): NotificationLog | null => {
    const wh = warehouses.find((w) => w.id === warehouseId);
    if (!wh) return null;

    const health = evaluateWarehouseAuditHealth(wh, opnames, products, logs, auditScheduleRules);
    let recipient = wh.managerPhone;
    if (channel === "EMAIL") recipient = notificationSettings.defaultEmailRecipients;
    if (channel === "TELEGRAM") recipient = notificationSettings.defaultTelegramChat;

    return addNotificationLog({
      channel,
      eventType: health.flag === "ACTIVITY_SPIKE" ? "AUDIT_ACTIVITY_ALERT" : "AUDIT_SCHEDULE_REMINDER",
      title: `Notifikasi Inspeksi: ${wh.name} (${health.flag === "CRITICAL_OVERDUE" ? "Mendesak" : "Jadwal Berkala"})`,
      message: `Pemberitahuan inspeksi untuk ${wh.managerName}: ${health.flagReason}. Harap jadwalkan audit fisik barang.`,
      recipient: recipient || wh.managerPhone || "Kepala Gudang",
      status: "SENT",
    });
  };

  // Supplier & Vendor Actions
  const addSupplier = (
    supData: Omit<Supplier, "id" | "createdAt" | "totalOrdersCompleted" | "totalOrderValue">
  ): Supplier => {
    const newSupplier: Supplier = {
      ...supData,
      id: "sup-" + Date.now().toString(36),
      createdAt: new Date().toISOString().split("T")[0],
      totalOrdersCompleted: 0,
      totalOrderValue: 0,
      rating: supData.rating || 5.0,
      averageLeadTimeDays: supData.averageLeadTimeDays || 3,
      onTimeDeliveryRate: supData.onTimeDeliveryRate ?? 100,
    };
    setSuppliers((prev) => [newSupplier, ...prev]);
    return newSupplier;
  };

  const updateSupplier = (id: string, updated: Partial<Supplier>) => {
    setSuppliers((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...updated, updatedAt: new Date().toISOString().split("T")[0] } : s))
    );
  };

  const deleteSupplier = (id: string) => {
    setSuppliers((prev) => prev.filter((s) => s.id !== id));
  };

  // Purchase Order Actions
  const createPurchaseOrder = (
    poData: Omit<PurchaseOrder, "id" | "poNumber" | "status" | "orderDate" | "actualDeliveryDate" | "actualLeadTimeDays" | "leadTimeStatus" | "delayDays">
  ): PurchaseOrder => {
    const dateObj = new Date();
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, "0");
    const count = (purchaseOrders.length + 1).toString().padStart(3, "0");
    const poNumber = `PO-${year}-${month}-${count}`;
    const todayStr = dateObj.toISOString().split("T")[0];

    const newPO: PurchaseOrder = {
      ...poData,
      id: "po-" + Date.now().toString(36),
      poNumber,
      orderDate: todayStr,
      status: "SUBMITTED",
      leadTimeStatus: "PENDING",
    };

    setPurchaseOrders((prev) => [newPO, ...prev]);

    // Send notification
    addNotificationLog({
      channel: "EMAIL",
      eventType: "TRANSFER_DISPATCHED",
      title: `Surat Pesanan Diterbitkan: ${poNumber}`,
      message: `Purchase Order ${poNumber} untuk ${newPO.supplierName} senilai Rp ${newPO.grandTotalAmount.toLocaleString("id-ID")} telah dibuat menuju ${newPO.destinationWarehouseName}.`,
      recipient: newPO.supplierPhone || notificationSettings.defaultEmailRecipients,
      status: "SENT",
    });

    return newPO;
  };

  const updatePurchaseOrder = (id: string, updated: Partial<PurchaseOrder>) => {
    setPurchaseOrders((prev) =>
      prev.map((po) => (po.id === id ? { ...po, ...updated } : po))
    );
  };

  const updatePurchaseOrderStatus = (id: string, status: PurchaseOrderStatus, notes?: string) => {
    setPurchaseOrders((prev) =>
      prev.map((po) => {
        if (po.id !== id) return po;
        return {
          ...po,
          status,
          notes: notes ? `${po.notes ? po.notes + " | " : ""}${notes}` : po.notes,
        };
      })
    );
  };

  const receivePurchaseOrder = (
    poId: string,
    receivedItems: { productId: string; receivedQty: number }[],
    receiverName?: string
  ) => {
    const po = purchaseOrders.find((p) => p.id === poId);
    if (!po) return;

    const todayStr = new Date().toISOString().split("T")[0];
    const timestampStr = new Date().toLocaleString("id-ID");
    const finalReceiver = receiverName || "Petugas Gudang";

    // Calculate lead time metrics
    const orderTime = new Date(po.orderDate).getTime();
    const deliveryTime = new Date(todayStr).getTime();
    const actualDays = Math.max(1, Math.round((deliveryTime - orderTime) / (1000 * 60 * 60 * 24)));
    const delayDays = Math.max(0, actualDays - po.promisedLeadTimeDays);
    const isEarly = actualDays < po.promisedLeadTimeDays;
    const leadTimeStatus: PurchaseOrder["leadTimeStatus"] =
      actualDays <= po.promisedLeadTimeDays ? (isEarly ? "EARLY" : "ON_TIME") : "DELAYED";

    // Update Product stocks in target warehouse & append stock movement logs
    const newLogs: StockMovementLog[] = [];
    const updatedProducts = products.map((prod) => {
      const matchReceived = receivedItems.find((ri) => ri.productId === prod.id);
      if (!matchReceived || matchReceived.receivedQty <= 0) return prod;

      const currentStock = prod.stocks[po.destinationWarehouseId] || 0;
      const nextStock = currentStock + matchReceived.receivedQty;

      newLogs.push({
        id: "mov-" + Date.now().toString(36) + "-" + prod.id.slice(-4),
        timestamp: timestampStr,
        warehouseId: po.destinationWarehouseId,
        productId: prod.id,
        productName: prod.name,
        sku: prod.sku,
        type: "INBOUND_PURCHASE",
        qtyChanged: matchReceived.receivedQty,
        qtyBefore: currentStock,
        qtyAfter: nextStock,
        referenceNumber: po.poNumber,
        operatorName: finalReceiver,
        notes: `Inbound PO ${po.poNumber} dari ${po.supplierName} (${matchReceived.receivedQty} ${prod.unit})`,
      });

      return {
        ...prod,
        stocks: {
          ...prod.stocks,
          [po.destinationWarehouseId]: nextStock,
        },
      };
    });

    setProducts(updatedProducts);
    setLogs((prev) => [...newLogs, ...prev]);

    // Check completeness of received items
    const updatedItems = po.items.map((item) => {
      const match = receivedItems.find((ri) => ri.productId === item.productId);
      const newlyReceived = match ? match.receivedQty : 0;
      return {
        ...item,
        receivedQty: (item.receivedQty || 0) + newlyReceived,
      };
    });

    const isFullyReceived = updatedItems.every((item) => item.receivedQty >= item.orderQty);
    const newStatus: PurchaseOrderStatus = isFullyReceived ? "RECEIVED" : "PARTIALLY_RECEIVED";

    const updatedPO: PurchaseOrder = {
      ...po,
      status: newStatus,
      actualDeliveryDate: todayStr,
      actualLeadTimeDays: actualDays,
      leadTimeStatus,
      delayDays,
      receivedBy: finalReceiver,
      receivedAt: timestampStr,
      items: updatedItems,
      paymentStatus: po.paymentStatus === "UNPAID" ? "PARTIALLY_PAID" : po.paymentStatus,
    };

    setPurchaseOrders((prev) => prev.map((p) => (p.id === poId ? updatedPO : p)));

    // Recalculate Supplier Performance metrics (Lead Time, On-Time rate, Total orders & value)
    setSuppliers((prev) =>
      prev.map((sup) => {
        if (sup.id !== po.supplierId) return sup;
        const allCompletedOrders = purchaseOrders
          .filter((p) => p.supplierId === sup.id && (p.id === poId ? true : p.status === "RECEIVED"))
          .map((p) => (p.id === poId ? updatedPO : p));

        const completedCount = allCompletedOrders.length;
        const totalValue = allCompletedOrders.reduce((sum, p) => sum + p.grandTotalAmount, 0);
        const onTimeCount = allCompletedOrders.filter((p) => p.leadTimeStatus === "ON_TIME" || p.leadTimeStatus === "EARLY").length;
        const onTimeRate = completedCount > 0 ? Math.round((onTimeCount / completedCount) * 100) : 100;
        const avgLeadTime = completedCount > 0
          ? Math.round(
              (allCompletedOrders.reduce((sum, p) => sum + (p.actualLeadTimeDays || p.promisedLeadTimeDays), 0) /
                completedCount) * 10
            ) / 10
          : sup.averageLeadTimeDays;

        return {
          ...sup,
          totalOrdersCompleted: completedCount,
          totalOrderValue: totalValue,
          onTimeDeliveryRate: onTimeRate,
          averageLeadTimeDays: avgLeadTime,
        };
      })
    );

    // Notification Log
    addNotificationLog({
      channel: "WHATSAPP",
      eventType: "TRANSFER_DELIVERED",
      title: `Penerimaan Barang PO: ${po.poNumber}`,
      message: `Barang pesanan ${po.poNumber} dari ${po.supplierName} telah diterima di ${po.destinationWarehouseName} oleh ${finalReceiver} (Lead time: ${actualDays} hari, Status: ${leadTimeStatus}). Stok fisik telah diperbarui.`,
      recipient: po.supplierPhone || notificationSettings.defaultWhatsAppNumber,
      status: "SENT",
    });
  };

  const cancelPurchaseOrder = (id: string, reason?: string) => {
    setPurchaseOrders((prev) =>
      prev.map((po) =>
        po.id === id
          ? {
              ...po,
              status: "CANCELLED",
              notes: reason ? `${po.notes ? po.notes + " | " : ""}Batal: ${reason}` : po.notes,
            }
          : po
      )
    );
  };

  const deletePurchaseOrder = (id: string) => {
    setPurchaseOrders((prev) => prev.filter((p) => p.id !== id));
  };

  // SDGs & Sustainability Actions
  const addSdgInitiative = (initiativeData: Omit<SDGInitiative, "id">): SDGInitiative => {
    const newInit: SDGInitiative = {
      ...initiativeData,
      id: "sdg-init-" + Date.now().toString(36),
    };
    setSdgInitiatives((prev) => [newInit, ...prev]);
    return newInit;
  };

  const updateSdgInitiative = (id: string, updates: Partial<SDGInitiative>) => {
    setSdgInitiatives((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updates } : item))
    );
  };

  const deleteSdgInitiative = (id: string) => {
    setSdgInitiatives((prev) => prev.filter((item) => item.id !== id));
  };

  const updateSdgTarget = (goalId: SDGGoalId, targetScore: number) => {
    const clamped = Math.max(10, Math.min(100, Math.round(targetScore)));
    setSdgTargets((prev) =>
      prev.map((t) => (t.goalId === goalId ? { ...t, targetScore: clamped } : t))
    );
  };

  // Export / Import / Reset
  const exportDatabase = () => {
    const data = {
      version: "1.0",
      timestamp: new Date().toISOString(),
      warehouses,
      products,
      transfers,
      opnames,
      logs,
      auditScheduleRules,
      suppliers,
      purchaseOrders,
      sdgInitiatives,
      sdgTargets,
    };
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `islamicity_logistics_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importDatabase = (jsonData: string): boolean => {
    try {
      const parsed = JSON.parse(jsonData);
      if (parsed.warehouses && parsed.products) {
        setWarehouses(parsed.warehouses);
        setProducts(parsed.products);
        if (parsed.transfers) setTransfers(parsed.transfers);
        if (parsed.opnames) setOpnames(parsed.opnames);
        if (parsed.logs) setLogs(parsed.logs);
        if (parsed.auditScheduleRules) setAuditScheduleRules(parsed.auditScheduleRules);
        if (parsed.suppliers) setSuppliers(parsed.suppliers);
        if (parsed.purchaseOrders) setPurchaseOrders(parsed.purchaseOrders);
        if (parsed.sdgInitiatives) setSdgInitiatives(parsed.sdgInitiatives);
        if (parsed.sdgTargets) setSdgTargets(parsed.sdgTargets);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const resetToDefault = () => {
    setWarehouses(INITIAL_WAREHOUSES);
    setProducts(INITIAL_PRODUCTS);
    setTransfers(INITIAL_TRANSFERS);
    setOpnames(INITIAL_OPNAME_SESSIONS);
    setLogs(INITIAL_MOVEMENT_LOGS);
    setAuditScheduleRules(INITIAL_AUDIT_SCHEDULE_RULES);
    setSuppliers(INITIAL_SUPPLIERS);
    setPurchaseOrders(INITIAL_PURCHASE_ORDERS);
    setSdgInitiatives(INITIAL_SDG_INITIATIVES);
    setSdgTargets(INITIAL_SDG_TARGETS);
    setActiveWarehouseId("ALL");
  };

  return (
    <LogisticsContext.Provider
      value={{
        warehouses,
        products,
        transfers,
        opnames,
        logs,
        movementLogs: logs,
        notificationLogs,
        notificationSettings,
        auditScheduleRules,
        suppliers,
        purchaseOrders,
        sdgInitiatives,
        sdgTargets,
        activeWarehouseId,
        setActiveWarehouseId,
        searchQuery,
        setSearchQuery,
        addSupplier,
        updateSupplier,
        deleteSupplier,
        createPurchaseOrder,
        updatePurchaseOrder,
        updatePurchaseOrderStatus,
        receivePurchaseOrder,
        cancelPurchaseOrder,
        deletePurchaseOrder,
        updateNotificationSettings,
        addNotificationLog,
        clearNotificationLogs,
        addWarehouse,
        updateWarehouse,
        deleteWarehouse,
        addProduct,
        updateProduct,
        deleteProduct,
        adjustProductStock,
        createTransfer,
        dispatchTransfer,
        receiveTransfer,
        cancelTransfer,
        createOpnameSession,
        updateOpnameItemCount,
        saveOpnameAIAnalysis,
        approveAndAdjustOpname,
        deleteOpnameSession,
        addAuditScheduleRule,
        updateAuditScheduleRule,
        deleteAuditScheduleRule,
        toggleAuditScheduleRule,
        triggerAuditFromScheduleOrFlag,
        sendAuditReminder,
        addSdgInitiative,
        updateSdgInitiative,
        deleteSdgInitiative,
        updateSdgTarget,
        exportDatabase,
        importDatabase,
        resetToDefault,
      }}
    >
      {children}
    </LogisticsContext.Provider>
  );
};

export const useLogistics = () => {
  const context = useContext(LogisticsContext);
  if (!context) {
    throw new Error("useLogistics must be used within a LogisticsProvider");
  }
  return context;
};
