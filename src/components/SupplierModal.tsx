import React, { useState, useEffect } from "react";
import { Supplier, SupplierCategory, PaymentTerm, SupplierStatus, SuppliedItem } from "../types";
import { useLogistics } from "../context/LogisticsContext";
import {
  Building2,
  X,
  Plus,
  Trash2,
  ShieldCheck,
  CreditCard,
  Clock,
  Phone,
  Mail,
  MapPin,
  Star,
  CheckCircle2,
} from "lucide-react";

interface SupplierModalProps {
  isOpen: boolean;
  onClose: () => void;
  supplierToEdit?: Supplier | null;
}

export const SupplierModal: React.FC<SupplierModalProps> = ({
  isOpen,
  onClose,
  supplierToEdit,
}) => {
  const { products, addSupplier, updateSupplier, suppliers } = useLogistics();

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState<SupplierCategory>("SEMBAKO_PANGAN");
  const [status, setStatus] = useState<SupplierStatus>("ACTIVE");
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Jakarta");
  const [isHalalCertified, setIsHalalCertified] = useState(true);
  const [halalCertificateNumber, setHalalCertificateNumber] = useState("");
  const [halalCertValidUntil, setHalalCertValidUntil] = useState("2028-12-31");
  const [halalCertAuthority, setHalalCertAuthority] = useState("BPJPH Kemenag RI / LPPOM MUI");
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerm>("NET_30");
  const [bankName, setBankName] = useState("Bank Syariah Indonesia (BSI)");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankAccountHolder, setBankAccountHolder] = useState("");
  const [taxId, setTaxId] = useState("");
  const [averageLeadTimeDays, setAverageLeadTimeDays] = useState(3);
  const [rating, setRating] = useState(5.0);
  const [notes, setNotes] = useState("");
  const [suppliedItems, setSuppliedItems] = useState<SuppliedItem[]>([]);

  useEffect(() => {
    if (supplierToEdit) {
      setCode(supplierToEdit.code);
      setName(supplierToEdit.name);
      setCategory(supplierToEdit.category);
      setStatus(supplierToEdit.status);
      setContactPerson(supplierToEdit.contactPerson);
      setPhone(supplierToEdit.phone);
      setEmail(supplierToEdit.email);
      setAddress(supplierToEdit.address);
      setCity(supplierToEdit.city);
      setIsHalalCertified(supplierToEdit.isHalalCertified);
      setHalalCertificateNumber(supplierToEdit.halalCertificateNumber || "");
      setHalalCertValidUntil(supplierToEdit.halalCertValidUntil || "");
      setHalalCertAuthority(supplierToEdit.halalCertAuthority || "BPJPH Kemenag RI / LPPOM MUI");
      setPaymentTerms(supplierToEdit.paymentTerms);
      setBankName(supplierToEdit.bankName || "Bank Syariah Indonesia (BSI)");
      setBankAccountNumber(supplierToEdit.bankAccountNumber || "");
      setBankAccountHolder(supplierToEdit.bankAccountHolder || "");
      setTaxId(supplierToEdit.taxId || "");
      setAverageLeadTimeDays(supplierToEdit.averageLeadTimeDays);
      setRating(supplierToEdit.rating);
      setNotes(supplierToEdit.notes || "");
      setSuppliedItems(supplierToEdit.suppliedItems || []);
    } else {
      // Auto-generate supplier code
      const nextNum = (suppliers.length + 1).toString().padStart(2, "0");
      setCode(`SUP-VND-${nextNum}`);
      setName("");
      setCategory("SEMBAKO_PANGAN");
      setStatus("ACTIVE");
      setContactPerson("");
      setPhone("");
      setEmail("");
      setAddress("");
      setCity("Jakarta");
      setIsHalalCertified(true);
      setHalalCertificateNumber(`ID31110000${Math.floor(10000 + Math.random() * 90000)}`);
      setHalalCertValidUntil("2028-12-31");
      setHalalCertAuthority("BPJPH Kemenag RI / LPPOM MUI");
      setPaymentTerms("NET_30");
      setBankName("Bank Syariah Indonesia (BSI)");
      setBankAccountNumber("");
      setBankAccountHolder("");
      setTaxId("");
      setAverageLeadTimeDays(3);
      setRating(5.0);
      setNotes("");
      setSuppliedItems([]);
    }
  }, [supplierToEdit, isOpen, suppliers.length]);

  if (!isOpen) return null;

  const handleAddSuppliedItem = () => {
    if (products.length === 0) return;
    const firstProd = products[0];
    const newItem: SuppliedItem = {
      productId: firstProd.id,
      productName: firstProd.name,
      sku: firstProd.sku,
      unitPrice: firstProd.price * 0.85, // estimated procurement cost
      moq: 10,
      leadTimeDays: averageLeadTimeDays,
    };
    setSuppliedItems([...suppliedItems, newItem]);
  };

  const handleRemoveSuppliedItem = (index: number) => {
    setSuppliedItems(suppliedItems.filter((_, idx) => idx !== index));
  };

  const handleProductSelect = (index: number, prodId: string) => {
    const prod = products.find((p) => p.id === prodId);
    if (!prod) return;
    const updated = [...suppliedItems];
    updated[index] = {
      ...updated[index],
      productId: prod.id,
      productName: prod.name,
      sku: prod.sku,
      unitPrice: prod.price * 0.85,
    };
    setSuppliedItems(updated);
  };

  const handleItemFieldChange = (
    index: number,
    field: keyof SuppliedItem,
    value: any
  ) => {
    const updated = [...suppliedItems];
    updated[index] = {
      ...updated[index],
      [field]: value,
    };
    setSuppliedItems(updated);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const payload = {
      code,
      name,
      category,
      status,
      contactPerson,
      phone,
      email,
      address,
      city,
      isHalalCertified,
      halalCertificateNumber: isHalalCertified ? halalCertificateNumber : undefined,
      halalCertValidUntil: isHalalCertified ? halalCertValidUntil : undefined,
      halalCertAuthority: isHalalCertified ? halalCertAuthority : undefined,
      paymentTerms,
      bankName,
      bankAccountNumber,
      bankAccountHolder,
      taxId,
      averageLeadTimeDays: Number(averageLeadTimeDays),
      rating: Number(rating),
      onTimeDeliveryRate: supplierToEdit ? supplierToEdit.onTimeDeliveryRate : 100,
      notes,
      suppliedItems,
    };

    if (supplierToEdit) {
      updateSupplier(supplierToEdit.id, payload);
    } else {
      addSupplier(payload);
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-3xl w-full shadow-2xl overflow-hidden my-6 max-h-[92vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
                {supplierToEdit ? "Edit Data Pemasok (Vendor)" : "Tambah Pemasok Baru (Vendor Partner)"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Kelola profil vendor pengadaan, verifikasi Halal, kontak, & estimasi lead time
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-6 text-xs">
          {/* Section 1: Profil Dasar & Kategori */}
          <div>
            <h4 className="font-bold text-slate-800 dark:text-slate-200 text-xs uppercase tracking-wider mb-3 flex items-center gap-1.5 pb-1 border-b border-slate-200 dark:border-slate-800">
              <Building2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>1. Informasi Pokok Vendor</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Kode Pemasok *
                </label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="SUP-VND-01"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl font-mono bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Perusahaan / Vendor *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="PT Berkah Pangan Mandiri"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Kategori Utama *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SupplierCategory)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="SEMBAKO_PANGAN">Sembako & Pangan Beras</option>
                  <option value="BUKU_DAN_ALQURAN">Buku & Al-Qur'an Terjemah</option>
                  <option value="PERLENGKAPAN_IBADAH">Perlengkapan Ibadah & Karpet</option>
                  <option value="MEDIS_DAN_SANITASI">Medis & Sanitasi Higienis</option>
                  <option value="KEMASAN_DAN_LOGISTIK">Kemasan Box & Plastik</option>
                  <option value="TEKSTIL_DAN_PAKAIAN">Tekstil & Busana Muslim</option>
                  <option value="LAINNYA">Lainnya</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Status Kemitraan *
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as SupplierStatus)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="ACTIVE">Aktif (Active)</option>
                  <option value="PREFERRED_PARTNER">Mitra Prioritas (Preferred)</option>
                  <option value="UNDER_REVIEW">Dalam Evaluasi (Under Review)</option>
                  <option value="INACTIVE">Non-Aktif (Inactive)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Rata-rata Lead Time (Hari) *
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    max="60"
                    required
                    value={averageLeadTimeDays}
                    onChange={(e) => setAverageLeadTimeDays(parseInt(e.target.value) || 1)}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                  />
                  <Clock className="h-4 w-4 text-slate-400 absolute right-3 top-2.5" />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Kontak & Alamat */}
          <div>
            <h4 className="font-bold text-slate-800 dark:text-slate-200 text-xs uppercase tracking-wider mb-3 flex items-center gap-1.5 pb-1 border-b border-slate-200 dark:border-slate-800">
              <Phone className="h-3.5 w-3.5 text-emerald-600" />
              <span>2. Kontak & Lokasi Vendor</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Contact Person (U.P.) *
                </label>
                <input
                  type="text"
                  required
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  placeholder="H. Burhanudin / Bpk. Yudi"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  No. Telepon / WhatsApp *
                </label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0812-8899-1122"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Email Vendor *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="sales@berkahpangan.co.id"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Alamat Kantor / Pabrik *
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Kawasan Industri Pulogadung Blok B No. 12"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Kota / Wilayah *
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Jakarta Timur"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Kepatuhan Halal */}
          <div className="bg-emerald-50/50 dark:bg-emerald-950/20 p-4 rounded-xl border border-emerald-200 dark:border-emerald-800/50">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-bold text-emerald-900 dark:text-emerald-200 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>3. Verifikasi & Sertifikasi Halal</span>
              </h4>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isHalalCertified}
                  onChange={(e) => setIsHalalCertified(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                />
                <span className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                  Vendor Memiliki Sertifikasi Halal
                </span>
              </label>
            </div>

            {isHalalCertified && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    No. Sertifikat Halal
                  </label>
                  <input
                    type="text"
                    value={halalCertificateNumber}
                    onChange={(e) => setHalalCertificateNumber(e.target.value)}
                    placeholder="ID3111000012345"
                    className="w-full px-3 py-2 border border-emerald-300 dark:border-emerald-700 rounded-xl bg-white dark:bg-slate-800 font-mono text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Masa Berlaku Sertifikat
                  </label>
                  <input
                    type="date"
                    value={halalCertValidUntil}
                    onChange={(e) => setHalalCertValidUntil(e.target.value)}
                    className="w-full px-3 py-2 border border-emerald-300 dark:border-emerald-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Lembaga Penerbit
                  </label>
                  <input
                    type="text"
                    value={halalCertAuthority}
                    onChange={(e) => setHalalCertAuthority(e.target.value)}
                    placeholder="BPJPH Kemenag RI / LPPOM MUI"
                    className="w-full px-3 py-2 border border-emerald-300 dark:border-emerald-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Section 4: Komersial & Pembayaran */}
          <div>
            <h4 className="font-bold text-slate-800 dark:text-slate-200 text-xs uppercase tracking-wider mb-3 flex items-center gap-1.5 pb-1 border-b border-slate-200 dark:border-slate-800">
              <CreditCard className="h-3.5 w-3.5 text-emerald-600" />
              <span>4. Ketentuan Pembayaran & Rekening Bank</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Termin Pembayaran *
                </label>
                <select
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value as PaymentTerm)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="NET_7">NET 7 Hari</option>
                  <option value="NET_14">NET 14 Hari</option>
                  <option value="NET_30">NET 30 Hari (Standar)</option>
                  <option value="NET_60">NET 60 Hari</option>
                  <option value="COD">Cash On Delivery (COD)</option>
                  <option value="ADVANCE_PAYMENT">Uang Muka / Di Depan</option>
                  <option value="DP_50_PERCENT">DP 50% + Pelunasan Penerimaan</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Bank Rekening
                </label>
                <input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="Bank Syariah Indonesia (BSI)"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nomor Rekening
                </label>
                <input
                  type="text"
                  value={bankAccountNumber}
                  onChange={(e) => setBankAccountNumber(e.target.value)}
                  placeholder="7123-4567-890"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl font-mono bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Atas Nama Rekening
                </label>
                <input
                  type="text"
                  value={bankAccountHolder}
                  onChange={(e) => setBankAccountHolder(e.target.value)}
                  placeholder="PT Berkah Pangan Mandiri"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  NPWP / Tax ID
                </label>
                <input
                  type="text"
                  value={taxId}
                  onChange={(e) => setTaxId(e.target.value)}
                  placeholder="01.234.567.8-012.000"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl font-mono bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Rating Vendor (1 - 5)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    max="5"
                    value={rating}
                    onChange={(e) => setRating(parseFloat(e.target.value) || 5.0)}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
                  />
                  <div className="flex items-center text-amber-500">
                    <Star className="h-4 w-4 fill-amber-400" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 5: Pemetaan Katalog Barang yang Dipasok */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-bold text-slate-800 dark:text-slate-200 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>5. Katalog Barang yang Dipasok Vendor Ini ({suppliedItems.length} Item)</span>
              </h4>
              <button
                type="button"
                onClick={handleAddSuppliedItem}
                className="flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>+ Tambah Barang dari Master</span>
              </button>
            </div>

            {suppliedItems.length === 0 ? (
              <div className="p-4 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl text-center text-slate-500 text-xs">
                Belum ada barang yang dipetakan ke vendor ini. Klik tombol di atas untuk menambah item pasokan.
              </div>
            ) : (
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-800">
                      <th className="py-2 px-3">Pilih Produk Master</th>
                      <th className="py-2 px-3 w-36">Harga Beli Supplier (Rp)</th>
                      <th className="py-2 px-3 w-24">MOQ (Min)</th>
                      <th className="py-2 px-3 w-28">Lead Time (Hari)</th>
                      <th className="py-2 px-3 w-10 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {suppliedItems.map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2 px-3">
                          <select
                            value={item.productId}
                            onChange={(e) => handleProductSelect(idx, e.target.value)}
                            className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                          >
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>
                                [{p.sku}] {p.name} ({p.unit})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            min="0"
                            value={item.unitPrice}
                            onChange={(e) =>
                              handleItemFieldChange(idx, "unitPrice", parseFloat(e.target.value) || 0)
                            }
                            className="w-full px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg text-right font-mono text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            min="1"
                            value={item.moq}
                            onChange={(e) =>
                              handleItemFieldChange(idx, "moq", parseInt(e.target.value) || 1)
                            }
                            className="w-full px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg text-center text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            min="1"
                            value={item.leadTimeDays || averageLeadTimeDays}
                            onChange={(e) =>
                              handleItemFieldChange(idx, "leadTimeDays", parseInt(e.target.value) || 1)
                            }
                            className="w-full px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg text-center text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800"
                          />
                        </td>
                        <td className="py-2 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveSuppliedItem(idx)}
                            className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Section 6: Catatan Tambahan */}
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Catatan Khusus Kemitraan & Perjanjian
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Diskon volume 5% untuk order di atas 100 sak, sertifikat Halal diperbarui berkala"
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold rounded-xl transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition-all shadow-md hover:shadow-lg"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{supplierToEdit ? "Simpan Perubahan Vendor" : "Daftarkan Vendor Baru"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
