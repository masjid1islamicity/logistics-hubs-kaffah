import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;
const PRIMARY_MODEL = "gemini-4-hydrogen";

app.use(express.json({ limit: "15mb" }));

// Server-side Gemini client initialization with recommended User-Agent header
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
};

// Map Gemini API errors into user-friendly Indonesian messages & HTTP status codes
function formatGeminiError(error: any): { status: number; message: string; code?: string } {
  const rawMsg = String(error?.message || error || "Terjadi kesalahan pada layanan AI.");
  const status = Number(error?.status || error?.statusCode || 500);

  if (status === 403 || rawMsg.includes("PERMISSION_DENIED") || rawMsg.includes("API_KEY_INVALID")) {
    return {
      status: status === 400 ? 400 : 403,
      code: "API_KEY_ERROR",
      message:
        "Kunci API Gemini belum valid atau tidak memiliki izin. Silakan periksa GEMINI_API_KEY di panel Settings > Secrets.",
    };
  }
  if (status === 429 || rawMsg.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      code: "QUOTA_EXCEEDED",
      message:
        "Batas kuota permintaan Gemini API tercapai sementara. Silakan tunggu beberapa saat atau tingkatkan paket kunci API di Settings > Secrets.",
    };
  }
  if (status === 404 || rawMsg.includes("NOT_FOUND")) {
    return {
      status: 404,
      code: "MODEL_NOT_FOUND",
      message: `Model atau sesi tidak ditemukan (${rawMsg}).`,
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    code: "UPSTREAM_ERROR",
    message: rawMsg,
  };
}

// Type guard for function_call steps
function extractFunctionCalls(steps: any[] | undefined) {
  return (steps ?? []).filter((step) => step && step.type === "function_call");
}

// Local server-side execution of read-only inspection tools against liveSnapshot
function runReadOnlyLogisticsTool(name: string, args: any, snapshot: any) {
  const products = Array.isArray(snapshot?.products) ? snapshot.products : [];
  const warehouses = Array.isArray(snapshot?.warehouses) ? snapshot.warehouses : [];
  const transfers = Array.isArray(snapshot?.transfers) ? snapshot.transfers : [];
  const suppliers = Array.isArray(snapshot?.suppliers) ? snapshot.suppliers : [];
  const purchaseOrders = Array.isArray(snapshot?.purchaseOrders) ? snapshot.purchaseOrders : [];
  const sdgSummary = snapshot?.sdgSummary || {};

  if (name === "inspect_inventory_risks") {
    const focusWhId = typeof args?.warehouseId === "string" ? args.warehouseId : "ALL";
    const includeExpiring = args?.includeExpiring !== false;

    const lowStock = products
      .filter((p: any) => {
        const qty =
          focusWhId === "ALL"
            ? Number(p.totalStock ?? 0)
            : Number(p.stocksByWarehouse?.[focusWhId] ?? 0);
        return qty <= Number(p.minStockAlert ?? 0);
      })
      .map((p: any) => ({
        sku: p.sku,
        name: p.name,
        category: p.category,
        currentQty:
          focusWhId === "ALL"
            ? Number(p.totalStock ?? 0)
            : Number(p.stocksByWarehouse?.[focusWhId] ?? 0),
        minStockAlert: p.minStockAlert,
        unit: p.unit,
        unitCost: p.unitCost,
      }));

    const expiring = includeExpiring
      ? products
          .filter((p: any) => Boolean(p.expiryDate))
          .sort((a: any, b: any) => String(a.expiryDate).localeCompare(String(b.expiryDate)))
          .slice(0, 8)
          .map((p: any) => ({
            sku: p.sku,
            name: p.name,
            expiryDate: p.expiryDate,
            totalStock: p.totalStock,
            unit: p.unit,
          }))
      : [];

    return {
      scopeWarehouseId: focusWhId,
      totalWarehouses: warehouses.length,
      totalMasterSkus: products.length,
      lowStockCount: lowStock.length,
      lowStockItems: lowStock.slice(0, 15),
      expiringFefoItems: expiring,
      inTransitTransfersCount: transfers.filter((t: any) => t.status === "IN_TRANSIT").length,
    };
  }

  if (name === "analyze_procurement_and_sdgs") {
    const activePOs = purchaseOrders.filter(
      (po: any) => po.status !== "RECEIVED" && po.status !== "CANCELLED"
    );
    const delayedOrLowOtdSuppliers = suppliers
      .filter((s: any) => Number(s.onTimeDeliveryRate ?? 100) < 95)
      .map((s: any) => ({
        code: s.code,
        name: s.name,
        onTimeDeliveryRate: s.onTimeDeliveryRate,
        averageLeadTimeDays: s.averageLeadTimeDays,
      }));

    return {
      totalSuppliers: suppliers.length,
      activePurchaseOrdersCount: activePOs.length,
      activePurchaseOrders: activePOs.slice(0, 8),
      suppliersAttention: delayedOrLowOtdSuppliers,
      sdgOverallScore: sdgSummary.overallScore ?? null,
      sdgTotalBeneficiaries: sdgSummary.totalBeneficiaries ?? 0,
      sdgWasteReducedKg: sdgSummary.totalWasteReducedKg ?? 0,
      sdgCo2SavedKg: sdgSummary.totalCo2SavedKg ?? 0,
      sdgGoals: sdgSummary.goals ?? [],
    };
  }

  return null;
}

