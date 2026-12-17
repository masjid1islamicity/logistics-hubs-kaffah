import {
  Product,
  ProductCategory,
  SkuConventionStyle,
  SkuGeneratorInput,
  SkuSegment,
  SkuSuggestion,
  CatalogConsistencyAuditResult,
} from "../types";

// Category standard codes & abbreviations
export const CATEGORY_SKU_CODES: Record<ProductCategory, { code: string; shortCode: string; gs1Code: string; defaultRack: string }> = {
  SEMBAKO_PANGAN: { code: "SMB", shortCode: "FD", gs1Code: "01", defaultRack: "Zona A / Rak 01" },
  ALQURAN_LITERATUR: { code: "ALQ", shortCode: "BK", gs1Code: "02", defaultRack: "Zona B / Rak 02" },
  PERLENGKAPAN_IBADAH: { code: "IBD", shortCode: "IB", gs1Code: "03", defaultRack: "Zona C / Rak 01" },
  LOGISTIK_BANTUAN_MEDIS: { code: "MED", shortCode: "MD", gs1Code: "04", defaultRack: "Zona D / Rak 01" },
  KEBERSIHAN_FASILITAS: { code: "KBH", shortCode: "CL", gs1Code: "05", defaultRack: "Zona E / Rak 01" },
  PERLENGKAPAN_UMUM: { code: "UMM", shortCode: "GN", gs1Code: "06", defaultRack: "Zona F / Rak 01" },
};

// Known popular brands in Indonesian Islamic & Humanitarian Logistics
export const KNOWN_BRANDS_DICTIONARY: Record<string, string> = {
  sania: "SAN",
  bimoli: "BIM",
  filma: "FLM",
  gulaku: "GLK",
  "segitiga biru": "SGB",
  cakra: "CKR",
  indomie: "IDM",
  sedap: "SDP",
  sedaap: "SDP",
  syamil: "SYA",
  madina: "MAD",
  cordoba: "CRD",
  kemenag: "KMN",
  rabbani: "RBN",
  elzatta: "ELZ",
  wadimor: "WDM",
  gajah: "GDG",
  atlas: "ATL",
  unilever: "UNL",
  dettol: "DTL",
  "dompet dhuafa": "DDH",
  baznas: "BZN",
  act: "ACT",
  lazismu: "LZM",
  lazisnu: "LZN",
  lifebuoy: "LFB",
  wardah: "WRD",
  sos: "SOS",
};

// Clean string to standardized abbreviation (3-4 uppercase characters)
export function abbreviateText(text: string, maxLength: number = 3): string {
  if (!text) return "GEN";
  const clean = text.trim().toLowerCase();
  
  // Check known dictionary first
  for (const [key, code] of Object.entries(KNOWN_BRANDS_DICTIONARY)) {
    if (clean.includes(key)) return code;
  }

  // Remove common Indonesian stop words
  const words = clean
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .filter((w) => w && !["dan", "atau", "yg", "yang", "di", "ke", "untuk", "dari"].includes(w));

  if (words.length === 0) return "GEN";

  if (words.length >= 3) {
    return (words[0][0] + words[1][0] + words[2][0]).toUpperCase();
  }
  if (words.length === 2) {
    const firstTwo = words[0].slice(0, 2);
    const secondOne = words[1].slice(0, 1);
    return (firstTwo + secondOne).toUpperCase();
  }

  // Single word: remove vowels if long, or pick consonants
  const single = words[0];
  if (single.length <= maxLength) return single.toUpperCase();
  
  const consonants = single.replace(/[aeiou]/g, "");
  if (consonants.length >= maxLength) {
    return consonants.slice(0, maxLength).toUpperCase();
  }

  return single.slice(0, maxLength).toUpperCase();
}

