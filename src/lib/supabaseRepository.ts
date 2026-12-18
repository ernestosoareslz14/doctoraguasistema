import { supabase } from './supabase';
import {
  AuditLogEntry,
  CommercialQuote,
  CRMOpportunity,
  Customer,
  FilterReplacementItem,
  FinancialTransaction,
  MaintenanceLog,
  Motorcycle,
  Purifier,
  Role,
  SaleRecord,
  StockItem,
  StockLocation,
  StockLocationBalance,
  StockMovementRecord,
  Technician,
  User,
  WorkOrder,
} from '../types';
import { determineFilterStatus } from '../utils/customerEquipmentUtils';

function toDateStr(val?: string | null): string {
  if (!val) return new Date().toISOString().split('T')[0];
  return String(val).split('T')[0];
}

export interface SupabaseHydrationPayload {
  users: User[];
  customers: Customer[];
  purifiers: Purifier[];
  filterReplacements: FilterReplacementItem[];
  workOrders: WorkOrder[];
  technicians: Technician[];
  stock: StockItem[];
  stockLocations: StockLocation[];
  stockBalances: StockLocationBalance[];
  stockMovements: StockMovementRecord[];
  stockLocationBreakdown: Record<string, { storeQty: number; techniciansQty: number }>;
  financialTransactions: FinancialTransaction[];
  sales: SaleRecord[];
  quotes: CommercialQuote[];
  crmOpportunities: CRMOpportunity[];
  auditLogs: AuditLogEntry[];
  motorcycles: Motorcycle[];
  maintenanceLogs: MaintenanceLog[];
}

