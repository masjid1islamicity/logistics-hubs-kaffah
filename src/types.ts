export type WarehouseType =
  | "CENTRAL_HUB"
  | "REGIONAL_DEPOT"
  | "MASJID_DISTRIBUTION"
  | "COLD_STORAGE"
  | "EMERGENCY_LOGISTICS";

export interface WarehouseRack {
  zone: string;
  rack: string;
  tier: string;
  bin: string;
  description?: string;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  type: WarehouseType;
  address: string;
  city: string;
  managerName: string;
  managerPhone: string;
  capacitySqM: number;
  maxPallets: number;
  currentOccupancyPercent: number;
  zones: string[];
  notes?: string;
}

export type ProductCategory =
  | "SEMBAKO_PANGAN"
  | "ALQURAN_LITERATUR"
  | "PERLENGKAPAN_IBADAH"
  | "LOGISTIK_BANTUAN_MEDIS"
  | "KEBERSIHAN_FASILITAS"
  | "PERLENGKAPAN_UMUM";

export interface Product {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  category: ProductCategory;
  unit: "Pcs" | "Box" | "Dus" | "Sak 25kg" | "Karton" | "Botol" | "Paket" | "Roll";
  unitCost: number;
  minStockAlert: number;
  isHalalCertified: boolean;
  halalCertNumber?: string;
  batchNumber?: string;
  expiryDate?: string;
  defaultRack?: string;
  stocks: Record<string, number>; // warehouseId -> quantity
  description?: string;
}

export type TransferStatus =
  | "DRAFT"
  | "READY_FOR_DISPATCH"
  | "IN_TRANSIT"
  | "DELIVERED_COMPLETED"
  | "CANCELLED";

export interface TransferItem {
  productId: string;
  productName: string;
  sku: string;
  unit: string;
  qtyRequested: number;
  qtyDispatched: number;
  qtyReceived: number;
  notes?: string;
}

export interface StockTransfer {
  id: string;
  transferNumber: string;
  suratJalanNumber: string;
  sourceWarehouseId: string;
  targetWarehouseId: string;
  status: TransferStatus;
  driverName: string;
  driverPhone: string;
  vehiclePlate: string;
  vehicleType: string;
  requestDate: string;
  dispatchDate?: string;
  receivedDate?: string;
  estimatedArrival?: string;
  items: TransferItem[];
  notes?: string;
  createdBy: string;
  receivedBy?: string;
  aiOptimizationTips?: string;
}

export type OpnameStatus =
  | "IN_PROGRESS"
  | "PENDING_REVIEW"
  | "APPROVED_ADJUSTED"
  | "CANCELLED";

export type VarianceReason =
  | "SELISIH_HITUNG"
  | "BARANG_RUSAK"
  | "KADALUARSA"
  | "SALAH_BIN_RAK"
  | "SUSUT_ALAMI"
  | "BELUM_TERCATAT"
  | "TEMUAN_FISIK_BARU"
  | "LAINNYA";

export interface StockOpnameItem {
  productId: string;
  productName: string;
  sku: string;
  barcode: string;
  unit: string;
  systemQty: number;
  physicalQty: number;
  varianceQty: number;
  unitCost: number;
  varianceValue: number;
  reason?: VarianceReason;
  physicalCondition: "BAIK" | "RUSAK_RINGAN" | "KADALUARSA" | "KEMASAN_RUSAK";
  notes?: string;
  rackLocation?: string;
  checked: boolean;
}

export interface StockOpnameSession {
  id: string;
  sessionNumber: string;
  title: string;
  warehouseId: string;
  auditDate: string;
  auditorName: string;
  status: OpnameStatus;
  items: StockOpnameItem[];
  totalItemsAudited: number;
  totalDiscrepancies: number;
  totalVarianceValue: number;
  aiAnalysis?: string;
  approvedBy?: string;
  approvedAt?: string;
  notes?: string;
}

export type MovementType =
  | "INBOUND_PURCHASE"
  | "INBOUND_DONATION"
  | "OUTBOUND_DISTRIBUTION"
  | "OUTBOUND_DISPOSAL"
  | "TRANSFER_OUT"
  | "TRANSFER_IN"
  | "STOCK_OPNAME_ADJUSTMENT"
  | "OPNAME_ADJUSTMENT"
  | "DAMAGED_WRITE_OFF";