// Clean and normalize size / volume / weight
export function normalizeSizeCode(sizeInput: string): { code: string; label: string } {
  if (!sizeInput) return { code: "STD", label: "Ukuran Standar" };
  const clean = sizeInput.trim().toUpperCase();

  // Common patterns
  if (/25\s*KG/i.test(clean)) return { code: "25K", label: "25 Kilogram" };
  if (/5\s*KG/i.test(clean)) return { code: "05K", label: "5 Kilogram" };
  if (/10\s*KG/i.test(clean)) return { code: "10K", label: "10 Kilogram" };
  if (/1\s*KG/i.test(clean)) return { code: "01K", label: "1 Kilogram" };
  if (/2\s*L/i.test(clean) || /2\s*LTR/i.test(clean) || /2\s*LITER/i.test(clean)) return { code: "02L", label: "2 Liter" };
  if (/1\s*L/i.test(clean) || /1\s*LTR/i.test(clean) || /1\s*LITER/i.test(clean)) return { code: "01L", label: "1 Liter" };
  if (/500\s*ML/i.test(clean)) return { code: "500M", label: "500 Mililiter" };
  if (/A5/i.test(clean)) return { code: "A5", label: "Format Buku A5" };
  if (/A4/i.test(clean)) return { code: "A4", label: "Format Buku A4" };
  if (/B5/i.test(clean)) return { code: "B5", label: "Format Buku B5" };
  if (/XL/i.test(clean)) return { code: "XL", label: "Extra Large" };
  if (/XXL/i.test(clean)) return { code: "2XL", label: "Double Extra Large" };
  if (/L/i.test(clean) && !/LITER/i.test(clean)) return { code: "L", label: "Ukuran Large" };
  if (/M/i.test(clean)) return { code: "M", label: "Ukuran Medium" };
  if (/S/i.test(clean)) return { code: "S", label: "Ukuran Small" };
  if (/JUMBO/i.test(clean)) return { code: "JMB", label: "Jumbo" };

  const compact = clean.replace(/[^A-Z0-9]/g, "").slice(0, 4);
  return { code: compact || "STD", label: sizeInput };
}

// Generate deterministic EAN-13 barcode with valid check digit
export function generateEAN13FromSku(sku: string): string {
  // Indonesian country code prefix: 899
  let hash = 0;
  for (let i = 0; i < sku.length; i++) {
    hash = (hash * 31 + sku.charCodeAt(i)) % 1000000000;
  }
  const paddedNine = String(hash).padStart(9, "0");
  const first12 = `899${paddedNine}`;

  // Calculate EAN-13 Check Digit
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const digit = parseInt(first12[i], 10);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return `${first12}${checkDigit}`;
}