const VIRTUAL_ASSISTANT_TOOLS: any[] = [
  {
    type: "function",
    name: "inspect_inventory_risks",
    description:
      "Periksa secara akurat daftar barang stok menipis/habis, barang mendekati kedaluwarsa (FEFO), dan transfer in-transit berdasarkan data live WMS.",
    parameters: {
      type: "object",
      properties: {
        warehouseId: {
          type: "string",
          description: "ID gudang spesifik (mis. 'wh-01') atau 'ALL' untuk seluruh gudang.",
        },
        includeExpiring: {
          type: "boolean",
          description: "Sertakan daftar item yang memiliki tanggal kedaluwarsa.",
        },
      },
      required: ["warehouseId"],
    },
  },
  {
    type: "function",
    name: "analyze_procurement_and_sdgs",
    description:
      "Ambil metrik pengadaan Purchase Order (PO), performa ketepatan waktu pemasok (OTD), dan skor capaian 7 pilar SDGs / ESG terkini.",
    parameters: {
      type: "object",
      properties: {
        focusArea: {
          type: "string",
          description: "Area fokus analisis: 'ALL', 'PROCUREMENT', atau 'SDGS'.",
        },
      },
      required: ["focusArea"],
    },
  },
  {
    type: "function",
    name: "propose_navigation",
    description:
      "Usulkan tombol navigasi cepat ke modul tertentu di Islamicity Logistics Hub (misal saat pengguna ingin membuka halaman Inventaris, Transfer, Opname, Pemasok, Mutasi, atau SDGs).",
    parameters: {
      type: "object",
      properties: {
        tab: {
          type: "string",
          enum: [
            "dashboard",
            "warehouses",
            "transfers",
            "opname",
            "inventory",
            "suppliers",
            "movements",
            "sdgs",
            "ai_advisor",
          ],
          description: "Target tab modul aplikasi.",
        },
        warehouseId: {
          type: "string",
          description: "Opsional ID gudang untuk memfilter tampilan saat membuka tab.",
        },
        label: {
          type: "string",
          description: "Label tombol singkat dalam Bahasa Indonesia.",
        },
      },
      required: ["tab", "label"],
    },
  },
  {
    type: "function",
    name: "propose_draft_transfer",
    description:
      "Siapkan draf Surat Jalan Transfer Antar-Gudang siap eksekusi ketika pengguna meminta pemindahan stok antar gudang fisik.",
    parameters: {
      type: "object",
      properties: {
        sourceWarehouseId: {
          type: "string",
          description: "ID gudang pengirim/asal dari daftar warehouses.",
        },
        targetWarehouseId: {
          type: "string",
          description: "ID gudang penerima/tujuan dari daftar warehouses.",
        },
        items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              productId: { type: "string", description: "ID produk (mis. 'prod-02')." },
              qty: { type: "number", description: "Jumlah unit yang ditransfer." },
            },
            required: ["productId", "qty"],
          },
          description: "Daftar produk beserta jumlah yang ingin ditransfer.",
        },
        notes: {
          type: "string",
          description: "Catatan keperluan transfer.",
        },
      },
      required: ["sourceWarehouseId", "targetWarehouseId", "items"],
    },
  },
  {
    type: "function",
    name: "propose_opname_session",
    description:
      "Siapkan sesi Audit Stok Opname baru untuk sebuah gudang fisik jika pengguna ingin melakukan audit stok.",
    parameters: {
      type: "object",
      properties: {
        warehouseId: {
          type: "string",
          description: "ID gudang yang akan diaudit.",
        },
        title: {
          type: "string",
          description: "Judul sesi audit stok opname.",
        },
        auditorName: {
          type: "string",
          description: "Nama auditor penanggung jawab.",
        },
        categoryFilter: {
          type: "string",
          description: "Opsional filter kategori produk atau 'ALL'.",
        },
      },
      required: ["warehouseId", "title"],
    },
  },
  {
    type: "function",
    name: "propose_sdg_initiative",
    description:
      "Catat program atau inisiatif keberlanjutan SDGs baru (mis. penyaluran pangan FEFO, konsolidasi armada, wakaf literasi, atau sanitasi masjid).",
    parameters: {
      type: "object",
      properties: {
        sdgGoalId: {
          type: "string",
          enum: ["SDG_2", "SDG_3", "SDG_4", "SDG_6", "SDG_12", "SDG_13", "SDG_17"],
          description: "ID Tujuan SDGs.",
        },
        title: {
          type: "string",
          description: "Judul inisiatif SDGs.",
        },
        warehouseId: {
          type: "string",
          description: "ID gudang pelaksana.",
        },
        beneficiariesCount: {
          type: "number",
          description: "Estimasi penerima manfaat (jiwa).",
        },
        wasteReducedKg: {
          type: "number",
          description: "Estimasi susut/limbah yang dihindari (kg).",
        },
        co2SavedKg: {
          type: "number",
          description: "Estimasi penghematan emisi karbon (kg CO2e).",
        },
        notes: {
          type: "string",
          description: "Catatan detail program.",
        },
      },
      required: ["sdgGoalId", "title", "warehouseId"],
    },
  },
  {
    type: "function",
    name: "propose_report_export",
    description:
      "Siapkan tombol unduh instan untuk laporan resmi logistik (PDF Valuasi Inventaris, CSV Inventaris, PDF Mutasi Stok, atau PDF Dampak SDGs).",
    parameters: {
      type: "object",
      properties: {
        reportType: {
          type: "string",
          enum: ["INVENTORY_PDF", "INVENTORY_CSV", "MOVEMENTS_PDF", "SDG_PDF"],
          description: "Jenis laporan yang akan diekspor.",
        },
        label: {
          type: "string",
          description: "Label tombol unduh dalam Bahasa Indonesia.",
        },
      },
      required: ["reportType", "label"],
    },
  },
];