export interface StockMovementLog {
  id: string;
  timestamp: string;
  warehouseId: string;
  productId: string;
  productName: string;
  sku: string;
  type: MovementType;
  qtyChanged: number; // positive for additions, negative for deductions
  qtyBefore: number;
  qtyAfter: number;
  referenceNumber: string;
  operatorName: string;
  notes?: string;
}

export interface InboundOutboundTransaction {
  id: string;
  transactionNumber: string;
  type: "INBOUND_PURCHASE" | "INBOUND_DONATION" | "OUTBOUND_DISTRIBUTION" | "OUTBOUND_GENERAL";
  warehouseId: string;
  date: string;
  partnerName: string; // Supplier / Donatur / Penerima Manfaat / Divisi
  contactPerson?: string;
  items: {
    productId: string;
    productName: string;
    sku: string;
    unit: string;
    qty: number;
    unitCost?: number;
  }[];
  totalValue: number;
  status: "COMPLETED" | "DRAFT" | "CANCELLED";
  operatorName: string;
  notes?: string;
}

export type AuditFrequency =
  | "WEEKLY"
  | "BIWEEKLY"
  | "MONTHLY"
  | "QUARTERLY"
  | "ACTIVITY_DYNAMIC";

export interface AuditScheduleRule {
  id: string;
  title: string;
  warehouseId: string; // warehouseId or "ALL"
  frequency: AuditFrequency;
  intervalDays: number; // e.g. 7, 14, 30, 90
  activityThresholdMovements: number; // movement volume threshold to trigger inspection
  targetAuditor: string;
  categoryFilter?: ProductCategory | "ALL";
  autoNotifySupervisor: boolean;
  notificationChannel: NotificationChannel;
  lastRunDate?: string;
  nextScheduledDate: string;
  isActive: boolean;
  notes?: string;
  createdAt: string;
}

export type InspectionFlagType =
  | "CRITICAL_OVERDUE"      // 🔴 Overdue beyond schedule or excessive days elapsed
  | "ACTIVITY_SPIKE"        // 🟠 High velocity of stock movements since last audit
  | "DUE_SOON"              // 🟡 Scheduled within upcoming cycle
  | "HEALTHY_UP_TO_DATE";   // 🟢 Recently audited with low turnover

export interface WarehouseAuditHealth {
  warehouseId: string;
  warehouseName: string;
  warehouseCode: string;
  warehouseCity: string;
  warehouseType: WarehouseType;
  lastAuditDate?: string;
  daysSinceLastAudit: number;
  lastAuditSessionNumber?: string;
  lastAuditDiscrepancies?: number;
  movementsCountSinceLastAudit: number;
  unitsMovedSinceLastAudit: number;
  totalProductsCount: number;
  totalStockUnits: number;
  totalInventoryValue: number;
  urgencyScore: number; // 0 to 100
  flag: InspectionFlagType;
  flagReason: string;
  matchedRule?: AuditScheduleRule;
  nextScheduledDate?: string;
  recommendedCategoryFocus?: string;
}

export type NotificationChannel = "WHATSAPP" | "EMAIL" | "TELEGRAM" | "WEBHOOK" | "IN_APP";

export type NotificationEventType =
  | "TRANSFER_CREATED"
  | "TRANSFER_DISPATCHED"
  | "TRANSFER_DELIVERED"
  | "CRITICAL_STOCK_ALERT"
  | "OPNAME_DISCREPANCY"
  | "AUDIT_SCHEDULE_REMINDER"
  | "AUDIT_ACTIVITY_ALERT"
  | "CUSTOM_ALERT";

export interface NotificationLog {
  id: string;
  timestamp: string;
  channel: NotificationChannel;
  eventType: NotificationEventType;
  title: string;
  message: string;
  recipient: string;
  status: "SENT" | "PENDING" | "FAILED";
  directLink?: string;
  meta?: Record<string, any>;
}