// Local smart deterministic SKU Generator
export function generateLocalStandardizedSku(input: SkuGeneratorInput): {
  standardizedTitle: string;
  suggestions: SkuSuggestion[];
} {
  const prefix = (input.customPrefix || "ISL").trim().toUpperCase();
  const catConfig = CATEGORY_SKU_CODES[input.category] || CATEGORY_SKU_CODES.SEMBAKO_PANGAN;
  const brandCode = abbreviateText(input.brandOrPublisher || "Umum", 3);
  const typeCode = abbreviateText(input.variantOrType || input.productName || "Item", 3);
  const sizeInfo = normalizeSizeCode(input.sizeOrWeight || "");

  const brandName = input.brandOrPublisher?.trim() || "";
  const typeName = input.variantOrType?.trim() || input.productName?.trim() || "Produk";
  const sizeLabel = input.sizeOrWeight?.trim() || "";
  const unitLabel = input.packagingUnit || "Pcs";

  // Build Clean Standardized Product Title: [Brand] [Product/Type] [Size/Variant] ([Unit])
  let standardizedTitle = "";
  if (brandName && !typeName.toLowerCase().includes(brandName.toLowerCase())) {
    standardizedTitle += `${brandName} `;
  }
  standardizedTitle += typeName;
  if (sizeLabel && !typeName.toLowerCase().includes(sizeLabel.toLowerCase())) {
    standardizedTitle += ` (${sizeLabel})`;
  }
  if (input.isHalalCertified) {
    standardizedTitle += " - Halal Certified";
  }

  // 1. ENTERPRISE SEGMENTED (e.g. ISL-SMB-SAN-MIN-02L)
  const enterpriseSku = `${prefix}-${catConfig.code}-${brandCode}-${typeCode}-${sizeInfo.code}`;
  const enterpriseSegments: SkuSegment[] = [
    { label: "Prefix Organisasi", code: prefix, meaning: "Islamicity Hub" },
    { label: "Kategori Logistik", code: catConfig.code, meaning: input.category.replace(/_/g, " ") },
    { label: "Brand / Penerbit", code: brandCode, meaning: brandName || "Master Brand" },
    { label: "Tipe / Item", code: typeCode, meaning: typeName },
    { label: "Varian / Ukuran", code: sizeInfo.code, meaning: sizeInfo.label },
  ];

  // 2. COMPACT ALPHANUMERIC (e.g. SMB-SAN-MN02L)
  const compactSku = `${catConfig.code}-${brandCode}-${typeCode.slice(0, 2)}${sizeInfo.code}`;
  const compactSegments: SkuSegment[] = [
    { label: "Kategori", code: catConfig.code, meaning: input.category.replace(/_/g, " ") },
    { label: "Brand", code: brandCode, meaning: brandName || "Brand" },
    { label: "Tipe & Ukuran", code: `${typeCode.slice(0, 2)}${sizeInfo.code}`, meaning: `${typeName} ${sizeInfo.label}` },
  ];

  // 3. GS1 RETAIL ALIGNED (e.g. ISL-FD-SAN-02L)
  const gs1Sku = `${prefix}-${catConfig.shortCode}-${brandCode}-${sizeInfo.code}`;
  const gs1Segments: SkuSegment[] = [
    { label: "Prefix Global", code: prefix, meaning: "GS1 Global Identity" },
    { label: "Sub-Class", code: catConfig.shortCode, meaning: `GS1 Class ${catConfig.gs1Code}` },
    { label: "Brand Index", code: brandCode, meaning: brandName || "Manufacturer" },
    { label: "Attribute Code", code: sizeInfo.code, meaning: sizeInfo.label },
  ];

  // 4. HALAL COMPLIANCE PREFIX (e.g. HL-SMB-SAN-MIN2L)
  const halalPrefix = input.isHalalCertified ? "HL" : "GEN";
  const halalSku = `${halalPrefix}-${catConfig.code}-${brandCode}-${typeCode}${sizeInfo.code}`;
  const halalSegments: SkuSegment[] = [
    { label: "Status Halal", code: halalPrefix, meaning: input.isHalalCertified ? "Tersertifikasi Halal MUI/BPJPH" : "Reguler / Non-Halal" },
    { label: "Kategori", code: catConfig.code, meaning: input.category.replace(/_/g, " ") },
    { label: "Brand", code: brandCode, meaning: brandName || "Produsen" },
    { label: "Spesifikasi", code: `${typeCode}${sizeInfo.code}`, meaning: `${typeName} ${sizeInfo.label}` },
  ];

  const suggestions: SkuSuggestion[] = [
    {
      id: "sug-enterprise",
      sku: enterpriseSku,
      style: "ENTERPRISE_SEGMENTED",
      styleName: "Enterprise Hierarki Segmen (Rekomendasi Utama)",
      standardizedName: standardizedTitle,
      explanation: "Standar hierarki WMS terbaik dengan 5 segmen terstruktur (Prefix, Kategori, Brand, Tipe, Varian/Ukuran). Memudahkan sorting rak fisik & picking list.",
      segments: enterpriseSegments,
      confidenceScore: 99,
      recommendedRack: catConfig.defaultRack,
      suggestedBarcode: generateEAN13FromSku(enterpriseSku),
      suggestedUnit: (unitLabel as any) || "Pcs",
    },
    {
      id: "sug-compact",
      sku: compactSku,
      style: "COMPACT_ALPHANUMERIC",
      styleName: "Ringkas & Padat (Compact Alphanumeric)",
      standardizedName: standardizedTitle,
      explanation: "Format ringkas tanpa prefix organisasi. Sangat hemat karakter untuk dicetak pada stiker thermal label kecil (40x20mm) atau barcode scanner mini.",
      segments: compactSegments,
      confidenceScore: 94,
      recommendedRack: catConfig.defaultRack,
      suggestedBarcode: generateEAN13FromSku(compactSku),
      suggestedUnit: (unitLabel as any) || "Pcs",
    },
    {
      id: "sug-gs1",
      sku: gs1Sku,
      style: "GS1_RETAIL_ALIGNED",
      styleName: "Standar Retail & FMCG (GS1 Aligned)",
      standardizedName: standardizedTitle,
      explanation: "Mengadopsi taksonomi 2-huruf GS1 Global Classification. Sangat cocok untuk integrasi POS ritel modern, marketplace, dan sistem logistik eksternal.",
      segments: gs1Segments,
      confidenceScore: 92,
      recommendedRack: catConfig.defaultRack,
      suggestedBarcode: generateEAN13FromSku(gs1Sku),
      suggestedUnit: (unitLabel as any) || "Pcs",
    },
    {
      id: "sug-halal",
      sku: halalSku,
      style: "HALAL_COMPLIANCE",
      styleName: "Kepatuhan Sertifikasi Halal (Halal-First)",
      standardizedName: standardizedTitle,
      explanation: "Mengedepankan penandaan sertifikasi Halal (HL) di segmen terdepan untuk memastikan integritas Halal Supply Chain & segregasi penempatan gudang.",
      segments: halalSegments,
      confidenceScore: 95,
      recommendedRack: catConfig.defaultRack,
      suggestedBarcode: generateEAN13FromSku(halalSku),
      suggestedUnit: (unitLabel as any) || "Pcs",
    },
  ];

  return {
    standardizedTitle,
    suggestions,
  };
}