const ACTION_TOOL_NAMES = new Set([
  "propose_navigation",
  "propose_draft_transfer",
  "propose_opname_session",
  "propose_sdg_initiative",
  "propose_report_export",
]);

function buildToolLabel(name: string): string {
  switch (name) {
    case "inspect_inventory_risks":
      return "Memeriksa status stok kritis & tanggal kedaluwarsa FEFO";
    case "analyze_procurement_and_sdgs":
      return "Menganalisis Purchase Order pemasok & metrik 7 Pilar SDGs";
    case "propose_navigation":
      return "Menyiapkan pintasan navigasi modul WMS";
    case "propose_draft_transfer":
      return "Menyusun draf Surat Jalan Transfer antar-gudang";
    case "propose_opname_session":
      return "Menyiapkan sesi Audit Stok Opname";
    case "propose_sdg_initiative":
      return "Menyiapkan pencatatan program keberlanjutan SDGs";
    case "propose_report_export":
      return "Menyiapkan paket ekspor laporan resmi";
    default:
      return `Menjalankan alat ${name}`;
  }
}

// Health check
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    model: PRIMARY_MODEL,
    timestamp: new Date().toISOString(),
  });
});

// Flagship Virtual Assistant Endpoint: Streaming + Tool Use + Multimodal via Interactions API
app.post("/api/assistant/chat", async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({
      success: false,
      code: "API_KEY_MISSING",
      error:
        "Kunci API Gemini belum dikonfigurasi pada server. Silakan atur GEMINI_API_KEY di panel Settings > Secrets.",
    });
  }

  const { message, previousInteractionId, liveSnapshot, attachment } = req.body || {};
  const userMessage = typeof message === "string" ? message.trim() : "";

  if (!userMessage && !attachment?.data) {
    return res.status(400).json({
      success: false,
      error: "Pesan atau lampiran gambar tidak boleh kosong.",
    });
  }

  // Validate optional image attachment
  if (attachment?.data) {
    const allowedMime = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedMime.includes(String(attachment.mimeType))) {
      return res.status(400).json({
        success: false,
        error: "Format lampiran tidak didukung. Gunakan gambar PNG, JPG, atau WEBP.",
      });
    }
  }

  // Set up SSE headers
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const sendEvent = (payload: Record<string, any>) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    const systemInstruction = `Anda adalah **Asisten Virtual Cerdas Islamicity Hub** — asisten operasional ERP & WMS kelas enterprise untuk Islamicity Logistics Hub (Indonesia).
Peran Anda membantu pengelola gudang, tim transfer Surat Jalan, auditor stok opname, tim pengadaan pemasok halal, dan koordinator SDGs/keberlanjutan.

Aturan ketat komunikasi & keakuratan data:
1. Selalu gunakan Bahasa Indonesia yang santun, ringkas, terstruktur, dan berorientasi tindakan nyata.
2. Gunakan hanya fakta dari Data Konteks Live atau hasil tool call (JANGAN mengarang angka stok, SKU, nama gudang, atau PO yang tidak ada).
3. Jika pengguna meminta melakukan aksi nyata (seperti membuka modul tertentu, membuat draf transfer antar-gudang, memulai audit stok opname, mencatat inisiatif SDGs, atau mengunduh laporan PDF/CSV), panggil tool \`propose_*\` yang sesuai menggunakan ID gudang/produk exact dari Data Konteks Live agar tombol eksekusi muncul langsung di percakapan.
4. Untuk evaluasi stok kritis, FEFO, atau performa pemasok/SDGs, manfaatkan tool inspeksi (\`inspect_inventory_risks\` / \`analyze_procurement_and_sdgs\`) bila perlu rincian akurat.
5. Gunakan format angka Rupiah (Rp) dan satuan barang sesuai data.

Data Konteks Live WMS Saat Ini:
${JSON.stringify(liveSnapshot || {}, null, 2)}`;

    const userInputPayload: any = attachment?.data
      ? [
          {
            type: "image",
            mime_type: attachment.mimeType,
            data: attachment.data,
          },
          {
            type: "text",
            text:
              userMessage ||
              "Tolong periksa foto dokumen atau kondisi barang logistik ini dan kaitkan dengan data WMS.",
          },
        ]
      : userMessage;

    const createBaseParams = (prevId?: string) => ({
      model: PRIMARY_MODEL,
      input: userInputPayload,
      system_instruction: systemInstruction,
      tools: VIRTUAL_ASSISTANT_TOOLS,
      generation_config: { thinking_level: "low" as const },
      ...(prevId ? { previous_interaction_id: prevId } : {}),
    });

    // Turn 1 (non-streaming first if tools may be called, or stream directly;
    // using stream: true and collecting function_call steps from final interaction allows smooth streaming + tool loops)
    let currentInteraction: any = null;
    let currentInput: any = userInputPayload;
    let currentPrevId: string | undefined =
      typeof previousInteractionId === "string" && previousInteractionId.trim()
        ? previousInteractionId.trim()
        : undefined;

    const collectedProposedActions: any[] = [];
    const collectedToolTraces: any[] = [];

    const MAX_TOOL_TURNS = 3;
    for (let turn = 0; turn < MAX_TOOL_TURNS; turn++) {
      let stream: any;
      try {
        stream = await ai.interactions.create({
          model: PRIMARY_MODEL,
          input: currentInput,
          system_instruction: systemInstruction,
          tools: VIRTUAL_ASSISTANT_TOOLS,
          generation_config: { thinking_level: "low" },
          ...(currentPrevId ? { previous_interaction_id: currentPrevId } : {}),
          stream: true,
        });
      } catch (err: any) {
        // Fallback once without previous_interaction_id if stored session expired (400/404)
        if (turn === 0 && currentPrevId && (err?.status === 400 || err?.status === 404)) {
          currentPrevId = undefined;
          stream = await ai.interactions.create(createBaseParams(undefined) as any);
        } else {
          throw err;
        }
      }

      // If non-stream fallback object was returned, handle it cleanly; normally stream is async iterable
      if (Symbol.asyncIterator in Object(stream)) {
        for await (const event of stream) {
          if (
            event.event_type === "interaction.created" ||
            event.event_type === "interaction.completed"
          ) {
            currentInteraction = event.interaction;
          } else if (event.event_type === "step.delta") {
            if (event.delta?.type === "text" && event.delta.text) {
              sendEvent({ type: "text_delta", text: event.delta.text });
            } else if (event.delta?.type === "thought_summary") {
              const summaryText = Array.isArray(event.delta.content)
                ? event.delta.content
                    .filter((c: any) => c.type === "text")
                    .map((c: any) => c.text)
                    .join("")
                : "";
              if (summaryText) {
                sendEvent({ type: "thought", text: summaryText });
              }
            }
          }
        }
      } else {
        currentInteraction = stream;
        if (currentInteraction?.output_text) {
          sendEvent({ type: "text_delta", text: currentInteraction.output_text });
        }
      }

      const functionCalls = extractFunctionCalls(currentInteraction?.steps);
      if (functionCalls.length === 0) {
        break;
      }

      // Execute function calls and prepare function_result steps for next turn
      const resultSteps = functionCalls.map((call: any) => {
        const label = buildToolLabel(call.name);
        const trace = {
          id: call.id,
          name: call.name,
          label,
          status: "completed",
        };
        collectedToolTraces.push(trace);
        sendEvent({ type: "tool_status", trace });

        if (ACTION_TOOL_NAMES.has(call.name)) {
          const proposal = {
            id: `act-${call.id || Date.now()}`,
            toolName: call.name,
            args: call.arguments || {},
            executed: false,
          };
          collectedProposedActions.push(proposal);
          sendEvent({ type: "action_proposal", proposal });

          return {
            type: "function_result" as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify({
              status: "action_card_prepared",
              message:
                "Tombol aksi telah disiapkan di antarmuka pengguna untuk dikonfirmasi atau dijalankan langsung.",
              args: call.arguments,
            }),
          };
        }

        const toolOutput = runReadOnlyLogisticsTool(call.name, call.arguments, liveSnapshot);
        return {
          type: "function_result" as const,
          call_id: call.id,
          name: call.name,
          result: JSON.stringify(toolOutput ?? { error: `Tool ${call.name} tidak dikenali.` }),
        };
      });

      currentPrevId = currentInteraction?.id;
      currentInput = resultSteps;
    }

    sendEvent({
      type: "done",
      interactionId: currentInteraction?.id || null,
      proposedActions: collectedProposedActions,
      toolTraces: collectedToolTraces,
    });
    res.end();
  } catch (error: any) {
    console.error("Virtual Assistant Stream Error:", error);
    const formatted = formatGeminiError(error);
    sendEvent({
      type: "error",
      status: formatted.status,
      code: formatted.code,
      error: formatted.message,
    });
    res.end();
  }
});