export interface NotificationSettings {
  autoAlertOnTransferDispatch: boolean;
  autoAlertOnCriticalStock: boolean;
  defaultEmailRecipients: string;
  defaultWhatsAppNumber: string;
  defaultTelegramChat: string;
  webhookUrl?: string;
}

// AI SKU Generator & Catalog Naming Convention Types
export type SkuConventionStyle =
  | "ENTERPRISE_SEGMENTED" // e.g. ISL-SMB-SAN-MIN-2L (Prefix-Category-Brand-Type-Attribute)
  | "COMPACT_ALPHANUMERIC"  // e.g. SMB-SAN-MN2L (Dense, space-optimized)
  | "GS1_RETAIL_ALIGNED"    // e.g. ISL-FD-SAN-002L (Global Retail / FMCG standard)
  | "HALAL_COMPLIANCE";     // e.g. HL-SMB-SAN-MN2L (Halal-prefix standardized)

export interface SkuSegment {
  label: string; // e.g. "Prefix", "Kategori", "Merek/Brand", "Tipe Item", "Varian/Ukuran"
  code: string;  // e.g. "ISL", "SMB", "SAN", "MIN", "2L"
  meaning: string; // e.g. "Islamicity Logistics Hub", "Sembako & Pangan", "Sania", "Minyak Goreng", "Kemasan 2 Liter"
}

export interface SkuSuggestion {
  id: string;
  sku: string;
  style: SkuConventionStyle;
  styleName: string;
  standardizedName: string;
  explanation: string;
  segments: SkuSegment[];
  confidenceScore: number;
  recommendedRack?: string;
  suggestedBarcode: string;
  suggestedUnit?: Product["unit"];
}

export interface SkuGeneratorInput {
  productName?: string;
  category: ProductCategory;
  brandOrPublisher?: string;
  variantOrType?: string;
  sizeOrWeight?: string;
  packagingUnit?: string;
  isHalalCertified?: boolean;
  customPrefix?: string;
}

export interface CatalogConsistencyAuditResult {
  productId: string;
  productName: string;
  currentSku: string;
  category: ProductCategory;
  isConsistent: boolean;
  complianceScore: number; // 0 to 100
  issueType?: "NON_STANDARD_FORMAT" | "MISSING_SEGMENTS" | "INCONSISTENT_NAMING" | "LEGACY_RANDOM_HASH";
  issueDescription?: string;
  recommendedSku: string;
  recommendedName: string;
  recommendedSegments?: SkuSegment[];
}

// Suppliers & Procurement Management Types
export type SupplierCategory =
  | "SEMBAKO_PANGAN"
  | "ALQURAN_LITERATUR"
  | "PERLENGKAPAN_IBADAH"
  | "LOGISTIK_BANTUAN_MEDIS"
  | "KEBERSIHAN_FASILITAS"
  | "PERLENGKAPAN_UMUM"
  | "MULTI_CATEGORY";

export type SupplierStatus =
  | "ACTIVE"
  | "INACTIVE"
  | "PREFERRED_PARTNER"
  | "UNDER_REVIEW";

export type PaymentTerm =
  | "NET_7"
  | "NET_14"
  | "NET_30"
  | "NET_60"
  | "COD"
  | "CASH_ADVANCE"
  | "DP_50_BALANCE";

export interface SupplierSuppliedItem {
  productId: string;
  sku: string;
  productName: string;
  category?: ProductCategory;
  unitPrice?: number;
  supplierPrice?: number;
  moq: number; // Minimum Order Quantity
  unit?: string;
  leadTimeDays: number; // Item-specific standard lead time
}

export type SuppliedItem = SupplierSuppliedItem;

export interface Supplier {
  id: string;
  code: string; // e.g. SUP-SAN-01
  name: string; // e.g. PT Wilmar Nabati Indonesia (Sania)
  category: SupplierCategory;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  province?: string;
  postalCode?: string;
  status: SupplierStatus;
  
  // Halal & Compliance
  isHalalCertified: boolean;
  halalCertNumber?: string;
  halalCertificateNumber?: string;
  halalCertExpiry?: string;
  halalCertValidUntil?: string;
  halalIssuer?: string; // e.g. "BPJPH / LPPOM MUI"
  halalCertAuthority?: string;