// Request AI SKU generation from server endpoint with fallback
export async function requestAISkuSuggestions(input: SkuGeneratorInput): Promise<{
  standardizedTitle: string;
  suggestions: SkuSuggestion[];
  isAiGenerated: boolean;
}> {
  try {
    const response = await fetch("/api/ai/generate-sku", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });

    if (response.ok) {
      const json = await response.json();
      if (json.success && json.data && Array.isArray(json.data.suggestions) && json.data.suggestions.length > 0) {
        // AI generated successfully
        const aiSuggestions: SkuSuggestion[] = json.data.suggestions.map((sug: any, idx: number) => ({
          id: sug.id || `ai-sug-${idx}`,
          sku: sug.sku.toUpperCase(),
          style: sug.style || "ENTERPRISE_SEGMENTED",
          styleName: sug.styleName || "AI Enterprise Suggestion",
          standardizedName: sug.standardizedName || json.data.standardizedTitle || input.productName || "Produk Standar",
          explanation: sug.explanation || "Rekomendasi kecerdasan buatan untuk konsistensi katalog WMS.",
          segments: sug.segments || [
            { label: "SKU Segmen", code: sug.sku, meaning: "Kode Terstandar AI" },
          ],
          confidenceScore: sug.confidenceScore || 96,
          recommendedRack: sug.recommendedRack || CATEGORY_SKU_CODES[input.category]?.defaultRack || "Zona A / Rak 01",
          suggestedBarcode: sug.suggestedBarcode || generateEAN13FromSku(sug.sku),
          suggestedUnit: sug.suggestedUnit || (input.packagingUnit as any) || "Pcs",
        }));

        return {
          standardizedTitle: json.data.standardizedTitle || aiSuggestions[0].standardizedName,
          suggestions: aiSuggestions,
          isAiGenerated: true,
        };
      }
    }
  } catch (err) {
    console.warn("AI SKU API call failed, falling back to local generator:", err);
  }

  // Local fallback
  const local = generateLocalStandardizedSku(input);
  return {
    standardizedTitle: local.standardizedTitle,
    suggestions: local.suggestions,
    isAiGenerated: false,
  };
}

// Catalog Consistency Audit Algorithm: Checks current products for non-standard or legacy SKUs
export function auditCatalogSkuConsistency(products: Product[]): {
  overallScore: number;
  totalAudited: number;
  consistentCount: number;
  inconsistentCount: number;
  results: CatalogConsistencyAuditResult[];
} {
  const results: CatalogConsistencyAuditResult[] = products.map((prod) => {
    const sku = prod.sku?.trim() || "";
    let isConsistent = true;
    let complianceScore = 100;
    let issueType: CatalogConsistencyAuditResult["issueType"] = undefined;
    let issueDescription = "";

    // 1. Check for legacy random hash (e.g. ISL-a8x9, random lowercase or unsegmented)
    const isRandomHash = /ISL-[a-z0-9]{3,6}$/i.test(sku) && !sku.includes("-", 4);
    const segments = sku.split("-");

    if (isRandomHash) {
      isConsistent = false;
      complianceScore = 30;
      issueType = "LEGACY_RANDOM_HASH";
      issueDescription = "SKU terdeteksi sebagai kode acak sementara (random hash), belum memiliki struktur hierarki kategori atau brand.";
    } else if (segments.length < 3) {
      isConsistent = false;
      complianceScore = 45;
      issueType = "MISSING_SEGMENTS";
      issueDescription = `SKU hanya memiliki ${segments.length} segmen. Standar enterprise WMS membutuhkan minimal 3-4 segmen (Prefix-Kategori-Brand-Tipe).`;
    } else if (/[a-z]/.test(sku)) {
      isConsistent = false;
      complianceScore = 60;
      issueType = "NON_STANDARD_FORMAT";
      issueDescription = "SKU mengandung huruf kecil (lowercase). Standar WMS mewajibkan semua huruf kapital (UPPERCASE) untuk konsistensi barcode reader.";
    }

    // Generate smart recommendation
    const recommended = generateLocalStandardizedSku({
      productName: prod.name,
      category: prod.category,
      brandOrPublisher: prod.name.split(" ")[0] || "Umum",
      variantOrType: prod.name,
      packagingUnit: prod.unit,
      isHalalCertified: prod.isHalalCertified,
    });

    const topSug = recommended.suggestions[0];

    return {
      productId: prod.id,
      productName: prod.name,
      currentSku: prod.sku,
      category: prod.category,
      isConsistent,
      complianceScore,
      issueType,
      issueDescription: isConsistent ? "SKU telah memenuhi standar penamaan WMS." : issueDescription,
      recommendedSku: topSug.sku,
      recommendedName: topSug.standardizedName,
      recommendedSegments: topSug.segments,
    };
  });

  const totalAudited = results.length;
  const consistentCount = results.filter((r) => r.isConsistent).length;
  const inconsistentCount = totalAudited - consistentCount;
  const overallScore = totalAudited > 0 ? Math.round((consistentCount / totalAudited) * 100) : 100;

  return {
    overallScore,
    totalAudited,
    consistentCount,
    inconsistentCount,
    results,
  };
}