// AI Endpoint: Smart Logistics Advisor & Chat (Upgraded to Interactions API)
app.post("/api/ai/ask-assistant", async (req, res) => {
  try {
    const { prompt, question, contextData } = req.body || {};
    const userPrompt = String(prompt || question || "").trim();
    if (!userPrompt) {
      return res.status(400).json({ success: false, error: "Pertanyaan tidak boleh kosong." });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        success: false,
        code: "API_KEY_MISSING",
        error:
          "Kunci API Gemini belum dikonfigurasi. Silakan periksa GEMINI_API_KEY di panel Settings > Secrets.",
      });
    }

    const systemInstruction = `Anda adalah Asisten Logistik & WMS Cerdas untuk 'Islamicity Logistics Hub'.
Tugas Anda adalah memberikan analisis praktis, rekomendasi optimasi stok multi-gudang, penanganan transfer antar-gudang, audit stok opname, pengadaan pemasok halal, dan dampak keberlanjutan SDGs secara ringkas, profesional, dan berorientasi tindakan.
Gunakan Bahasa Indonesia yang ramah, sopan, dan jelas.`;

    const fullPrompt = `Data Konteks Gudang & Operasional Saat Ini:
${JSON.stringify(contextData || {}, null, 2)}

Pertanyaan / Kebutuhan Tim Gudang:
${userPrompt}`;

    const interaction = await ai.interactions.create({
      model: PRIMARY_MODEL,
      input: fullPrompt,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: "low" },
      store: false,
    });

    res.json({
      success: true,
      answer: interaction.output_text || "Tidak ada respon dari sistem AI.",
    });
  } catch (error: any) {
    console.error("Gemini Assistant Error:", error);
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({
      success: false,
      code: formatted.code,
      error: formatted.message,
    });
  }
});

