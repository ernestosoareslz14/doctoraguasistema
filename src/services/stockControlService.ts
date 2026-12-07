import {
  StockItem,
  StockLocation,
  StockLocationBalance,
  StockMovementRecord,
  StockMovementType,
  StockControlPolicy,
  Technician,
  WorkOrder,
  WorkOrderMaterialItem,
  User,
} from '../types';

export interface StockOperationResult {
  success: boolean;
  errorCode?:
    | 'INVALID_QUANTITY'
    | 'ITEM_NOT_FOUND'
    | 'LOCATION_NOT_FOUND'
    | 'SAME_LOCATION'
    | 'INSUFFICIENT_STOCK'
    | 'NEGATIVE_STOCK_FORBIDDEN'
    | 'JUSTIFICATION_REQUIRED'
    | 'DUPLICATE_DEDUCTION'
    | 'RESERVED_EXCEEDS_NEW_QTY';
  message: string;
  balances: StockLocationBalance[];
  movements: StockMovementRecord[];
  stock: StockItem[];
  updatedMaterials?: WorkOrderMaterialItem[];
  newMovements?: StockMovementRecord[];
}

export interface StockAlertItem {
  stockItemId: string;
  sku: string;
  name: string;
  category: StockItem['category'];
  storeQty: number;
  techniciansQty: number;
  totalQty: number;
  reservedQty: number;
  availableQty: number;
  minStockAlert: number;
  severity: 'CRITICO' | 'ALERTA';
}

export const DEFAULT_STORE_LOCATION_ID = 'loc-matriz-slz';

export function ensureDefaultLocations(
  locations: StockLocation[],
  technicians: Technician[]
): StockLocation[] {
  const result = [...locations];

  const hasStore = result.some(
    (l) => l.type === 'LOJA_MATRIZ' || l.type === 'DEPOSITO_CENTRAL'
  );
  if (!hasStore) {
    result.unshift({
      id: DEFAULT_STORE_LOCATION_ID,
      code: 'LOC-MATRIZ-SLZ',
      name: 'Depósito Matriz São Luís (Loja)',
      type: 'LOJA_MATRIZ',
      address: 'Av. dos Holandeses, Calhau - São Luís/MA',
      isActive: true,
    });
  }

  for (const tech of technicians) {
    const exists = result.some((l) => l.technicianId === tech.id);
    if (!exists) {
      result.push({
        id: `loc-tech-${tech.id}`,
        code: `LOC-TEC-${tech.id.slice(-4).toUpperCase()}`,
        name: `Estoque Técnico — ${tech.name}`,
        type: 'VEICULO_TECNICO',
        technicianId: tech.id,
        technicianName: tech.name,
        isActive: true,
      });
    }
  }

  return result;
}

export function getStoreLocation(locations: StockLocation[]): StockLocation | undefined {
  return (
    locations.find((l) => l.type === 'LOJA_MATRIZ') ||
    locations.find((l) => l.type === 'DEPOSITO_CENTRAL') ||
    locations[0]
  );
}

export function getTechnicianLocation(
  locations: StockLocation[],
  technicianId?: string
): StockLocation | undefined {
  if (!technicianId) return undefined;
  return locations.find(
    (l) => l.type === 'VEICULO_TECNICO' && l.technicianId === technicianId
  );
}

export function getBalanceRecord(
  balances: StockLocationBalance[],
  stockItemId: string,
  stockLocationId: string
): StockLocationBalance {
  const found = balances.find(
    (b) => b.stockItemId === stockItemId && b.stockLocationId === stockLocationId
  );
  if (found) return found;
  return {
    id: `bal-${stockItemId}-${stockLocationId}`,
    stockItemId,
    stockLocationId,
    quantity: 0,
    reservedQty: 0,
    availableQty: 0,
    updatedAt: new Date().toISOString(),
  };
}

function upsertBalanceRecord(
  balances: StockLocationBalance[],
  next: StockLocationBalance
): StockLocationBalance[] {
  const idx = balances.findIndex(
    (b) =>
      b.stockItemId === next.stockItemId &&
      b.stockLocationId === next.stockLocationId
  );
  if (idx === -1) return [...balances, next];
  return balances.map((b, i) => (i === idx ? next : b));
}

