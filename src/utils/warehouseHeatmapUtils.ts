import { Product, StockMovementLog, StockTransfer, Warehouse } from "../types";

export type HeatmapViewMode = "CAPACITY" | "TRAFFIC" | "BOTTLENECK";
export type TrafficLevel = "LOW" | "MODERATE" | "HIGH" | "PEAK";

export interface RackBinSlot {
  id: string;
  code: string;
  label: string;
  occupancyPct: number;
  trafficScore: number;
  skuCount: number;
  stockUnits: number;
  topSku?: string;
  productIds: string[];
}

export interface ZoneProductMetric {
  product: Product;
  stockQty: number;
  pickingEvents: number;
  pickingUnits: number;
  isLowStock: boolean;
  valuation: number;
  rack: string;
}

export interface ZoneHeatmapCell {
  id: string;
  zoneIndex: number;
  zoneCode: string;
  label: string;
  utilizationPct: number;
  palletsUsed: number;
  palletsCapacity: number;
  areaSqM: number;
  stockUnits: number;
  valuation: number;
  skuCount: number;
  lowStockCount: number;
  pickingEventsCount: number;
  pickingUnitsMoved: number;
  trafficScore: number;
  trafficLevel: TrafficLevel;
  bottleneckScore: number;
  isBottleneck: boolean;
  recommendation: string;
  topProducts: ZoneProductMetric[];
  rackBins: RackBinSlot[];
  productIds: string[];
}

export interface PickingLaneSegment {
  id: string;
  laneCode: string;
  name: string;
  zoneId: string;
  zoneCode: string;
  zoneLabel: string;
  laneTrafficScore: number;
  hourlyPicksEst: number;
  activeTransferItems: number;
  trafficLevel: TrafficLevel;
  isBottleneck: boolean;
}

export interface WarehouseHeatmapData {
  warehouseId: string;
  zones: ZoneHeatmapCell[];
  lanes: PickingLaneSegment[];
  stagingMetrics: {
    activeInboundCount: number;
    activeOutboundCount: number;
    stagedUnits: number;
    dockPressurePct: number;
    activeTransferRefs: string[];
  };
  summary: {
    avgUtilizationPct: number;
    totalPalletsUsed: number;
    maxPallets: number;
    hottestPickingZone: ZoneHeatmapCell | null;
    mostCongestedZone: ZoneHeatmapCell | null;
    bottleneckCount: number;
    totalPickingMovements: number;
    totalPickingUnits: number;
  };
}

function classifyTrafficLevel(score: number): TrafficLevel {
  if (score >= 82) return "PEAK";
  if (score >= 62) return "HIGH";
  if (score >= 38) return "MODERATE";
  return "LOW";
}