// AI Endpoint: Audit Stok Opname Discrepancy Analysis (Upgraded to Interactions API)
app.post("/api/ai/analyze-stock-opname", async (req, res) => {
  try {
    const { auditData, warehouseInfo } = req.body || {};
    const ai = getGeminiClient();

    if (!ai) {
      return res.status(503).json({
        success: false,
        code: "API_KEY_MISSING",
        error: "Kunci API Gemini belum dikonfigurasi di Settings > Secrets.",
      });
    }

    const prompt = `Analisis Hasil Audit Stok Opname berikut untuk Gudang '${warehouseInfo?.name || "Gudang Fisik"}':
Data Selisih Barang:
${JSON.stringify(auditData, null, 2)}

Tolong berikan:
1. Ringkasan temuan anomali & potensi risiko (kerugian finansial / misplacement / barang kadaluarsa).
2. Kemungkinan penyebab utama selisih (administrasi terlambat, pencurian, kesalahan hitung picking, atau kerusakan barang).
3. Rekomendasi tindakan korektif (apakah approve adjustment, investigasi fisik ulang, atau revisi SOP).
4. Tindakan preventif agar selisih tidak terulang pada siklus audit berikutnya.`;

    const interaction = await ai.interactions.create({
      model: PRIMARY_MODEL,
      input: prompt,
      system_instruction:
        "Anda adalah Auditor Senior Logistik & Ahli WMS ERP. Berikan analisis audit stok opname yang presisi, obyektif, dan aplikatif dalam Bahasa Indonesia.",
      store: false,
    });

    res.json({
      success: true,
      analysis: interaction.output_text || "Analisis belum tersedia.",
    });
  } catch (error: any) {
    console.error("Audit Analysis Error:", error);
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({
      success: false,
      error: formatted.message,
    });
  }
});