export function recalculateStockItemsTotals(
  stock: StockItem[],
  balances: StockLocationBalance[]
): StockItem[] {
  return stock.map((item) => {
    const itemBalances = balances.filter((b) => b.stockItemId === item.id);
    if (itemBalances.length === 0) return item;
    const totalQty = itemBalances.reduce((acc, b) => acc + b.quantity, 0);
    return {
      ...item,
      currentStock: totalQty,
    };
  });
}

export function getItemLocationSummary(
  stockItemId: string,
  balances: StockLocationBalance[],
  locations: StockLocation[]
) {
  const locTypeMap = new Map(locations.map((l) => [l.id, l.type]));
  const itemBalances = balances.filter((b) => b.stockItemId === stockItemId);
  let storeQty = 0;
  let techniciansQty = 0;
  let reservedQty = 0;
  let availableQty = 0;

  for (const b of itemBalances) {
    const t = locTypeMap.get(b.stockLocationId);
    if (t === 'VEICULO_TECNICO') {
      techniciansQty += b.quantity;
    } else {
      storeQty += b.quantity;
    }
    reservedQty += b.reservedQty;
    availableQty += b.availableQty;
  }

  return {
    storeQty,
    techniciansQty,
    totalQty: storeQty + techniciansQty,
    reservedQty,
    availableQty,
  };
}