  // Commercial & Financial Terms
  paymentTerms: PaymentTerm;
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountHolder?: string;
  taxId?: string; // NPWP

  // Performance & Lead Time Metrics
  averageLeadTimeDays: number;
  onTimeDeliveryRate: number; // 0 - 100 (%)
  rating: number; // 1.0 - 5.0
  totalOrdersCompleted: number;
  totalOrderValue: number;

  // Catalog
  suppliedItems: SupplierSuppliedItem[];
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export type PurchaseOrderStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "CONFIRMED"
  | "IN_TRANSIT"
  | "PARTIALLY_RECEIVED"
  | "RECEIVED"
  | "CANCELLED";

export type PurchaseOrderPaymentStatus =
  | "UNPAID"
  | "PARTIALLY_PAID"
  | "PAID";

export interface PurchaseOrderItem {
  productId: string;
  sku: string;
  productName: string;
  category: ProductCategory;
  unit: string;
  orderQty: number;
  receivedQty: number;
  unitPrice: number;
  subtotal: number;
  notes?: string;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string; // e.g. PO-2026-08-001
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  supplierContact: string;
  supplierPhone: string;
  
  destinationWarehouseId: string;
  destinationWarehouseName: string;
  destinationAddress: string;

  orderDate: string; // YYYY-MM-DD
  expectedDeliveryDate: string; // YYYY-MM-DD
  actualDeliveryDate?: string; // YYYY-MM-DD
  
  status: PurchaseOrderStatus;
  paymentStatus: PurchaseOrderPaymentStatus;
  paymentTerms: PaymentTerm;

  items: PurchaseOrderItem[];
  
  subtotalAmount: number;
  taxRatePercent: number; // e.g. 11% or 0%
  taxAmount: number;
  shippingCost: number;
  grandTotalAmount: number;

  // Lead Time Metrics
  promisedLeadTimeDays: number;
  actualLeadTimeDays?: number;
  leadTimeStatus?: "ON_TIME" | "EARLY" | "DELAYED" | "PENDING";
  delayDays?: number;

  notes?: string;
  issuedBy: string;
  receivedBy?: string;
  receivedAt?: string;
}

// Sustainable Development Goals (SDGs) & ESG Impact Types
export type SDGGoalId =
  | "SDG_2"
  | "SDG_3"
  | "SDG_4"
  | "SDG_6"
  | "SDG_12"
  | "SDG_13"
  | "SDG_17";

export type SDGInitiativeStatus = "PLANNED" | "ACTIVE" | "COMPLETED";

export interface SDGInitiative {
  id: string;
  sdgGoalId: SDGGoalId;
  title: string;
  warehouseId: string;
  date: string; // YYYY-MM-DD
  beneficiariesCount: number;
  wasteReducedKg: number;
  co2SavedKg: number;
  status: SDGInitiativeStatus;
  picName: string;
  notes?: string;
}

export interface SDGTargetConfig {
  goalId: SDGGoalId;
  targetScore: number; // 0 - 100
}

// Virtual Assistant Cerdas Types
export type AssistantActionToolName =
  | "propose_navigation"
  | "propose_draft_transfer"
  | "propose_opname_session"
  | "propose_sdg_initiative"
  | "propose_report_export";

export interface AssistantActionProposal {
  id: string;
  toolName: AssistantActionToolName;
  args: Record<string, any>;
  executed?: boolean;
  executionResult?: string;
}

export interface AssistantToolTrace {
  id: string;
  name: string;
  label: string;
  status: "completed" | "running";
}

export interface AssistantAttachment {
  mimeType: string;
  data: string; // base64 without data URL prefix
  previewUrl: string;
  fileName?: string;
}

export interface AssistantMessage {
  id: string;
  sender: "user" | "assistant";
  text: string;
  timestamp: string;
  attachment?: {
    previewUrl: string;
    fileName?: string;
  };
  thoughts?: string[];
  toolTraces?: AssistantToolTrace[];
  proposedActions?: AssistantActionProposal[];
  isStreaming?: boolean;
  isError?: boolean;
}

export interface AssistantSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  interactionId: string | null;
  messages: AssistantMessage[];
}