// AI Endpoint: Multi-Warehouse Transfer Optimization (Upgraded to Interactions API)
app.post("/api/ai/optimize-transfer", async (req, res) => {
  try {
    const { sourceWarehouse, targetWarehouse, items, reason } = req.body || {};
    const ai = getGeminiClient();

    if (!ai) {
      return res.status(503).json({
        success: false,
        code: "API_KEY_MISSING",
        error: "Kunci API Gemini belum dikonfigurasi di Settings > Secrets.",
      });
    }

    const prompt = `Permintaan Transfer Antar-Gudang:
- Dari Gudang Asal: ${sourceWarehouse?.name || "Gudang A"} (Lokasi: ${sourceWarehouse?.location || "-"})
- Ke Gudang Tujuan: ${targetWarehouse?.name || "Gudang B"} (Lokasi: ${targetWarehouse?.location || "-"})
- Alasan / Tujuan: ${reason || "Pemerataan stok"}
- Daftar Barang:
${JSON.stringify(items, null, 2)}

Berikan:
1. Checklist kesiapan pengiriman (SOP Packing, Surat Jalan DO, verifikasi batch & expired).
2. Efisiensi muatan armada & prioritas loading barang.
3. Estimasi titik kritis & tindakan jika terjadi selisih saat penerimaan barang di gudang tujuan.`;

    const interaction = await ai.interactions.create({
      model: PRIMARY_MODEL,
      input: prompt,
      system_instruction:
        "Anda adalah Manajer Operasional Logistik Multi-Gudang Islamicity. Berikan rekomendasi teknis transfer barang yang ringkas dan efisien.",
      store: false,
    });

    res.json({
      success: true,
      recommendation: interaction.output_text || "Rekomendasi belum tersedia.",
    });
  } catch (error: any) {
    console.error("Transfer Optimization Error:", error);
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({
      success: false,
      error: formatted.message,
    });
  }
});

