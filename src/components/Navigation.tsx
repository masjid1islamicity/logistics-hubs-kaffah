import React from "react";
import {
  LayoutDashboard,
  Building2,
  ArrowLeftRight,
  ClipboardCheck,
  PackageSearch,
  Truck,
  History,
  Sparkles,
  Globe,
} from "lucide-react";
import { useLogistics } from "../context/LogisticsContext";

export type TabType =
  | "dashboard"
  | "warehouses"
  | "transfers"
  | "opname"
  | "inventory"
  | "suppliers"
  | "movements"
  | "sdgs"
  | "ai_advisor";

interface NavigationProps {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
}

export const Navigation: React.FC<NavigationProps> = ({ activeTab, setActiveTab }) => {
  const { transfers, opnames, products, purchaseOrders, sdgInitiatives, activeWarehouseId } = useLogistics();

  // Calculate live badges
  const activeTransfersCount = transfers.filter(
    (t) => t.status === "IN_TRANSIT" || t.status === "READY_FOR_DISPATCH"
  ).length;

  const activeOpnamesCount = opnames.filter(
    (o) => o.status === "IN_PROGRESS" || o.status === "PENDING_REVIEW"
  ).length;

  const activePoCount = purchaseOrders.filter(
    (p) => p.status !== "RECEIVED" && p.status !== "CANCELLED"
  ).length;

  const activeSdgCount = sdgInitiatives.filter((i) => i.status === "ACTIVE").length;

  const lowStockCount = products.filter((p) => {
    const stock =
      activeWarehouseId === "ALL"
        ? Object.values(p.stocks).reduce<number>((a, b) => a + Number(b), 0)
        : p.stocks[activeWarehouseId] || 0;
    return stock <= p.minStockAlert;
  }).length;

  const tabs: {
    id: TabType;
    label: string;
    icon: React.ElementType;
    badge: string | number | null;
    badgeColor?: string;
  }[] = [
    {
      id: "dashboard",
      label: "Dashboard & KPI",
      icon: LayoutDashboard,
      badge: null,
    },
    {
      id: "warehouses",
      label: "Multi-Gudang Fisik",
      icon: Building2,
      badge: null,
    },
    {
      id: "transfers",
      label: "Transfer Antar-Gudang & Surat Jalan",
      icon: ArrowLeftRight,
      badge: activeTransfersCount > 0 ? activeTransfersCount : null,
      badgeColor: "bg-amber-500 text-slate-900",
    },
    {
      id: "opname",
      label: "Audit Stok Opname",
      icon: ClipboardCheck,
      badge: activeOpnamesCount > 0 ? activeOpnamesCount : null,
      badgeColor: "bg-blue-500 text-white",
    },
    {
      id: "inventory",
      label: "Master Barang & Barcode",
      icon: PackageSearch,
      badge: lowStockCount > 0 ? `${lowStockCount} Low` : null,
      badgeColor: "bg-rose-500 text-white",
    },
    {
      id: "suppliers",
      label: "Pemasok & Purchase Order",
      icon: Truck,
      badge: activePoCount > 0 ? `${activePoCount} PO` : null,
      badgeColor: "bg-emerald-600 text-white",
    },
    {
      id: "movements",
      label: "Kartu Stok & Mutasi",
      icon: History,
      badge: null,
    },
    {
      id: "sdgs",
      label: "Dampak SDGs & ESG",
      icon: Globe,
      badge: activeSdgCount > 0 ? `${activeSdgCount} Aktif` : null,
      badgeColor: "bg-teal-600 text-white",
    },
    {
      id: "ai_advisor",
      label: "Asisten Virtual Cerdas",
      icon: Sparkles,
      badge: "Gemini 4",
      badgeColor: "bg-gradient-to-r from-teal-500 to-emerald-500 text-white",
    },
  ];

  return (
    <nav className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-sm sticky top-[60px] sm:top-[73px] z-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex space-x-1 sm:space-x-2 overflow-x-auto py-2 scrollbar-none">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap transition-all ${
                  isActive
                    ? "bg-emerald-600 text-white shadow-sm font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${
                    isActive ? "text-white" : "text-slate-500 dark:text-slate-400"
                  }`}
                />
                <span>{tab.label}</span>
                {tab.badge !== null && (
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                      tab.badgeColor || "bg-slate-200 text-slate-800"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
