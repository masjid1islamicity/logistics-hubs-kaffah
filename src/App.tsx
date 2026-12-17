import React, { useState } from "react";
import { LogisticsProvider } from "./context/LogisticsContext";
import { VirtualAssistantProvider } from "./context/VirtualAssistantContext";
import { Header } from "./components/Header";
import { Navigation, TabType } from "./components/Navigation";
import { DashboardView } from "./components/DashboardView";
import { WarehousesView } from "./components/WarehousesView";
import { TransfersView } from "./components/TransfersView";
import { StockOpnameView } from "./components/StockOpnameView";
import { InventoryView } from "./components/InventoryView";
import { SuppliersView } from "./components/SuppliersView";
import { StockMovementsView } from "./components/StockMovementsView";
import { SDGsView } from "./components/SDGsView";
import { AIAdvisorView } from "./components/AIAdvisorView";
import { VirtualAssistantDrawer } from "./components/VirtualAssistantDrawer";

function MainAppContent() {
  const [activeTab, setActiveTab] = useState<TabType>("dashboard");
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    return (
      localStorage.getItem("islamicity_theme") === "dark" ||
      window.matchMedia("(prefers-color-scheme: dark)").matches
    );
  });

  // Modal triggers from dashboard shortcuts
  const [openTransferModal, setOpenTransferModal] = useState(false);
  const [openOpnameModal, setOpenOpnameModal] = useState(false);
  const [openInventoryModal, setOpenInventoryModal] = useState(false);

  const toggleDarkMode = () => {
    const nextMode = !darkMode;
    setDarkMode(nextMode);
    localStorage.setItem("islamicity_theme", nextMode ? "dark" : "light");
    if (nextMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  // Sync initial dark class
  React.useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [darkMode]);

  const handleNavigate = (tab: TabType) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <VirtualAssistantProvider activeTab={activeTab} onNavigate={handleNavigate}>
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200">
        {/* Header */}
        <Header
          activeTab={activeTab}
          setActiveTab={handleNavigate}
          darkMode={darkMode}
          toggleDarkMode={toggleDarkMode}
          onOpenTransferModal={() => {
            setActiveTab("transfers");
            setOpenTransferModal(true);
          }}
          onOpenOpnameModal={() => {
            setActiveTab("opname");
            setOpenOpnameModal(true);
          }}
          onOpenProductModal={() => {
            setActiveTab("inventory");
            setOpenInventoryModal(true);
          }}
        />

        {/* Navigation Sub-Header */}
        <Navigation activeTab={activeTab} setActiveTab={handleNavigate} />

        {/* Main Content Body */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {activeTab === "dashboard" && (
            <DashboardView
              onNavigate={handleNavigate}
              onOpenTransferModal={() => {
                setActiveTab("transfers");
                setOpenTransferModal(true);
              }}
              onOpenOpnameModal={() => {
                setActiveTab("opname");
                setOpenOpnameModal(true);
              }}
            />
          )}

          {activeTab === "warehouses" && <WarehousesView />}

          {activeTab === "transfers" && (
            <TransfersView
              initialCreateOpen={openTransferModal}
              onCloseCreateModal={() => setOpenTransferModal(false)}
            />
          )}

          {activeTab === "opname" && (
            <StockOpnameView
              initialCreateOpen={openOpnameModal}
              onCloseCreateModal={() => setOpenOpnameModal(false)}
            />
          )}

          {activeTab === "inventory" && (
            <InventoryView
              initialCreateOpen={openInventoryModal}
              onCloseCreateModal={() => setOpenInventoryModal(false)}
            />
          )}

          {activeTab === "suppliers" && <SuppliersView />}

          {activeTab === "movements" && <StockMovementsView />}

          {activeTab === "sdgs" && <SDGsView />}

          {activeTab === "ai_advisor" && <AIAdvisorView />}
        </main>

        {/* Global Floating Virtual Assistant Drawer */}
        <VirtualAssistantDrawer onExpandToFullView={() => handleNavigate("ai_advisor")} />

        {/* Footer */}
        <footer className="border-t border-slate-200 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md py-4 mt-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-800 dark:text-slate-200">
                Islamicity Logistics Hub
              </span>
              <span>•</span>
              <span>Sistem ERP & WMS In-House Ramah Pengguna</span>
            </div>

            <div className="flex items-center gap-4 text-[11px]">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                Penyimpanan Cloud Terhubung
              </span>
              <span>•</span>
              <span>Didukung Gemini 4 Hydrogen</span>
              <span>•</span>
              <span>v2.6.0 Production Ready</span>
            </div>
          </div>
        </footer>
      </div>
    </VirtualAssistantProvider>
  );
}

export default function App() {
  return (
    <LogisticsProvider>
      <MainAppContent />
    </LogisticsProvider>
  );
}