export async function fetchAllSystemDataFromSupabase(): Promise<SupabaseHydrationPayload> {
  if (!supabase) {
    throw new Error('Supabase não configurado no ambiente.');
  }

  const [
    usersRes,
    customersRes,
    addressesRes,
    contactsRes,
    purifiersRes,
    modelsRes,
    replacementsRes,
    ordersRes,
    techsRes,
    stockRes,
    balancesRes,
    locationsRes,
    movementsRes,
    finRes,
    salesRes,
    quotesRes,
    crmRes,
    auditRes,
    fleetRes,
    maintRes,
  ] = await Promise.all([
    supabase.from('users').select('*').order('createdAt', { ascending: true }),
    supabase.from('customers').select('*').eq('isDeleted', false).order('createdAt', { ascending: false }),
    supabase.from('customer_addresses').select('*'),
    supabase.from('customer_contacts').select('*'),
    supabase.from('purifiers').select('*').eq('isDeleted', false).order('createdAt', { ascending: false }),
    supabase.from('purifier_models').select('*'),
    supabase.from('filter_replacements').select('*').order('scheduledDate', { ascending: false }),
    supabase.from('work_orders').select('*').eq('isDeleted', false).order('createdAt', { ascending: false }),
    supabase.from('technicians').select('*').eq('isDeleted', false),
    supabase.from('stock_items').select('*').eq('isDeleted', false),
    supabase.from('stock_balances').select('*'),
    supabase.from('stock_locations').select('*').eq('isDeleted', false),
    supabase.from('stock_movements').select('*').order('createdAt', { ascending: false }).limit(200),
    supabase.from('financial_transactions').select('*').eq('isDeleted', false).order('dueDate', { ascending: false }),
    supabase.from('sales').select('*').order('createdAt', { ascending: false }),
    supabase.from('quotes').select('*').order('createdAt', { ascending: false }),
    supabase.from('crm_leads').select('*').order('createdAt', { ascending: false }),
    supabase.from('audit_logs').select('*').order('createdAt', { ascending: false }).limit(50),
    supabase.from('fleet_vehicles').select('*'),
    supabase.from('fleet_maintenances').select('*').order('maintenanceDate', { ascending: false }),
  ]);

  const addresses = addressesRes.data || [];
  const contacts = contactsRes.data || [];
  const models = modelsRes.data || [];
  const replacements = replacementsRes.data || [];
  const balances = balancesRes.data || [];
  const locations = locationsRes.data || [];
  const locationTypeMap = new Map(locations.map((l: any) => [l.id, l.type]));

  const users: User[] = (usersRes.data || []).map((u: any) => ({
    id: u.id,
    name: String(u.name || '').replace(/^Dr\.\s+/i, '').replace(/^Dra\.\s+/i, ''),
    email: u.email,
    role: u.role as Role,
    active: u.active ?? true,
    phone: u.phone || undefined,
    failedLoginAttempts: u.failedLoginAttempts || 0,
    lockoutUntil: u.lockoutUntil || null,
    lastLoginAt: u.lastLoginAt || undefined,
    createdAt: u.createdAt,
  }));

  const customers: Customer[] = (customersRes.data || []).map((c: any) => {
    const custAddrs = addresses.filter((a: any) => a.customerId === c.id);
    const primaryAddr = custAddrs.find((a: any) => a.isPrimary) || custAddrs[0];
    const custContacts = contacts.filter((ct: any) => ct.customerId === c.id);
    return {
      id: c.id,
      code: c.code || undefined,
      name: String(c.name || '').replace(/^Dra\.\s+/, ''),
      tradeName: c.tradeName || undefined,
      type: c.type,
      document: c.document || '',
      phone: c.mainPhone || '',
      email: c.mainEmail || '',
      district: primaryAddr?.district || 'São Luís',
      street: primaryAddr?.street || '',
      number: primaryAddr?.number || 'S/N',
      complement: primaryAddr?.complement || undefined,
      zipCode: primaryAddr?.zipCode || '65000-000',
      city: primaryAddr?.city || 'São Luís',
      state: primaryAddr?.state || 'MA',
      latitude: Number(primaryAddr?.latitude || -2.502),
      longitude: Number(primaryAddr?.longitude || -44.289),
      activePurifiersCount: 0,
      origin: c.origin || 'INDICACAO',
      notes: c.notes || undefined,
      createdAt: toDateStr(c.createdAt),
      addresses: custAddrs.map((a: any) => ({
        id: a.id,
        customerId: c.id,
        type: (a.type as any) || 'INSTALACAO',
        zipCode: a.zipCode || '',
        street: a.street,
        number: a.number,
        complement: a.complement || undefined,
        district: a.district,
        city: a.city,
        state: a.state,
        latitude: a.latitude || undefined,
        longitude: a.longitude || undefined,
        isPrimary: Boolean(a.isPrimary),
      })),
      contacts: custContacts.map((ct: any) => ({
        id: ct.id,
        customerId: c.id,
        name: ct.name,
        type: ct.isWhatsApp ? ('WHATSAPP' as const) : ('TELEFONE' as const),
        role: ct.roleOrDepartment || undefined,
        phone: ct.phone,
        email: ct.email || undefined,
        isPrimary: Boolean(ct.isPrimary),
      })),
    };
  });

  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const modelMap = new Map(models.map((m: any) => [m.id, m]));
  const addressMap = new Map(addresses.map((a: any) => [a.id, a]));

  const purifiers: Purifier[] = (purifiersRes.data || []).map((p: any) => {
    const cust = customerMap.get(p.customerId);
    const model: any = modelMap.get(p.purifierModelId);
    const addr: any = p.addressId ? addressMap.get(p.addressId) : undefined;
    const nextDate = toDateStr(p.nextReplacementDate);
    const statusInfo = determineFilterStatus(nextDate);
    const purReplacements = replacements.filter((r: any) => r.purifierId === p.id);

    return {
      id: p.id,
      customerId: p.customerId,
      customerName: cust?.name || 'Cliente Doctor Água',
      addressId: p.addressId || undefined,
      addressDistrict: addr?.district || cust?.district || 'São Luís',
      addressStreet: addr?.street || cust?.street || '',
      brand: model?.brand || 'IBBL',
      model: model?.modelName || p.nickname || 'Purificador',
      serialNumber: p.serialNumber || `SN-${p.id.slice(0, 6).toUpperCase()}`,
      installationDate: toDateStr(p.installationDate),
      locationInProperty: p.locationInProperty || p.nickname || 'Copa / Cozinha',
      voltage: (p.voltage as Purifier['voltage']) || '220V',
      cycleMonths: p.cycleMonths || model?.defaultCycleMonths || 6,
      lastReplacementDate: toDateStr(p.lastReplacementDate || p.installationDate),
      nextReplacementDate: nextDate,
      filterStatus: statusInfo.status,
      refillModel: model?.specifications || `Refil ${model?.brand || ''} ${model?.modelName || ''}`.trim(),
      replacementHistory: purReplacements
        .filter((r: any) => r.completedDate)
        .map((r: any) => ({
          id: r.id,
          purifierId: p.id,
          date: toDateStr(r.completedDate),
          refillModel: r.installedRefillSerial || 'Refil Homologado',
          technicianName: 'Equipe Doctor Água',
          observations: r.observations || undefined,
        })),
    };
  });

  const filterReplacements: FilterReplacementItem[] = purifiers.map((p) => {
    const cust = customerMap.get(p.customerId);
    const statusInfo = determineFilterStatus(p.nextReplacementDate);
    const latestRep: any = replacements.find((r: any) => r.purifierId === p.id);
    return {
      id: latestRep?.id || `fr-${p.id}`,
      purifierId: p.id,
      purifierModel: p.model,
      purifierBrand: p.brand,
      customerId: p.customerId,
      customerName: p.customerName,
      customerDistrict: p.addressDistrict || cust?.district || 'São Luís',
      customerPhone: cust?.phone || '',
      scheduledDate: p.nextReplacementDate,
      status: statusInfo.status,
      daysRemaining: statusInfo.daysRemaining,
      refillModel: p.refillModel,
      lastChangedDate: p.lastReplacementDate,
      whatsappNotified: Boolean(latestRep?.notifiedViaWhatsApp),
    };
  });

  const technicians: Technician[] = (techsRes.data || []).map((t: any) => {
    const resolvedStatus = t.currentStatus || t.status || 'DISPONIVEL';
    return {
      id: t.id,
      userId: t.userId || undefined,
      name: t.name,
      phone: t.phone,
      cpf: t.document || t.cpf || undefined,
      cnh: t.cnhNumber || t.cnh || undefined,
      vehicle: t.vehicleModel ? `${t.vehicleModel} - ${t.vehiclePlate || ''}` : 'Motocicleta Operacional',
      status: resolvedStatus,
      workdayStatus: resolvedStatus === 'OFFLINE' ? 'FORA_DE_JORNADA' : 'EM_JORNADA',
      gpsConsentAccepted: true,
      currentDistrict: t.currentDistrict || 'Renascença',
      assignedOrdersToday: 0,
      completedOrdersToday: 0,
      latitude: Number(t.currentLatitude ?? t.currentLat ?? -2.5028),
      longitude: Number(t.currentLongitude ?? t.currentLng ?? -44.2789),
      rating: Number(t.rating || 4.9),
      isOnline: resolvedStatus !== 'OFFLINE',
      lastGpsUpdate: t.lastLocationAt || t.lastGpsUpdateAt || undefined,
    };
  });

  const techMap = new Map(technicians.map((t) => [t.id, t]));
  const purifierMap = new Map(purifiers.map((p) => [p.id, p]));

  const workOrders: WorkOrder[] = (ordersRes.data || []).map((o: any) => {
    const cust = customerMap.get(o.customerId);
    const addr: any = o.addressId ? addressMap.get(o.addressId) : undefined;
    const pur = o.purifierId ? purifierMap.get(o.purifierId) : undefined;
    const tech = o.assignedTechId ? techMap.get(o.assignedTechId) : undefined;
    const totalAmount = typeof o.totalAmountCents === 'number' ? o.totalAmountCents / 100 : 180;

    return {
      id: o.id,
      code: o.code,
      customerId: o.customerId,
      customerName: cust?.name || 'Cliente Doctor Água',
      customerPhone: cust?.phone || '',
      addressId: o.addressId || undefined,
      district: addr?.district || cust?.district || 'São Luís',
      address: addr ? `${addr.street}, ${addr.number}` : cust?.street || 'São Luís',
      purifierId: o.purifierId || undefined,
      purifierInfo: pur ? `${pur.brand} ${pur.model}` : undefined,
      type: o.type,
      status: o.status,
      priority: o.priority,
      scheduledDate: toDateStr(o.scheduledDate),
      scheduledTimeWindow: o.scheduledPeriod === 'TARDE' ? '14:00 - 17:00' : '09:00 - 12:00',
      assignedTechId: o.assignedTechId || undefined,
      assignedTechName: tech?.name || undefined,
      description: o.description,
      waterPressureBar: o.waterPressureBar ? Number(o.waterPressureBar) : undefined,
      tdsPpmInput: o.tdsInputPpm || undefined,
      tdsPpmOutput: o.tdsOutputPpm || undefined,
      leakCheckPassed: Boolean(o.leakCheckPassed),
      sanitizationDone: Boolean(o.sanitizationDone),
      clientSignature: o.clientSignatureUrl || undefined,
      clientSignerName: o.clientSignatureName || undefined,
      completedAt: o.finishedAt || undefined,
      totalAmount,
      totalAmountCents: o.totalAmountCents,
      createdAt: o.createdAt,
    };
  });

  const stockLocationBreakdown: Record<string, { storeQty: number; techniciansQty: number }> = {};
  const stock: StockItem[] = (stockRes.data || []).map((s: any) => {
    const itemBalances = balances.filter((b: any) => b.stockItemId === s.id);
    let storeQty = 0;
    let techniciansQty = 0;
    itemBalances.forEach((b: any) => {
      const q = Number(b.quantity || 0);
      const locType = locationTypeMap.get(b.stockLocationId);
      if (locType === 'VEICULO_TECNICO') {
        techniciansQty += q;
      } else {
        storeQty += q;
      }
    });
    stockLocationBreakdown[s.id] = { storeQty, techniciansQty };
    const qty = storeQty + techniciansQty;
    return {
      id: s.id,
      sku: s.sku,
      name: s.name,
      category: s.category,
      currentStock: qty,
      minStockAlert: s.minStockAlert || 5,
      costPrice: Number(s.costPriceCents || 0) / 100,
      salePrice: Number(s.salePriceCents || 0) / 100,
      locationBin: s.locationBin || 'Matriz São Luís',
      compatibleModels: s.compatibleModels ? String(s.compatibleModels).split(',').map((x) => x.trim()) : [],
      status: s.isDeleted ? 'DESATIVADO' : 'ATIVO',
      isDeleted: Boolean(s.isDeleted),
    };
  });

  const stockLocations: StockLocation[] = (locationsRes.data || []).map((l: any) => ({
    id: l.id,
    code: l.code,
    name: l.name,
    type: l.type,
    technicianId: l.technicianId || undefined,
    technicianName: l.technicianId ? techMap.get(l.technicianId)?.name : undefined,
    address: l.address || undefined,
    isActive: !l.isDeleted,
  }));

  const stockBalances: StockLocationBalance[] = balances.map((b: any) => ({
    id: b.id,
    stockItemId: b.stockItemId,
    stockLocationId: b.stockLocationId,
    quantity: Number(b.quantity || 0),
    reservedQty: Number(b.reservedQty || 0),
    availableQty: Number(b.availableQty ?? (Number(b.quantity || 0) - Number(b.reservedQty || 0))),
    updatedAt: b.updatedAt || new Date().toISOString(),
  }));

  const stockItemMap = new Map(stock.map((s) => [s.id, s]));
  const stockLocMap = new Map(stockLocations.map((l) => [l.id, l]));
  const userMap = new Map(users.map((u) => [u.id, u]));

  const stockMovements: StockMovementRecord[] = (movementsRes.data || []).map((m: any) => {
    const item = stockItemMap.get(m.stockItemId);
    const fromLoc = m.fromLocationId ? stockLocMap.get(m.fromLocationId) : undefined;
    const toLoc = m.toLocationId ? stockLocMap.get(m.toLocationId) : undefined;
    const actor = m.performedByUserId ? userMap.get(m.performedByUserId) : undefined;
    return {
      id: m.id,
      stockItemId: m.stockItemId,
      stockItemName: item?.name,
      stockItemSku: item?.sku,
      fromLocationId: m.fromLocationId || undefined,
      fromLocationName: fromLoc?.name,
      toLocationId: m.toLocationId || undefined,
      toLocationName: toLoc?.name,
      type: m.type,
      quantity: Number(m.quantity || 0),
      unitCost: Number(m.unitCostCents || 0) / 100,
      totalCost: Number(m.totalCostCents || 0) / 100,
      reason: m.reason || 'Movimentação registrada',
      documentRef: m.documentRef || undefined,
      performedByUserId: m.performedByUserId || 'system',
      performedByUserName: actor?.name || 'Sistema Doctor Água',
      createdAt: m.createdAt || new Date().toISOString(),
    };
  });

  const financialTransactions: FinancialTransaction[] = (finRes.data || []).map((f: any) => {
    const cust = f.customerId ? customerMap.get(f.customerId) : undefined;
    return {
      id: f.id,
      description: f.description,
      entityName: cust?.name || 'Doctor Água',
      customerName: cust?.name,
      customerId: f.customerId || undefined,
      workOrderId: f.workOrderId || undefined,
      documentNumber: f.documentNumber || undefined,
      dueDate: toDateStr(f.dueDate),
      paymentDate: f.paymentDate ? toDateStr(f.paymentDate) : undefined,
      amount: Number(f.amountCents || 0) / 100,
      type: f.type,
      status: f.status,
      paymentMethod: f.paymentMethod || undefined,
      category: f.category,
      notes: f.notes || undefined,
      createdAt: f.createdAt,
    };
  });

  const sales: SaleRecord[] = (salesRes.data || []).map((s: any) => ({
    id: s.id,
    code: s.code,
    customerId: s.customerId || undefined,
    customerName: s.customerName || customerMap.get(s.customerId)?.name || 'Cliente Balcão',
    items: [],
    totalAmount: Number(s.totalCents || 0) / 100,
    paymentMethod: s.paymentMethod,
    status: s.status === 'CONCLUIDA' ? 'PAGO' : s.status,
    createdAt: s.createdAt,
  }));

  const quotes: CommercialQuote[] = (quotesRes.data || []).map((q: any) => ({
    id: q.id,
    code: q.code,
    customerId: q.customerId || undefined,
    customerName: q.customerName || customerMap.get(q.customerId)?.name || 'Cliente',
    customerPhone: q.customerPhone || '',
    purifierModel: q.notes || 'Purificador Doctor Água',
    totalAmount: Number(q.totalCents || 0) / 100,
    status: q.status,
    validUntil: toDateStr(q.validUntil),
    createdAt: q.createdAt,
  }));

  const crmOpportunities: CRMOpportunity[] = (crmRes.data || []).map((l: any) => ({
    id: l.id,
    customerName: l.name,
    phone: l.phone,
    email: l.email || undefined,
    district: l.district || 'São Luís',
    expectedValue: Number(l.estimatedValueCents || 0) / 100,
    stage: 'PROSPECCAO',
    source: l.origin || 'INDICACAO',
    notes: l.notes || undefined,
    createdAt: l.createdAt,
  }));

  const auditLogs: AuditLogEntry[] = (auditRes.data || []).map((a: any) => ({
    id: a.id,
    actorName: a.actorName,
    actorRole: (a.actorRole as Role) || 'ADMIN',
    action: a.action,
    entity: a.entity,
    entityId: a.entityId || undefined,
    newValuesJson: a.newValuesJson ? JSON.stringify(a.newValuesJson) : undefined,
    createdAt: a.createdAt,
  }));

  const motorcycles: Motorcycle[] = (fleetRes.data || []).map((v: any) => ({
    id: v.id,
    plate: v.plate,
    model: v.model,
    year: 2024,
    assignedTechnicianId: v.assignedTechId || undefined,
    assignedTechnicianName: v.assignedTechId ? techMap.get(v.assignedTechId)?.name : undefined,
    currentKm: v.currentKm || 0,
    lastOilChangeKm: v.currentKm || 0,
    nextOilChangeKm: (v.currentKm || 0) + 1000,
    nextRevisionKm: (v.currentKm || 0) + 3000,
    status: (v.status === 'EM_ROTA' || v.status === 'EM_MANUTENCAO' || v.status === 'REVISAO_PENDENTE'
      ? v.status
      : 'DISPONIVEL') as Motorcycle['status'],
    consumptionAvgKmL: 38.5,
    createdAt: v.createdAt || new Date().toISOString(),
  }));

  const maintenanceLogs: MaintenanceLog[] = (maintRes.data || []).map((m: any) => ({
    id: m.id,
    motorcycleId: m.vehicleId,
    motorcyclePlate: motorcycles.find((mc) => mc.id === m.vehicleId)?.plate || '',
    type: m.type,
    date: toDateStr(m.maintenanceDate),
    odometerKm: m.kmAtService || 0,
    description: m.description,
    cost: Number(m.costCents || 0) / 100,
    workshop: 'Oficina Autorizada',
    isCompleted: true,
    createdAt: m.createdAt,
  }));

  return {
    users,
    customers,
    purifiers,
    filterReplacements,
    workOrders,
    technicians,
    stock,
    stockLocations,
    stockBalances,
    stockMovements,
    stockLocationBreakdown,
    financialTransactions,
    sales,
    quotes,
    crmOpportunities,
    auditLogs,
    motorcycles,
    maintenanceLogs,
  };
}