function scoreZoneMatch(product: Product, zoneLabel: string): number {
  const z = zoneLabel.toLowerCase();
  const rack = (product.defaultRack || "").toLowerCase();
  const name = product.name.toLowerCase();
  let score = 0;

  // 1. Direct defaultRack prefix / identifier match
  const rackPrefix = rack.split("/")[0]?.trim() || "";
  if (rackPrefix && z.includes(rackPrefix)) {
    score += 100;
  }

  // Specific zone letter / chamber match (e.g., "zona a", "zona b", "chamber dingin")
  const zoneCodeMatch = z.match(/zona\s+([a-z0-9]+)/i);
  const rackZoneMatch = rack.match(/zona\s+([a-z0-9]+)/i);
  if (zoneCodeMatch && rackZoneMatch && zoneCodeMatch[1] === rackZoneMatch[1]) {
    score += 120;
  }

  if (z.includes("chamber") && rack.includes("chamber")) score += 120;
  if (z.includes("staging") && rack.includes("staging")) score += 80;

  // Code prefix tokens (e.g., "m1", "s1", "b1")
  if (z.includes("m1") && product.category === "ALQURAN_LITERATUR") score += 75;
  if ((z.includes("s1") || z.includes("dry rack")) && product.category === "SEMBAKO_PANGAN") score += 65;
  if (z.includes("b1") && (product.category === "PERLENGKAPAN_IBADAH" || product.category === "KEBERSIHAN_FASILITAS")) {
    score += 75;
  }

  // 2. Semantic category-to-zone keyword matching
  if (product.category === "SEMBAKO_PANGAN") {
    if (/pangan|sembako|beras|kurma|minyak|gula|dingin|cold|ransum|dry rack|staging/.test(z)) {
      score += 45;
    }
    if (name.includes("kurma") && /dingin|cold|chamber/.test(z)) {
      score += 60;
    }
    if (name.includes("beras") && /beras|sembako|pangan|zakat/.test(z)) {
      score += 40;
    }
  } else if (product.category === "ALQURAN_LITERATUR") {
    if (/kitab|mushaf|qur|literatur|buku/.test(z)) {
      score += 70;
    }
  } else if (product.category === "PERLENGKAPAN_IBADAH") {
    if (/busana|ibadah|karpet|perlengkapan|sarung|mukena/.test(z)) {
      score += 70;
    }
  } else if (product.category === "KEBERSIHAN_FASILITAS") {
    if (/busana|perlengkapan|kebersihan|chemical|fasilitas|staging/.test(z)) {
      score += 55;
    }
  } else if (product.category === "LOGISTIK_BANTUAN_MEDIS") {
    if (/darurat|medis|tenda|terpal|higiene|ransum|bantuan/.test(z)) {
      score += 70;
    }
    if (name.includes("tenda") && /tenda|terpal/.test(z)) score += 45;
    if ((name.includes("medis") || name.includes("first aid")) && /medis|higiene/.test(z)) score += 45;
    if (name.includes("selimut") && /darurat|tenda|ransum|medis/.test(z)) score += 25;
  }

  return score;
}

function createLaneName(zoneLabel: string, index: number): string {
  const cleaned = zoneLabel.replace(/\(.*?\)/g, "").trim();
  const short = cleaned.length > 22 ? cleaned.slice(0, 22).trim() : cleaned;
  const prefixes = ["Lorong Utama", "Koridor Fast-Pick", "Jalur Forklift", "Lorong Akses"];
  return `${prefixes[index % prefixes.length]} · ${short}`;
}

function buildZoneRecommendation(
  utilizationPct: number,
  trafficScore: number,
  lowStockCount: number,
  topSkuName?: string
): string {
  if (utilizationPct >= 82 && trafficScore >= 72) {
    return `Bottleneck tinggi: pindahkan ${topSkuName ? `"${topSkuName.slice(0, 28)}..."` : "SKU fast-moving"} lebih dekat ke area Staging Dock dan seimbangkan pallet ke zona berokupansi rendah.`;
  }
  if (trafficScore >= 76) {
    return `Jalur picking sangat sibuk: terapkan sistem wave picking dua shift atau tambah jalur staging troli agar antrean operator tidak menumpuk.`;
  }
  if (utilizationPct >= 84) {
    return `Kapasitas rak mendekati batas penuh: jadwalkan konsolidasi pallet vertikal atau realokasi stok buffer ke gudang regional.`;
  }
  if (lowStockCount > 0) {
    return `${lowStockCount} SKU di zona ini berada di bawah batas aman; siapkan penerimaan inbound replenishment segera.`;
  }
  return `Keseimbangan ruang rak dan kelancaran lalu lintas picking dalam kondisi optimal sesuai standar WMS.`;
}