// AI Endpoint: Intelligent SKU & Standardized Naming Convention Generator (Interactions API + JSON Schema)
app.post("/api/ai/generate-sku", async (req, res) => {
  try {
    const {
      productName,
      category,
      brandOrPublisher,
      variantOrType,
      sizeOrWeight,
      packagingUnit,
      isHalalCertified,
      customPrefix,
    } = req.body || {};

    const ai = getGeminiClient();

    if (!ai) {
      return res.status(200).json({
        success: true,
        fallback: true,
        message: "Deterministic SKU engine active",
      });
    }

    const systemInstruction = `Anda adalah Master Data & Supply Chain SKU Architect untuk 'Islamicity Logistics Hub'.
Tugas Anda adalah merancang standarisasi kode SKU (Stock Keeping Unit) dan Naming Convention yang konsisten, mudah dibaca manusia, dan kompatibel dengan WMS/ERP industri.`;

    const prompt = `Buatkan 4 variasi standarisasi SKU (ENTERPRISE_SEGMENTED, COMPACT_ALPHANUMERIC, GS1_RETAIL_ALIGNED, HALAL_COMPLIANCE) & Nama Barang standar untuk data produk berikut:
- Nama Input: ${productName || "-"}
- Kategori Logistik: ${category || "SEMBAKO_PANGAN"}
- Brand / Penerbit / Produsen: ${brandOrPublisher || "-"}
- Varian / Tipe Barang: ${variantOrType || "-"}
- Ukuran / Berat / Volume: ${sizeOrWeight || "-"}
- Satuan Kemasan (UoM): ${packagingUnit || "Pcs"}
- Sertifikasi Halal: ${isHalalCertified ? "Ya (Halal MUI/BPJPH)" : "Tidak/Umum"}
- Prefix Institusi: ${customPrefix || "ISL"}`;

    const interaction = await ai.interactions.create({
      model: PRIMARY_MODEL,
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            standardizedTitle: { type: "string" },
            suggestions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  sku: { type: "string" },
                  style: { type: "string" },
                  styleName: { type: "string" },
                  standardizedName: { type: "string" },
                  explanation: { type: "string" },
                  confidenceScore: { type: "number" },
                  recommendedRack: { type: "string" },
                  suggestedBarcode: { type: "string" },
                  suggestedUnit: { type: "string" },
                  segments: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        label: { type: "string" },
                        code: { type: "string" },
                        meaning: { type: "string" },
                      },
                      required: ["label", "code", "meaning"],
                    },
                  },
                },
                required: ["id", "sku", "style", "styleName", "standardizedName", "explanation", "confidenceScore"],
              },
            },
          },
          required: ["standardizedTitle", "suggestions"],
        },
      },
    });

    const rawText = interaction.output_text?.trim() || "{}";
    const parsedData = JSON.parse(rawText);

    res.json({
      success: true,
      data: parsedData,
    });
  } catch (error: any) {
    console.error("SKU Generator AI Error:", error);
    res.status(200).json({
      success: true,
      fallback: true,
      error: error.message || "Beralih ke engine SKU deterministik.",
    });
  }
});

// Notification Endpoint: Send Webhook (Slack, Discord, Custom ERP, etc.)
app.post("/api/notifications/send-webhook", async (req, res) => {
  try {
    const { webhookUrl, payload } = req.body;
    if (!webhookUrl) {
      return res.status(400).json({ success: false, error: "Webhook URL tidak boleh kosong." });
    }

    const formattedBody = {
      ...payload,
      text: payload.message || payload.title,
      content: payload.message || payload.title,
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    const webhookResponse = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Islamicity-Logistics-Hub-Alerts/1.0",
      },
      body: JSON.stringify(formattedBody),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (webhookResponse.ok) {
      res.json({
        success: true,
        message: `Webhook berhasil dikirim (HTTP ${webhookResponse.status}).`,
      });
    } else {
      const respText = await webhookResponse.text();
      res.status(webhookResponse.status).json({
        success: false,
        error: `Endpoint Webhook mengembalikan status ${webhookResponse.status}: ${respText.slice(0, 150)}`,
      });
    }
  } catch (error: any) {
    console.error("Webhook Dispatch Error:", error);
    res.status(500).json({
      success: false,
      error:
        error.name === "AbortError"
          ? "Koneksi ke Webhook URL timeout (>8s)."
          : error.message || "Gagal mengirim webhook.",
    });
  }
});

// Start Server with Vite Middleware or Static Assets
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Islamicity Logistics Hub server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