function buildMovement(params: {
  stockItem: StockItem;
  fromLocation?: StockLocation;
  toLocation?: StockLocation;
  type: StockMovementType;
  quantity: number;
  reason: string;
  documentRef?: string;
  user: Pick<User, 'id' | 'name'>;
}): StockMovementRecord {
  const unitCost = params.stockItem.costPrice || 0;
  return {
    id: `mov-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    stockItemId: params.stockItem.id,
    stockItemName: params.stockItem.name,
    stockItemSku: params.stockItem.sku,
    fromLocationId: params.fromLocation?.id,
    fromLocationName: params.fromLocation?.name,
    toLocationId: params.toLocation?.id,
    toLocationName: params.toLocation?.name,
    type: params.type,
    quantity: params.quantity,
    unitCost,
    totalCost: Number((unitCost * params.quantity).toFixed(2)),
    reason: params.reason,
    documentRef: params.documentRef,
    performedByUserId: params.user.id,
    performedByUserName: params.user.name,
    createdAt: new Date().toISOString(),
  };
}

export function registerStockEntry(params: {
  stock: StockItem[];
  locations: StockLocation[];
  balances: StockLocationBalance[];
  movements: StockMovementRecord[];
  stockItemId: string;
  toLocationId: string;
  quantity: number;
  reason: string;
  documentRef?: string;
  user: Pick<User, 'id' | 'name'>;
}): StockOperationResult {
  const { stock, locations, balances, movements, stockItemId, toLocationId, quantity, reason, documentRef, user } = params;

  if (!Number.isFinite(quantity) || quantity <= 0) {
    return {
      success: false,
      errorCode: 'INVALID_QUANTITY',
      message: 'A quantidade de entrada deve ser maior que zero.',
      balances,
      movements,
      stock,
    };
  }

  const item = stock.find((s) => s.id === stockItemId && !s.isDeleted);
  if (!item) {
    return {
      success: false,
      errorCode: 'ITEM_NOT_FOUND',
      message: 'Produto não encontrado ou desativado.',
      balances,
      movements,
      stock,
    };
  }

  const toLoc = locations.find((l) => l.id === toLocationId);
  if (!toLoc) {
    return {
      success: false,
      errorCode: 'LOCATION_NOT_FOUND',
      message: 'Local de estoque de destino não encontrado.',
      balances,
      movements,
      stock,
    };
  }

  const current = getBalanceRecord(balances, item.id, toLoc.id);
  const now = new Date().toISOString();
  const nextQty = current.quantity + quantity;
  const nextBalance: StockLocationBalance = {
    ...current,
    quantity: nextQty,
    availableQty: nextQty - current.reservedQty,
    updatedAt: now,
  };

  const nextBalances = upsertBalanceRecord(balances, nextBalance);
  const mov = buildMovement({
    stockItem: item,
    toLocation: toLoc,
    type: 'ENTRADA_COMPRA',
    quantity,
    reason: reason.trim() || `Entrada de estoque em ${toLoc.name}`,
    documentRef,
    user,
  });

  const nextMovements = [mov, ...movements];
  const nextStock = recalculateStockItemsTotals(stock, nextBalances);

  return {
    success: true,
    message: `Entrada de ${quantity} un. de '${item.name}' registrada em ${toLoc.name}.`,
    balances: nextBalances,
    movements: nextMovements,
    stock: nextStock,
    newMovements: [mov],
  };
}

export function registerStockExit(params: {
  stock: StockItem[];
  locations: StockLocation[];
  balances: StockLocationBalance[];
  movements: StockMovementRecord[];
  stockItemId: string;
  fromLocationId: string;
  quantity: number;
  type?: 'SAIDA_VENDA' | 'PERDA_AVARIA';
  reason: string;
  documentRef?: string;
  user: Pick<User, 'id' | 'name'>;
  policy?: StockControlPolicy;
}): StockOperationResult {
  const {
    stock,
    locations,
    balances,
    movements,
    stockItemId,
    fromLocationId,
    quantity,
    type = 'SAIDA_VENDA',
    reason,
    documentRef,
    user,
    policy,
  } = params;

  if (!Number.isFinite(quantity) || quantity <= 0) {
    return {
      success: false,
      errorCode: 'INVALID_QUANTITY',
      message: 'A quantidade de saída deve ser maior que zero.',
      balances,
      movements,
      stock,
    };
  }

  const item = stock.find((s) => s.id === stockItemId && !s.isDeleted);
  if (!item) {
    return {
      success: false,
      errorCode: 'ITEM_NOT_FOUND',
      message: 'Produto não encontrado ou desativado.',
      balances,
      movements,
      stock,
    };
  }

  const fromLoc = locations.find((l) => l.id === fromLocationId);
  if (!fromLoc) {
    return {
      success: false,
      errorCode: 'LOCATION_NOT_FOUND',
      message: 'Local de origem não encontrado.',
      balances,
      movements,
      stock,
    };
  }

  const current = getBalanceRecord(balances, item.id, fromLoc.id);
  const allowNegative = Boolean(policy?.allowNegativeStock);

  if (!allowNegative && current.availableQty < quantity) {
    return {
      success: false,
      errorCode: 'INSUFFICIENT_STOCK',
      message: `Saldo disponível insuficiente em '${fromLoc.name}' para '${item.name}'. Disponível: ${current.availableQty}, Solicitado: ${quantity}.`,
      balances,
      movements,
      stock,
    };
  }

  const now = new Date().toISOString();
  const nextQty = current.quantity - quantity;
  const nextBalance: StockLocationBalance = {
    ...current,
    quantity: nextQty,
    availableQty: nextQty - current.reservedQty,
    updatedAt: now,
  };

  const nextBalances = upsertBalanceRecord(balances, nextBalance);
  const mov = buildMovement({
    stockItem: item,
    fromLocation: fromLoc,
    type,
    quantity,
    reason: reason.trim() || `Saída de estoque de ${fromLoc.name}`,
    documentRef,
    user,
  });

  const nextMovements = [mov, ...movements];
  const nextStock = recalculateStockItemsTotals(stock, nextBalances);

  return {
    success: true,
    message: `Saída de ${quantity} un. de '${item.name}' registrada em ${fromLoc.name}.`,
    balances: nextBalances,
    movements: nextMovements,
    stock: nextStock,
    newMovements: [mov],
  };
}

export function transferStockBetweenLocations(params: {
  stock: StockItem[];
  locations: StockLocation[];
  balances: StockLocationBalance[];
  movements: StockMovementRecord[];
  stockItemId: string;
  fromLocationId: string;
  toLocationId: string;
  quantity: number;
  reason?: string;
  documentRef?: string;
  user: Pick<User, 'id' | 'name'>;
  policy?: StockControlPolicy;
}): StockOperationResult {
  const {
    stock,
    locations,
    balances,
    movements,
    stockItemId,
    fromLocationId,
    toLocationId,
    quantity,
    reason,
    documentRef,
    user,
    policy,
  } = params;

  if (!Number.isFinite(quantity) || quantity <= 0) {
    return {
      success: false,
      errorCode: 'INVALID_QUANTITY',
      message: 'A quantidade transferida deve ser maior que zero.',
      balances,
      movements,
      stock,
    };
  }

  if (fromLocationId === toLocationId) {
    return {
      success: false,
      errorCode: 'SAME_LOCATION',
      message: 'O local de origem e o local de destino devem ser diferentes.',
      balances,
      movements,
      stock,
    };
  }

  const item = stock.find((s) => s.id === stockItemId && !s.isDeleted);
  if (!item) {
    return {
      success: false,
      errorCode: 'ITEM_NOT_FOUND',
      message: 'Produto não encontrado ou desativado.',
      balances,
      movements,
      stock,
    };
  }

  const fromLoc = locations.find((l) => l.id === fromLocationId);
  const toLoc = locations.find((l) => l.id === toLocationId);
  if (!fromLoc || !toLoc) {
    return {
      success: false,
      errorCode: 'LOCATION_NOT_FOUND',
      message: 'Local de origem ou destino não encontrado.',
      balances,
      movements,
      stock,
    };
  }

  const fromBal = getBalanceRecord(balances, item.id, fromLoc.id);
  const toBal = getBalanceRecord(balances, item.id, toLoc.id);
  const allowNegative = Boolean(policy?.allowNegativeStock);

  if (!allowNegative && fromBal.availableQty < quantity) {
    return {
      success: false,
      errorCode: 'INSUFFICIENT_STOCK',
      message: `Saldo disponível insuficiente em '${fromLoc.name}' para transferir '${item.name}'. Disponível: ${fromBal.availableQty}, Solicitado: ${quantity}.`,
      balances,
      movements,
      stock,
    };
  }

  const now = new Date().toISOString();
  const nextFromQty = fromBal.quantity - quantity;
  const nextToQty = toBal.quantity + quantity;

  let nextBalances = upsertBalanceRecord(balances, {
    ...fromBal,
    quantity: nextFromQty,
    availableQty: nextFromQty - fromBal.reservedQty,
    updatedAt: now,
  });

  nextBalances = upsertBalanceRecord(nextBalances, {
    ...toBal,
    quantity: nextToQty,
    availableQty: nextToQty - toBal.reservedQty,
    updatedAt: now,
  });

  const mov = buildMovement({
    stockItem: item,
    fromLocation: fromLoc,
    toLocation: toLoc,
    type: 'TRANSFERENCIA_ENVIO',
    quantity,
    reason:
      reason?.trim() ||
      `Transferência de ${fromLoc.name} para ${toLoc.name}`,
    documentRef,
    user,
  });

  const nextMovements = [mov, ...movements];
  const nextStock = recalculateStockItemsTotals(stock, nextBalances);

  return {
    success: true,
    message: `Transferência de ${quantity} un. de '${item.name}' (${fromLoc.name} → ${toLoc.name}) concluída.`,
    balances: nextBalances,
    movements: nextMovements,
    stock: nextStock,
    newMovements: [mov],
  };
}

export function reserveStockForWorkOrder(params: {
  stock: StockItem[];
  locations: StockLocation[];
  balances: StockLocationBalance[];
  movements: StockMovementRecord[];
  stockItemId: string;
  stockLocationId: string;
  quantity: number;
  workOrderCode: string;
  user: Pick<User, 'id' | 'name'>;
  policy?: StockControlPolicy;
}): StockOperationResult {
  const {
    stock,
    locations,
    balances,
    movements,
    stockItemId,
    stockLocationId,
    quantity,
    workOrderCode,
    user,
    policy,
  } = params;

  if (!Number.isFinite(quantity) || quantity <= 0) {
    return {
      success: false,
      errorCode: 'INVALID_QUANTITY',
      message: 'A quantidade reservada deve ser maior que zero.',
      balances,
      movements,
      stock,
    };
  }

  const item = stock.find((s) => s.id === stockItemId && !s.isDeleted);
  if (!item) {
    return {
      success: false,
      errorCode: 'ITEM_NOT_FOUND',
      message: 'Produto não encontrado ou desativado.',
      balances,
      movements,
      stock,
    };
  }

  const loc = locations.find((l) => l.id === stockLocationId);
  if (!loc) {
    return {
      success: false,
      errorCode: 'LOCATION_NOT_FOUND',
      message: 'Local de estoque para reserva não encontrado.',
      balances,
      movements,
      stock,
    };
  }

  const bal = getBalanceRecord(balances, item.id, loc.id);
  const allowNegative = Boolean(policy?.allowNegativeStock);

  if (!allowNegative && bal.availableQty < quantity) {
    return {
      success: false,
      errorCode: 'INSUFFICIENT_STOCK',
      message: `Saldo disponível insuficiente em '${loc.name}' para reservar '${item.name}' na OS ${workOrderCode}. Disponível: ${bal.availableQty}.`,
      balances,
      movements,
      stock,
    };
  }

  const now = new Date().toISOString();
  const nextReserved = bal.reservedQty + quantity;
  const nextBalances = upsertBalanceRecord(balances, {
    ...bal,
    reservedQty: nextReserved,
    availableQty: bal.quantity - nextReserved,
    updatedAt: now,
  });

  const mov = buildMovement({
    stockItem: item,
    fromLocation: loc,
    type: 'RESERVA_OS',
    quantity,
    reason: `Reserva de material para ${workOrderCode} em ${loc.name}`,
    documentRef: workOrderCode,
    user,
  });

  return {
    success: true,
    message: `${quantity} un. de '${item.name}' reservadas em ${loc.name} para ${workOrderCode}.`,
    balances: nextBalances,
    movements: [mov, ...movements],
    stock,
    newMovements: [mov],
  };
}

export function adjustStockInventory(params: {
  stock: StockItem[];
  locations: StockLocation[];
  balances: StockLocationBalance[];
  movements: StockMovementRecord[];
  stockItemId: string;
  stockLocationId: string;
  newQuantity: number;
  reason: string;
  user: Pick<User, 'id' | 'name'>;
  policy?: StockControlPolicy;
}): StockOperationResult {
  const {
    stock,
    locations,
    balances,
    movements,
    stockItemId,
    stockLocationId,
    newQuantity,
    reason,
    user,
    policy,
  } = params;

  if (!reason || reason.trim().length < 5) {
    return {
      success: false,
      errorCode: 'JUSTIFICATION_REQUIRED',
      message: 'Informe uma justificativa clara (mínimo 5 caracteres) para o ajuste de inventário.',
      balances,
      movements,
      stock,
    };
  }

  const allowNegative = Boolean(policy?.allowNegativeStock);
  if (!Number.isFinite(newQuantity) || (!allowNegative && newQuantity < 0)) {
    return {
      success: false,
      errorCode: 'NEGATIVE_STOCK_FORBIDDEN',
      message: 'Estoque negativo não permitido sem regra administrativa explícita.',
      balances,
      movements,
      stock,
    };
  }

  const item = stock.find((s) => s.id === stockItemId);
  if (!item) {
    return {
      success: false,
      errorCode: 'ITEM_NOT_FOUND',
      message: 'Produto não encontrado.',
      balances,
      movements,
      stock,
    };
  }

  const loc = locations.find((l) => l.id === stockLocationId);
  if (!loc) {
    return {
      success: false,
      errorCode: 'LOCATION_NOT_FOUND',
      message: 'Local de estoque não encontrado.',
      balances,
      movements,
      stock,
    };
  }

  const bal = getBalanceRecord(balances, item.id, loc.id);
  if (!allowNegative && newQuantity < bal.reservedQty) {
    return {
      success: false,
      errorCode: 'RESERVED_EXCEEDS_NEW_QTY',
      message: `Não é possível ajustar o saldo para ${newQuantity}, pois há ${bal.reservedQty} un. reservadas para OS em aberto.`,
      balances,
      movements,
      stock,
    };
  }

  const delta = newQuantity - bal.quantity;
  const now = new Date().toISOString();
  const nextBalances = upsertBalanceRecord(balances, {
    ...bal,
    quantity: newQuantity,
    availableQty: newQuantity - bal.reservedQty,
    updatedAt: now,
  });

  const mov = buildMovement({
    stockItem: item,
    fromLocation: delta < 0 ? loc : undefined,
    toLocation: delta >= 0 ? loc : undefined,
    type: 'AJUSTE_INVENTARIO',
    quantity: Math.abs(delta),
    reason: `Ajuste de inventário (${bal.quantity} → ${newQuantity}): ${reason.trim()}`,
    documentRef: `INV-${new Date().toISOString().slice(0, 10)}`,
    user,
  });

  const nextMovements = [mov, ...movements];
  const nextStock = recalculateStockItemsTotals(stock, nextBalances);

  return {
    success: true,
    message: `Inventário ajustado em ${loc.name}: '${item.name}' (${bal.quantity} → ${newQuantity}).`,
    balances: nextBalances,
    movements: nextMovements,
    stock: nextStock,
    newMovements: [mov],
  };
}

export function resolveConsumptionLocation(
  locations: StockLocation[],
  order: { assignedTechId?: string; assignedTechnicianId?: string },
  material: Pick<WorkOrderMaterialItem, 'stockLocationId'>
): StockLocation | undefined {
  if (material.stockLocationId) {
    const explicit = locations.find((l) => l.id === material.stockLocationId);
    if (explicit) return explicit;
  }
  const techId = order.assignedTechId || order.assignedTechnicianId;
  const techLoc = getTechnicianLocation(locations, techId);
  if (techLoc) return techLoc;
  return getStoreLocation(locations);
}

export function consumeWorkOrderMaterials(params: {
  stock: StockItem[];
  locations: StockLocation[];
  balances: StockLocationBalance[];
  movements: StockMovementRecord[];
  order: { id: string; code?: string; status: string; assignedTechId?: string; assignedTechnicianId?: string };
  materials: WorkOrderMaterialItem[];
  user: Pick<User, 'id' | 'name'>;
  policy?: StockControlPolicy;
}): StockOperationResult {
  const {
    stock,
    locations,
    balances,
    movements,
    order,
    materials,
    user,
    policy,
  } = params;

  const docRef = order.code || order.id;
  const allowNegative = Boolean(policy?.allowNegativeStock);

  // Regra obrigatória: impedir baixa duplicada de materiais
  const pendingMaterials = materials.filter((m) => !m.deductedFromStock);
  if (pendingMaterials.length === 0) {
    return {
      success: false,
      errorCode: 'DUPLICATE_DEDUCTION',
      message: `Os materiais da OS ${docRef} já tiveram baixa registrada anteriormente. Baixa duplicada bloqueada.`,
      balances,
      movements,
      stock,
      updatedMaterials: materials,
      newMovements: [],
    };
  }

  let workingBalances = [...balances];
  const createdMovements: StockMovementRecord[] = [];
  const updatedMaterials: WorkOrderMaterialItem[] = [];
  const now = new Date().toISOString();

  for (const mat of materials) {
    if (mat.deductedFromStock) {
      updatedMaterials.push(mat);
      continue;
    }

    // Verifica também no histórico de movimentações para impedir duplicidade por materialId/docRef
    const alreadyLogged = movements.some(
      (mv) =>
        mv.type === 'SAIDA_ORDEM_SERVICO' &&
        mv.documentRef === docRef &&
        mv.stockItemId === mat.stockItemId &&
        mv.reason.includes(mat.id)
    );
    if (alreadyLogged) {
      return {
        success: false,
        errorCode: 'DUPLICATE_DEDUCTION',
        message: `Baixa duplicada bloqueada para '${mat.name}' na OS ${docRef}.`,
        balances,
        movements,
        stock,
        updatedMaterials: materials,
        newMovements: [],
      };
    }

    const item = stock.find((s) => s.id === mat.stockItemId);
    if (!item) {
      return {
        success: false,
        errorCode: 'ITEM_NOT_FOUND',
        message: `Item '${mat.name}' não encontrado no estoque.`,
        balances,
        movements,
        stock,
      };
    }

    const targetLoc = resolveConsumptionLocation(locations, order, mat);
    if (!targetLoc) {
      return {
        success: false,
        errorCode: 'LOCATION_NOT_FOUND',
        message: `Nenhum local de estoque configurado para baixar '${mat.name}'.`,
        balances,
        movements,
        stock,
      };
    }

    const bal = getBalanceRecord(workingBalances, item.id, targetLoc.id);
    const releaseReservation = Math.min(
      bal.reservedQty,
      mat.reservedFromStock ? mat.quantity : 0
    );
    const effectiveAvailable = bal.availableQty + releaseReservation;

    if (!allowNegative && effectiveAvailable < mat.quantity) {
      return {
        success: false,
        errorCode: 'INSUFFICIENT_STOCK',
        message: `Saldo insuficiente em '${targetLoc.name}' para concluir a OS ${docRef} com '${item.name}'. Disponível: ${effectiveAvailable}, Necessário: ${mat.quantity}.`,
        balances,
        movements,
        stock,
      };
    }

    const nextQty = bal.quantity - mat.quantity;
    const nextReserved = bal.reservedQty - releaseReservation;

    workingBalances = upsertBalanceRecord(workingBalances, {
      ...bal,
      quantity: nextQty,
      reservedQty: nextReserved,
      availableQty: nextQty - nextReserved,
      updatedAt: now,
    });

    const mov = buildMovement({
      stockItem: item,
      fromLocation: targetLoc,
      type: 'SAIDA_ORDEM_SERVICO',
      quantity: mat.quantity,
      reason: `Consumo automático na conclusão da OS ${docRef} (ref: ${mat.id})`,
      documentRef: docRef,
      user,
    });
    createdMovements.push(mov);

    updatedMaterials.push({
      ...mat,
      stockLocationId: targetLoc.id,
      stockLocationName: targetLoc.name,
      reservedFromStock: false,
      deductedFromStock: true,
    });
  }

  const nextMovements = [...createdMovements, ...movements];
  const nextStock = recalculateStockItemsTotals(stock, workingBalances);

  return {
    success: true,
    message: `Baixa automática de ${createdMovements.length} item(ns) realizada na OS ${docRef}.`,
    balances: workingBalances,
    movements: nextMovements,
    stock: nextStock,
    updatedMaterials,
    newMovements: createdMovements,
  };
}

export function getStockAlerts(
  stock: StockItem[],
  balances: StockLocationBalance[],
  locations: StockLocation[]
): StockAlertItem[] {
  const alerts: StockAlertItem[] = [];
  for (const item of stock) {
    if (item.isDeleted) continue;
    const summary = getItemLocationSummary(item.id, balances, locations);
    const effectiveQty = balances.some((b) => b.stockItemId === item.id)
      ? summary.totalQty
      : item.currentStock;

    if (effectiveQty <= item.minStockAlert) {
      alerts.push({
        stockItemId: item.id,
        sku: item.sku,
        name: item.name,
        category: item.category,
        storeQty: summary.storeQty,
        techniciansQty: summary.techniciansQty,
        totalQty: effectiveQty,
        reservedQty: summary.reservedQty,
        availableQty: summary.availableQty,
        minStockAlert: item.minStockAlert,
        severity: effectiveQty <= 0 ? 'CRITICO' : 'ALERTA',
      });
    }
  }
  return alerts;
}