export function buildWarehouseHeatmapData({
  warehouse,
  products,
  logs,
  transfers,
}: {
  warehouse: Warehouse;
  products: Product[];
  logs: StockMovementLog[];
  transfers: StockTransfer[];
}): WarehouseHeatmapData {
  const zoneLabels =
    warehouse.zones && warehouse.zones.length > 0
      ? warehouse.zones
      : ["Zona A (Stok Utama)", "Zona B (Fast-Moving)", "Zona C (Buffer & Packing)"];

  // Index logs for this warehouse per productId
  const productLogStats = new Map<
    string,
    { events: number; weightedTraffic: number; unitsMoved: number }
  >();

  logs
    .filter((l) => l.warehouseId === warehouse.id)
    .forEach((log) => {
      const prev = productLogStats.get(log.productId) || {
        events: 0,
        weightedTraffic: 0,
        unitsMoved: 0,
      };
      let weight = 1.0;
      if (log.type === "OUTBOUND_DISTRIBUTION" || log.type === "TRANSFER_OUT") {
        weight = 1.6; // Picking for outbound dispatch creates highest lane traffic
      } else if (log.type === "INBOUND_PURCHASE" || log.type === "INBOUND_DONATION" || log.type === "TRANSFER_IN") {
        weight = 1.15;
      } else {
        weight = 0.65;
      }
      const absQty = Math.abs(log.qtyChanged);
      prev.events += 1;
      prev.unitsMoved += absQty;
      prev.weightedTraffic += weight * (12 + Math.min(40, absQty * 0.35));
      productLogStats.set(log.productId, prev);
    });

  // Index active transfers involving this warehouse
  const activeTransfers = transfers.filter(
    (t) =>
      t.status !== "CANCELLED" &&
      t.status !== "DELIVERED_COMPLETED" &&
      (t.sourceWarehouseId === warehouse.id || t.targetWarehouseId === warehouse.id)
  );

  const activeTransferProductWeight = new Map<string, number>();
  let activeInboundCount = 0;
  let activeOutboundCount = 0;
  let stagedUnits = 0;

  activeTransfers.forEach((trf) => {
    const isOutbound = trf.sourceWarehouseId === warehouse.id;
    if (isOutbound) activeOutboundCount += 1;
    else activeInboundCount += 1;

    trf.items.forEach((item) => {
      stagedUnits += item.qtyRequested;
      const boost = isOutbound ? 24 : 16;
      activeTransferProductWeight.set(
        item.productId,
        (activeTransferProductWeight.get(item.productId) || 0) + boost
      );
    });
  });

  // Assign each product deterministically to its best zone in this warehouse
  const zoneBuckets: Product[][] = zoneLabels.map(() => []);
  products.forEach((product, pIdx) => {
    let bestIdx = 0;
    let bestScore = -1;

    zoneLabels.forEach((label, zIdx) => {
      const matchScore = scoreZoneMatch(product, label);
      if (matchScore > bestScore) {
        bestScore = matchScore;
        bestIdx = zIdx;
      }
    });

    if (bestScore <= 0) {
      bestIdx = pIdx % zoneLabels.length;
    }
    zoneBuckets[bestIdx].push(product);
  });

  // Compute raw stock & traffic weights per zone for realistic normalization
  const totalWarehouseUnits = Math.max(
    1,
    products.reduce((acc, p) => acc + (p.stocks[warehouse.id] || 0), 0)
  );
  const totalTargetPallets = Math.max(
    1,
    Math.round((warehouse.maxPallets * warehouse.currentOccupancyPercent) / 100)
  );

  const rawZoneRecords = zoneLabels.map((label, zIdx) => {
    const bucket = zoneBuckets[zIdx];
    const productMetrics: ZoneProductMetric[] = bucket.map((product) => {
      const stockQty = product.stocks[warehouse.id] || 0;
      const logStat = productLogStats.get(product.id);
      const transferBoost = activeTransferProductWeight.get(product.id) || 0;

      // Baseline velocity proxy reflects item turnover class + warehouse occupancy so new hubs look alive
      const categoryVelocity =
        product.category === "SEMBAKO_PANGAN"
          ? 28
          : product.category === "LOGISTIK_BANTUAN_MEDIS"
          ? 22
          : product.category === "ALQURAN_LITERATUR"
          ? 16
          : 12;

      const stockActivityProxy = stockQty > 0 ? Math.min(24, Math.sqrt(stockQty) * 1.4) : 0;
      const pickingEvents = (logStat?.events || 0) + (transferBoost > 0 ? 1 : 0);
      const pickingUnits =
        (logStat?.unitsMoved || 0) +
        (transferBoost > 0 ? Math.round(stockQty * 0.2) : 0);

      const itemTrafficRaw =
        (logStat?.weightedTraffic || 0) + transferBoost + categoryVelocity * 0.45 + stockActivityProxy * 0.4;

      return {
        product,
        stockQty,
        pickingEvents,
        pickingUnits,
        isLowStock: stockQty <= product.minStockAlert,
        valuation: stockQty * product.unitCost,
        rack: product.defaultRack || `Rak ${String.fromCharCode(65 + zIdx)}-01`,
        _trafficRaw: itemTrafficRaw,
      };
    }) as (ZoneProductMetric & { _trafficRaw: number })[];

    const stockUnits = productMetrics.reduce((s, m) => s + m.stockQty, 0);
    const valuation = productMetrics.reduce((s, m) => s + m.valuation, 0);
    const lowStockCount = productMetrics.filter((m) => m.isLowStock).length;
    const pickingEventsCount = productMetrics.reduce((s, m) => s + m.pickingEvents, 0);
    const pickingUnitsMoved = productMetrics.reduce((s, m) => s + m.pickingUnits, 0);
    const rawTrafficSum = productMetrics.reduce((s, m) => s + (m as any)._trafficRaw, 0);

    return {
      zIdx,
      label,
      productMetrics,
      stockUnits,
      valuation,
      lowStockCount,
      pickingEventsCount,
      pickingUnitsMoved,
      rawTrafficSum,
    };
  });

  const maxRawTraffic = Math.max(
    1,
    ...rawZoneRecords.map((r) => r.rawTrafficSum)
  );
  const equalShare = 1 / zoneLabels.length;

  const zones: ZoneHeatmapCell[] = rawZoneRecords.map((rec) => {
    const stockShare = rec.stockUnits / totalWarehouseUnits;
    // Blend equal allocation with actual physical stock share to get realistic pallet distribution
    const palletShare = equalShare * 0.45 + stockShare * 0.55;
    const palletsCapacity = Math.max(12, Math.round(warehouse.maxPallets * (equalShare * 0.7 + stockShare * 0.3)));
    const palletsUsed = Math.min(
      palletsCapacity,
      Math.max(2, Math.round(totalTargetPallets * palletShare))
    );
    const areaSqM = Math.max(35, Math.round(warehouse.capacitySqM * equalShare));

    // Utilization reflects warehouse occupancy modulated by zone stock density vs capacity
    const rawUtil = Math.round((palletsUsed / palletsCapacity) * 100);
    const utilizationPct = Math.max(10, Math.min(97, Math.round(rawUtil * 0.65 + warehouse.currentOccupancyPercent * 0.35)));

    // Normalize traffic score to 18..96 across zones, weighted by real picking logs & warehouse throughput
    const normalizedTraffic = Math.round(
      20 + (rec.rawTrafficSum / maxRawTraffic) * 68 + Math.min(10, rec.pickingEventsCount * 2.5)
    );
    const trafficScore = Math.max(14, Math.min(96, normalizedTraffic));
    const trafficLevel = classifyTrafficLevel(trafficScore);

    const bottleneckScore = Math.round(utilizationPct * 0.52 + trafficScore * 0.48);
    const isBottleneck = (utilizationPct >= 76 && trafficScore >= 68) || bottleneckScore >= 78;

    const sortedTopProducts = [...rec.productMetrics].sort(
      (a, b) => b.pickingEvents * 50 + b.stockQty - (a.pickingEvents * 50 + a.stockQty)
    );

    // Build 4 deterministic Rack Bin slots inside this zone
    const rackBins: RackBinSlot[] = [0, 1, 2, 3].map((slotIdx) => {
      const slotProducts = sortedTopProducts.filter((_, idx) => idx % 4 === slotIdx);
      const slotUnits = slotProducts.reduce((s, p) => s + p.stockQty, 0);
      const slotEvents = slotProducts.reduce((s, p) => s + p.pickingEvents, 0);

      // Modulate bin occupancy smoothly around zone average so visual grid shows realistic variation
      const offsets = [9, -11, 5, -6];
      const binOcc = Math.max(
        8,
        Math.min(
          98,
          slotProducts.length === 0
            ? Math.max(12, Math.round(utilizationPct * 0.45))
            : utilizationPct + offsets[slotIdx] + (slotUnits > 120 ? 6 : -4)
        )
      );
      const binTraffic = Math.max(
        10,
        Math.min(
          98,
          slotProducts.length === 0
            ? Math.max(12, Math.round(trafficScore * 0.4))
            : trafficScore + offsets[(slotIdx + 1) % 4] + slotEvents * 5
        )
      );

      const zoneLetter = String.fromCharCode(65 + rec.zIdx);
      return {
        id: `${warehouse.id}-z${rec.zIdx}-r${slotIdx + 1}`,
        code: `${zoneLetter}${slotIdx + 1}`,
        label: `Rak ${zoneLetter}-0${slotIdx + 1}`,
        occupancyPct: binOcc,
        trafficScore: binTraffic,
        skuCount: slotProducts.length,
        stockUnits: slotUnits,
        topSku: slotProducts[0]?.product.name,
        productIds: slotProducts.map((sp) => sp.product.id),
      };
    });

    const zoneCode = `Z-0${rec.zIdx + 1}`;
    return {
      id: `${warehouse.id}-zone-${rec.zIdx}`,
      zoneIndex: rec.zIdx,
      zoneCode,
      label: rec.label,
      utilizationPct,
      palletsUsed,
      palletsCapacity,
      areaSqM,
      stockUnits: rec.stockUnits,
      valuation: rec.valuation,
      skuCount: rec.productMetrics.length,
      lowStockCount: rec.lowStockCount,
      pickingEventsCount: rec.pickingEventsCount,
      pickingUnitsMoved: rec.pickingUnitsMoved,
      trafficScore,
      trafficLevel,
      bottleneckScore,
      isBottleneck,
      recommendation: buildZoneRecommendation(
        utilizationPct,
        trafficScore,
        rec.lowStockCount,
        sortedTopProducts[0]?.product.name
      ),
      topProducts: sortedTopProducts,
      rackBins,
      productIds: rec.productMetrics.map((m) => m.product.id),
    };
  });

  // Build picking lane corridors connecting Staging Dock -> each Zone
  const lanes: PickingLaneSegment[] = zones.map((zone, idx) => {
    const activeTransferItems = zone.productIds.reduce(
      (sum, pid) => sum + (activeTransferProductWeight.has(pid) ? 1 : 0),
      0
    );
    const laneTrafficScore = Math.max(
      15,
      Math.min(98, Math.round(zone.trafficScore * 0.85 + activeTransferItems * 9 + (idx === 0 ? 6 : 0)))
    );
    return {
      id: `${warehouse.id}-lane-${idx}`,
      laneCode: `L-0${idx + 1}`,
      name: createLaneName(zone.label, idx),
      zoneId: zone.id,
      zoneCode: zone.zoneCode,
      zoneLabel: zone.label,
      laneTrafficScore,
      hourlyPicksEst: Math.max(2, Math.round((laneTrafficScore / 100) * 28 + zone.pickingEventsCount * 1.5)),
      activeTransferItems,
      trafficLevel: classifyTrafficLevel(laneTrafficScore),
      isBottleneck: zone.isBottleneck || laneTrafficScore >= 82,
    };
  });

  const sortedByTraffic = [...zones].sort((a, b) => b.trafficScore - a.trafficScore);
  const sortedByUtil = [...zones].sort((a, b) => b.utilizationPct - a.utilizationPct);
  const totalPalletsUsed = zones.reduce((s, z) => s + z.palletsUsed, 0);
  const avgUtilizationPct =
    zones.length > 0
      ? Math.round(zones.reduce((s, z) => s + z.utilizationPct, 0) / zones.length)
      : warehouse.currentOccupancyPercent;

  const dockPressurePct = Math.min(
    96,
    Math.max(
      24,
      Math.round(warehouse.currentOccupancyPercent * 0.45 + (activeInboundCount + activeOutboundCount) * 18 + Math.min(25, stagedUnits * 0.08))
    )
  );

  return {
    warehouseId: warehouse.id,
    zones,
    lanes,
    stagingMetrics: {
      activeInboundCount,
      activeOutboundCount,
      stagedUnits,
      dockPressurePct,
      activeTransferRefs: activeTransfers.map((t) => t.transferNumber),
    },
    summary: {
      avgUtilizationPct,
      totalPalletsUsed,
      maxPallets: warehouse.maxPallets,
      hottestPickingZone: sortedByTraffic[0] || null,
      mostCongestedZone: sortedByUtil[0] || null,
      bottleneckCount: zones.filter((z) => z.isBottleneck).length,
      totalPickingMovements: zones.reduce((s, z) => s + z.pickingEventsCount, 0),
      totalPickingUnits: zones.reduce((s, z) => s + z.pickingUnitsMoved, 0),
    },
  };
}
