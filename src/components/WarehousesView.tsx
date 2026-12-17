import React, { useState } from "react";
import { useLogistics } from "../context/LogisticsContext";
import { Warehouse, WarehouseType } from "../types";
import { getWarehouseTypeLabel, formatCurrency, formatNumber, getCategoryBadgeColor, getCategoryLabel } from "../utils/formatters";
import { WarehouseZoneHeatmap } from "./WarehouseZoneHeatmap";
import {
  Building2,
  Plus,
  MapPin,
  User,
  Phone,
  Edit2,
  Trash2,
  Search,
  RotateCcw,
} from "lucide-react";

export const WarehousesView: React.FC = () => {
  const { warehouses, products, logs, transfers, addWarehouse, updateWarehouse, deleteWarehouse, setActiveWarehouseId } = useLogistics();

  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingWh, setEditingWh] = useState<Warehouse | null>(null);
  const [selectedWhDetail, setSelectedWhDetail] = useState<Warehouse | null>(warehouses[0] || null);
  const [zoneFilterLabel, setZoneFilterLabel] = useState<string | null>(null);
  const [zoneFilterProductIds, setZoneFilterProductIds] = useState<string[] | null>(null);
  const activeWh = warehouses.find((w) => w.id === selectedWhDetail?.id) || warehouses[0] || null;

  // Form State
  const [formData, setFormData] = useState({
    code: "",
    name: "",
    type: "CENTRAL_HUB" as WarehouseType,
    address: "",
    city: "",
    managerName: "",
    managerPhone: "",
    capacitySqM: 500,
    maxPallets: 300,
    currentOccupancyPercent: 50,
    zonesText: "Zona A (Pangan), Zona B (Mushaf), Zona C (Busana)",
    notes: "",
  });

  const handleOpenAdd = () => {
    setEditingWh(null);
    setFormData({
      code: `GUD-${Math.random().toString(36).substring(2, 5).toUpperCase()}`,
      name: "",
      type: "CENTRAL_HUB",
      address: "",
      city: "",
      managerName: "",
      managerPhone: "",
      capacitySqM: 500,
      maxPallets: 300,
      currentOccupancyPercent: 40,
      zonesText: "Zona A (Pangan), Zona B (Mushaf), Zona C (Busana)",
      notes: "",
    });
    setShowModal(true);
  };

  const handleOpenEdit = (wh: Warehouse) => {
    setEditingWh(wh);
    setFormData({
      code: wh.code,
      name: wh.name,
      type: wh.type,
      address: wh.address,
      city: wh.city,
      managerName: wh.managerName,
      managerPhone: wh.managerPhone,
      capacitySqM: wh.capacitySqM,
      maxPallets: wh.maxPallets,
      currentOccupancyPercent: wh.currentOccupancyPercent,
      zonesText: wh.zones.join(", "),
      notes: wh.notes || "",
    });
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const zones = formData.zonesText
      .split(",")
      .map((z) => z.trim())
      .filter((z) => z.length > 0);

    if (editingWh) {
      updateWarehouse(editingWh.id, {
        code: formData.code,
        name: formData.name,
        type: formData.type,
        address: formData.address,
        city: formData.city,
        managerName: formData.managerName,
        managerPhone: formData.managerPhone,
        capacitySqM: Number(formData.capacitySqM),
        maxPallets: Number(formData.maxPallets),
        currentOccupancyPercent: Number(formData.currentOccupancyPercent),
        zones,
        notes: formData.notes,
      });
    } else {
      addWarehouse({
        code: formData.code,
        name: formData.name,
        type: formData.type,
        address: formData.address,
        city: formData.city,
        managerName: formData.managerName,
        managerPhone: formData.managerPhone,
        capacitySqM: Number(formData.capacitySqM),
        maxPallets: Number(formData.maxPallets),
        currentOccupancyPercent: Number(formData.currentOccupancyPercent),
        zones,
        notes: formData.notes,
      });
    }
    setShowModal(false);
  };

  const filteredWarehouses = warehouses.filter(
    (w) =>
      w.name.toLowerCase().includes(search.toLowerCase()) ||
      w.city.toLowerCase().includes(search.toLowerCase()) ||
      w.code.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="h-6 w-6 text-emerald-500" />
            Manajemen Fasilitas Multi-Gudang Fisik
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Konfigurasi pusat distribusi, zonasi rak/pallet, PIC pengelola, dan kapasitas penampungan.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter nama / kota gudang..."
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-3.5 py-2 rounded-xl shadow-sm transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Gudang Baru</span>
          </button>
        </div>
      </div>

      {/* Warehouses Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {filteredWarehouses.map((wh) => {
          // Calculate stock in this warehouse
          const totalUnitsInWh = products.reduce((acc, p) => acc + (p.stocks[wh.id] || 0), 0);
          const totalValuationInWh = products.reduce(
            (acc, p) => acc + (p.stocks[wh.id] || 0) * p.unitCost,
            0
          );
          const isSelected = selectedWhDetail?.id === wh.id;

          return (
            <div
              key={wh.id}
              onClick={() => {
                setSelectedWhDetail(wh);
                setZoneFilterLabel(null);
                setZoneFilterProductIds(null);
              }}
              className={`cursor-pointer bg-white dark:bg-slate-900 border rounded-2xl p-5 shadow-sm transition-all flex flex-col justify-between ${
                isSelected
                  ? "ring-2 ring-emerald-500 border-emerald-500 dark:border-emerald-500"
                  : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    {wh.code}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenEdit(wh);
                      }}
                      className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                      title="Edit Gudang"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    {warehouses.length > 1 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (confirm(`Hapus gudang '${wh.name}'? Pastikan stok sudah dialihkan.`)) {
                            deleteWarehouse(wh.id);
                          }
                        }}
                        className="p-1 hover:bg-red-50 dark:hover:bg-red-950/40 rounded text-slate-400 hover:text-red-600"
                        title="Hapus Gudang"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="font-bold text-sm text-slate-900 dark:text-white mt-2 leading-snug">
                  {wh.name}
                </h3>

                <span className="inline-block mt-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  {getWarehouseTypeLabel(wh.type)}
                </span>

                <div className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                  <div className="flex items-start gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{wh.address}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      PIC: {wh.managerName}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="font-mono text-[11px]">{wh.managerPhone}</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Okupansi Gudang:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">
                    {wh.currentOccupancyPercent}%
                  </span>
                </div>
                <div className="bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      wh.currentOccupancyPercent > 80
                        ? "bg-rose-500"
                        : wh.currentOccupancyPercent > 60
                        ? "bg-amber-500"
                        : "bg-emerald-500"
                    }`}
                    style={{ width: `${wh.currentOccupancyPercent}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                  <span>{formatNumber(totalUnitsInWh)} Unit Fisik</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(totalValuationInWh)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive Visual Zone & Picking Lane Heatmap */}
      {activeWh && (
        <WarehouseZoneHeatmap
          warehouse={activeWh}
          products={products}
          logs={logs}
          transfers={transfers}
          activeZoneFilterLabel={zoneFilterLabel}
          onFilterTableByZone={(label, productIds) => {
            setZoneFilterLabel(label);
            setZoneFilterProductIds(productIds);
          }}
        />
      )}

      {/* Detailed Stock View for Selected Warehouse */}
      {activeWh && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Stok &amp; Tata Letak Rak: {activeWh.name} ({activeWh.city})
                </h2>
                <button
                  onClick={() => setActiveWarehouseId(activeWh.id)}
                  className="text-xs bg-slate-100 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 font-semibold px-3 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 whitespace-nowrap shrink-0"
                >
                  Jadikan Filter Aktif
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Kapasitas: {activeWh.capacitySqM} m² · Maksimal {activeWh.maxPallets} Pallet · Catatan: {activeWh.notes || "-"}
              </p>
            </div>

            {zoneFilterLabel ? (
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  Filter Zona: {zoneFilterLabel}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setZoneFilterLabel(null);
                    setZoneFilterProductIds(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Tampilkan Semua</span>
                </button>
              </div>
            ) : (
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {activeWh.zones.join(" · ")}
              </div>
            )}
          </div>

          {/* Table of items in this warehouse */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                  <th className="py-3 px-3">SKU &amp; Nama Barang</th>
                  <th className="py-3 px-3">Kategori</th>
                  <th className="py-3 px-3">Lokasi Rak / Bin</th>
                  <th className="py-3 px-3">Satuan</th>
                  <th className="py-3 px-3 text-right">Stok Fisik Tersedia</th>
                  <th className="py-3 px-3 text-right">Harga Pokok (HPP)</th>
                  <th className="py-3 px-3 text-right">Subtotal Nilai Aset</th>
                  <th className="py-3 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(zoneFilterProductIds
                  ? products.filter((p) => zoneFilterProductIds.includes(p.id))
                  : products
                ).map((prod) => {
                  const stockInThisWh = prod.stocks[activeWh.id] || 0;
                  const isLow = stockInThisWh <= prod.minStockAlert;
                  const subtotal = stockInThisWh * prod.unitCost;

                  return (
                    <tr key={prod.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900 dark:text-white">{prod.name}</div>
                        <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                          {prod.sku} • Barcode: {prod.barcode}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold border ${getCategoryBadgeColor(prod.category)}`}>
                          {getCategoryLabel(prod.category)}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-400">
                        {prod.defaultRack || "Rak Umum"}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-600 dark:text-slate-300">{prod.unit}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {formatNumber(stockInThisWh)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-600 dark:text-slate-400">
                        {formatCurrency(prod.unitCost)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {formatCurrency(subtotal)}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {stockInThisWh === 0 ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            Kosong (0)
                          </span>
                        ) : isLow ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300">
                            Menipis
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                            Cukup
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Warehouse Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Building2 className="h-5 w-5 text-emerald-500" />
                {editingWh ? "Edit Fasilitas Gudang Fisik" : "Tambah Gudang Fisik Baru"}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kode Gudang (WMS Code)
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    placeholder="Contoh: GUD-PST-JKT"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tipe Fasilitas Logistik
                  </label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value as WarehouseType })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                  >
                    <option value="CENTRAL_HUB">Hub Logistik Utama (Central Hub)</option>
                    <option value="REGIONAL_DEPOT">Depot Wilayah / Cabang</option>
                    <option value="MASJID_DISTRIBUTION">Titik Distribusi Masjid / Amanah</option>
                    <option value="COLD_STORAGE">Cold Chain & Dry Storage</option>
                    <option value="EMERGENCY_LOGISTICS">Posko Tanggap Darurat Bencana</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Resmi Gudang
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Contoh: Gudang Logistik Amanah Masjid Raya"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Kota / Wilayah
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    placeholder="Contoh: Bandung"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Alamat Lengkap
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="Jl. Asia Afrika No. 12"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nama Penanggung Jawab (PIC / Kepala Gudang)
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.managerName}
                    onChange={(e) => setFormData({ ...formData, managerName: e.target.value })}
                    placeholder="Contoh: H. Ridwan Hakim"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    No. Handphone / WhatsApp PIC
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.managerPhone}
                    onChange={(e) => setFormData({ ...formData, managerPhone: e.target.value })}
                    placeholder="0813-2234-9988"
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Luas (m²)
                  </label>
                  <input
                    type="number"
                    value={formData.capacitySqM}
                    onChange={(e) => setFormData({ ...formData, capacitySqM: Number(e.target.value) })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Maks. Pallet
                  </label>
                  <input
                    type="number"
                    value={formData.maxPallets}
                    onChange={(e) => setFormData({ ...formData, maxPallets: Number(e.target.value) })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    % Okupansi
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={formData.currentOccupancyPercent}
                    onChange={(e) => setFormData({ ...formData, currentOccupancyPercent: Number(e.target.value) })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Daftar Zonasi / Rak (Pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={formData.zonesText}
                  onChange={(e) => setFormData({ ...formData, zonesText: e.target.value })}
                  placeholder="Zona A (Pangan), Zona B (Mushaf), Zona C (Busana)"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Catatan Fasilitas / SOP Khusus
                </label>
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Akses truk tronton, ketentuan suhu, atau jam operasional penerimaan..."
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-sm"
                >
                  {editingWh ? "Simpan Perubahan" : "Buat Gudang"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
