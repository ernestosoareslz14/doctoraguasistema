/**
 * Doctor Água 360 — Tipos Centrais da Plataforma
 * Espelham o Prisma Schema (PostgreSQL 16) e as necessidades de UI
 */

export type Role = 
  | 'ADMIN' 
  | 'GERENTE' 
  | 'ATENDENTE_VENDEDOR' 
  | 'FINANCEIRO' 
  | 'ESTOQUISTA' 
  | 'TECNICO' 
  | 'CLIENTE'
  // Compatibilidade com código legado
  | 'GESTOR'
  | 'ATENDENTE';

export type CustomerType = 'PESSOA_FISICA' | 'PESSOA_JURIDICA';

export type WorkOrderStatus = 
  | 'ABERTA'
  | 'AGENDADA'
  | 'EM_DESLOCAMENTO'
  | 'EM_EXECUCAO'
  | 'EM_ATENDIMENTO'
  | 'PAUSADA'
  | 'CONCLUIDA'
  | 'CANCELADA';

export type WorkOrderPriority = 'BAIXA' | 'NORMAL' | 'ALTA' | 'URGENTE';

export type WorkOrderType = 
  | 'INSTALACAO_PURIFICADOR'
  | 'INSTALACAO_NOVA'
  | 'TROCA_REFIL'
  | 'MANUTENCAO_PREVENTIVA'
  | 'HIGIENIZACAO_PREVENTIVA'
  | 'MANUTENCAO_CORRETIVA'
  | 'VISITA_TECNICA'
  | 'RETIRADA_EQUIPAMENTO'
  | 'REPARO_VAZAMENTO'
  | 'TESTE_QUALIDADE_AGUA';

export interface WorkOrderChecklistItem {
  id: string;
  label: string;
  title?: string;
  checked: boolean;
  required?: boolean;
  checkedAt?: string;
  checkedBy?: string;
}

export interface WorkOrderPhoto {
  id: string;
  url: string;
  caption?: string;
  type: 'ANTES' | 'DEPOIS' | 'EVIDENCIA' | 'COMPROVANTE' | 'OUTRO';
  takenAt?: string;
  createdAt?: string;
}

export interface WorkOrderMaterialItem {
  id: string;
  stockItemId: string;
  name: string;
  partCode?: string;
  quantity: number;
  unitPrice?: number;
  unitPriceCents?: number;
  stockLocationId?: string;
  stockLocationName?: string;
  reservedFromStock?: boolean;
  deductedFromStock: boolean;
}

export interface WorkOrderHistoryEntry {
  id: string;
  timestamp: string;
  status?: WorkOrderStatus;
  fromStatus?: WorkOrderStatus;
  toStatus?: WorkOrderStatus;
  actorName: string;
  actorRole: string;
  notes?: string;
}

export interface WorkOrderSatisfactionSurvey {
  npsScore: number; // 0 a 10
  rating?: number;
  ratingStars?: number; // 1 a 5
  comment?: string;
  feedbackComment?: string;
  answeredAt?: string;
  collectedAt?: string;
}

export type FilterStatus = 
  | 'EM_DIA'
  | 'ALERTA_30_DIAS'
  | 'ALERTA_15_DIAS'
  | 'ALERTA_7_DIAS'
  | 'VENCIDO'
  | 'AGENDADO'
  | 'SUBSTITUIDO';

export type TechnicianStatus = 
  | 'DISPONIVEL'
  | 'EM_ROTA'
  | 'EM_ATENDIMENTO'
  | 'FOLGA';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  active: boolean;
  avatarUrl?: string;
  failedLoginAttempts: number;
  lockoutUntil?: string | null;
  lastLoginAt?: string | null;
  technicianId?: string;
  customerId?: string;
  createdAt: string;
}

export interface ModulePermission {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
}

export interface AuditLogEntry {
  id: string;
  userId?: string;
  actorName: string;
  actorRole: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'APPROVE' | 'LOGIN' | 'LOGOUT' | 'STATUS_CHANGE' | 'PERMISSION_CHANGE' | 'PASSWORD_RESET' | 'SEED_INITIALIZATION' | 'LGPD_ANONYMIZE';
  entity: string;
  entityId: string;
  oldValuesJson?: string | null;
  newValuesJson?: string | null;
  diffJson?: string | null;
  timestampFortaleza?: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}

export interface RefreshTokenSession {
  id: string;
  userId: string;
  token: string;
  expiresAt: string;
  isRevoked: boolean;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}

export type CustomerOrigin = 'INDICACAO' | 'WHATSAPP' | 'GOOGLE' | 'TRAFEGO_PAGO' | 'LOJA_FISICA' | 'SITE_OFICIAL' | 'PORTAL_WEB' | 'TECNICO_CAMPO' | 'OUTROS' | 'OUTRO';

export interface CustomerAddress {
  id: string;
  customerId?: string;
  type: 'INSTALACAO' | 'COBRANCA' | 'COMERCIAL' | 'RESIDENCIAL' | 'FILIAL' | 'OUTRO';
  street: string;
  number: string;
  complement?: string;
  district: string; // Bairro de São Luís (ex: Renascença, Calhau, Cohama, Turu)
  city: string; // São Luís
  state: string; // MA
  zipCode: string;
  referencePoint?: string;
  latitude?: number;
  longitude?: number;
  isPrimary: boolean;
}

export interface CustomerContact {
  id: string;
  customerId?: string;
  type: 'WHATSAPP' | 'TELEFONE_FIXO' | 'TELEFONE' | 'EMAIL' | 'RESPONSAVEL_TECNICO' | 'TECNICO' | 'RESPONSAVEL_FINANCEIRO' | 'FINANCEIRO' | 'RECADO' | 'OUTRO';
  name: string;
  phone: string;
  email?: string;
  role?: string;
  roleDescription?: string; // ex: Síndico, Esposa, Gestor de Compras
  isPrimary: boolean;
}

export interface Customer {
  id: string;
  code?: string;
  type: CustomerType;
  name: string;
  tradeName?: string;
  document: string; // CPF ou CNPJ validado
  email?: string;
  phone: string; // WhatsApp principal
  phoneSecondary?: string;
  zipCode: string;
  street: string;
  number: string;
  complement?: string;
  district: string; // Bairro principal de São Luís
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  referencePoint?: string;
  notes?: string;
  origin?: CustomerOrigin;
  consentCommunication?: boolean; // Consentimento LGPD WhatsApp / Notificações
  consentWhatsapp?: boolean;
  consentEmail?: boolean;
  consentSms?: boolean;
  consentDate?: string;
  consentOrigin?: string;
  isAnonymized?: boolean;
  anonymizedAt?: string;
  addresses?: CustomerAddress[]; // Múltiplos endereços
  contacts?: CustomerContact[]; // Múltiplos contatos
  activePurifiersCount: number;
  createdAt: string;
}

export interface RefillReplacementRecord {
  id: string;
  purifierId: string;
  date: string;
  refillModel: string;
  technicianName?: string;
  workOrderCode?: string;
  observations?: string;
}

export interface Purifier {
  id: string;
  customerId: string;
  customerName: string;
  addressId?: string; // Endereço de instalação vinculado do cliente
  addressDistrict?: string;
  addressStreet?: string;
  brand: string; // IBBL, Everest Soft, Europa, Consul, Lorenzetti
  model: string; // FR600 Exclusive, Soft Star, Da Vinci
  serialNumber: string;
  installationDate: string;
  locationInProperty: string;
  voltage: '220V' | '110V' | 'Bivolt' | 'BIVOLT';
  cycleMonths: number; // 6, 9, 12 meses
  lastReplacementDate: string;
  nextReplacementDate: string;
  filterStatus: FilterStatus;
  refillModel: string;
  compatibleRefills?: string[]; // Lista de refis compatíveis homologados
  replacementHistory?: RefillReplacementRecord[]; // Histórico de trocas efetuadas
}

export interface FilterReplacementItem {
  id: string;
  purifierId: string;
  purifierModel: string;
  purifierBrand: string;
  customerId: string;
  customerName: string;
  customerDistrict: string;
  customerPhone: string;
  scheduledDate: string;
  status: FilterStatus;
  daysRemaining: number;
  refillModel: string;
  lastChangedDate: string;
  whatsappNotified: boolean;
  assignedTechnician?: string;
}

export interface WorkOrder {
  id: string;
  code: string; // Ex: OS-2026-0841
  customerId: string;
  customerName: string;
  customerPhone: string;
  addressId?: string;
  district: string;
  address: string;
  purifierId?: string;
  purifierInfo?: string;
  type: WorkOrderType;
  status: WorkOrderStatus;
  priority: 'BAIXA' | 'NORMAL' | 'ALTA' | 'URGENTE';
  scheduledDate: string;
  scheduledTimeWindow: string; // Ex: "09:00 - 11:30" ou "Manhã"
  assignedTechId?: string;
  assignedTechName?: string;
  description: string;
  waterPressureBar?: number;
  tdsPpmInput?: number; // Sólidos Totais Dissolvidos entrada (água da rua/caixa)
  tdsPpmOutput?: number; // Sólidos Totais Dissolvidos saída (água filtrada)
  leakCheckPassed?: boolean;
  sanitizationDone?: boolean;
  checklist?: WorkOrderChecklistItem[];
  photos?: WorkOrderPhoto[];
  materials?: WorkOrderMaterialItem[];
  materialsUsed?: WorkOrderMaterialItem[];
  history?: WorkOrderHistoryEntry[];
  clientSignature?: string; // Data URL Base64 da assinatura
  clientSignerName?: string;
  signedAt?: string;
  satisfactionSurvey?: WorkOrderSatisfactionSurvey;
  completionNotes?: string;
  completedAt?: string;
  totalAmount: number;
  totalAmountCents?: number;
  // Campos de Check-in, Check-out e Rastreamento Operacional
  checkInAt?: string;
  checkInLat?: number;
  checkInLng?: number;
  checkInDistrict?: string;
  checkOutAt?: string;
  checkOutLat?: number;
  checkOutLng?: number;
  serviceDurationMinutes?: number;
  transitDurationMinutes?: number;
  routeSequenceOrder?: number;

  // Conferência de Evidências (Módulos 04 e 05)
  conferenceStatus?: 'PENDENTE_CONFERENCIA' | 'APROVADA' | 'CONTESTADA';
  conferenceBy?: string;
  conferenceAt?: string;
  conferenceNotes?: string;
  regionZone?: string;
  latitude?: number;
  longitude?: number;
  createdAt: string;
}

export type WorkdayStatus = 'FORA_DE_JORNADA' | 'EM_JORNADA' | 'EM_PAUSA' | 'JORNADA_ENCERRADA';

export interface WorkdayPause {
  id: string;
  startedAt: string;
  endedAt?: string;
  reason: string;
}

export interface WorkdaySession {
  id: string;
  technicianId: string;
  technicianName: string;
  date: string; // YYYY-MM-DD
  startedAt: string;
  endedAt?: string;
  status: 'EM_JORNADA' | 'EM_PAUSA' | 'ENCERRADA';
  gpsConsentGiven: boolean;
  gpsConsentTimestamp: string;
  gpsConsentVersion?: string;
  startLatitude?: number;
  startLongitude?: number;
  endLatitude?: number;
  endLongitude?: number;
  pauses: WorkdayPause[];
  totalWorkedMinutes?: number;
  totalPauseMinutes?: number;
}

export type OccurrenceType = 
  | 'TRANSITO_INTENSO'
  | 'CHUVA_TORRENCIAL'
  | 'CLIENTE_AUSENTE'
  | 'ENDERECO_NAO_ENCONTRADO'
  | 'PROBLEMA_MECANICO'
  | 'AGUARDANDO_APROVACAO'
  | 'FALTA_DE_PRESSAO'
  | 'OUTRO';

export interface TechnicianOccurrence {
  id: string;
  technicianId: string;
  technicianName: string;
  workOrderId?: string;
  workOrderCode?: string;
  type: OccurrenceType;
  description: string;
  latitude?: number;
  longitude?: number;
  district?: string;
  delayMinutesEstimated?: number;
  createdAt: string;
  status: 'REGISTRADA' | 'JUSTIFICADA' | 'RESOLVIDA';
  resolvedAt?: string;
}

export type TechnicianActivityType =
  | 'INICIO_JORNADA'
  | 'PAUSA_JORNADA'
  | 'RETOMADA_JORNADA'
  | 'FIM_JORNADA'
  | 'SAIDA_DESLOCAMENTO'
  | 'CHECK_IN_CLIENTE'
  | 'INICIO_SERVICO'
  | 'PAUSA_SERVICO'
  | 'RETOMADA_SERVICO'
  | 'CHECK_OUT_CONCLUSAO'
  | 'OCORRENCIA_REGISTRADA'
  | 'CONSENTIMENTO_GPS_ACEITO';

export interface TechnicianActivityLog {
  id: string;
  technicianId: string;
  technicianName: string;
  workOrderId?: string;
  workOrderCode?: string;
  customerName?: string;
  type: TechnicianActivityType;
  timestamp: string;
  latitude?: number;
  longitude?: number;
  district?: string;
  address?: string;
  notes?: string;
  batteryLevel?: number;
  accuracyMeters?: number;
}

export interface Technician {
  id: string;
  userId?: string;
  userEmail?: string;
  name: string;
  phone: string;
  cpf?: string;
  cnh?: string;
  contractType?: 'CLT' | 'PJ';
  vehicle: string; // "Honda CG 160 Cargo - Placa ROA-4H20"
  status: TechnicianStatus;
  workdayStatus: WorkdayStatus;
  activeWorkdaySessionId?: string | null;
  gpsConsentAccepted: boolean;
  gpsConsentTimestamp?: string;
  currentDistrict: string;
  assignedOrdersToday: number;
  completedOrdersToday: number;
  latitude: number;
  longitude: number;
  rating: number;
  batteryLevel?: number;
  isOnline?: boolean;
  lastGpsUpdate?: string;
  firstTimeFixRate?: number; // % resolução na 1ª visita
  avgServiceTimeMinutes?: number;
  avgTransitTimeMinutes?: number;
  punctualityRate?: number;
  totalHoursWorkedMonth?: number;
}

export interface StockItem {
  id: string;
  sku: string;
  name: string;
  category: 'REFIL' | 'PURIFICADOR' | 'PECA_REPOSICAO' | 'CONEXAO_MANGUEIRA' | 'INSUMO';
  currentStock: number;
  minStockAlert: number;
  costPrice: number;
  salePrice: number;
  locationBin: string; // Posição matriz São Luís
  compatibleModels: string[];
  unitMeasure?: string;
  // Campos de Exclusão Lógica (Soft Delete) & Auditoria
  isDeleted?: boolean;
  deletedAt?: string;
  deletedByUserId?: string;
  deletedByUserName?: string;
  deleteReason?: string;
  status?: 'ATIVO' | 'DESATIVADO';
}

export interface StockDeletionValidation {
  canDelete: boolean;
  isBlockedByPending: boolean;
  pendingWorkOrders: {
    orderId: string;
    orderNumber: string;
    status: string;
    customerName: string;
    quantity: number;
  }[];
  message?: string;
}

export type ModuleId = 
  | 'dashboard'
  | 'clientes'
  | 'equipamentos'
  | 'trocas_filtros'
  | 'ordens_servico'
  | 'tecnicos'
  | 'agenda_rotas'
  | 'app_tecnico'
  | 'estoque'
  | 'financeiro'
  | 'vendas'
  | 'ia_whatsapp'
  | 'crm'
  | 'portal_cliente'
  | 'relatorios'
  | 'administracao'
  | 'antigravity_export'
  | 'metas_comissoes'
  | 'central_atendimento'
  | 'orcamentos_propostas'
  | 'renovacao_recompra'
  | 'agendamentos_comerciais'
  | 'carteira_clientes'
  | 'relatorios_desempenho'
  | 'pdv'
  | 'pdv_abrir_caixa'
  | 'pdv_fechar_caixa'
  | 'pdv_desconto'
  | 'pdv_cancelar_venda'
  | 'assistente_gerencial'
  | 'admin_auditoria'
  | 'admin_backup'
  | 'admin_lgpd'
  | 'admin_importacao';

export interface ModuleDefinition {
  id: ModuleId;
  name: string;
  description: string;
  category:
    | 'Visão Geral'
    | 'Operações'
    | 'Clientes'
    | 'Equipamentos'
    | 'Estoque'
    | 'Comercial'
    | 'Financeiro'
    | 'Relatórios'
    | 'Configurações'
    | 'Operação'
    | 'Base & Parque'
    | 'Comercial & Financeiro'
    | 'Relacionamento & BI'
    | 'Administração'
    | 'Operação Principal'
    | 'Gestão & Atendimento'
    | 'Controle & Suporte'
    | 'Roadmap & Arquitetura';
  implemented: boolean;
  badgeText?: string;
  phase?: string;
}

// -------------------------------------------------------------
// GESTÃO DE FROTA & MOTOCICLETAS DOCTOR ÁGUA 360
// -------------------------------------------------------------

export type MotorcycleStatus = 'DISPONIVEL' | 'EM_ROTA' | 'EM_MANUTENCAO' | 'REVISAO_PENDENTE';

export interface Motorcycle {
  id: string;
  plate: string; // Ex: "ROA-4H20"
  model: string; // Ex: "Honda CG 160 Cargo"
  year: number;
  assignedTechnicianId?: string;
  assignedTechnicianName?: string;
  currentKm: number;
  lastOilChangeKm: number;
  nextOilChangeKm: number;
  nextRevisionKm: number;
  status: MotorcycleStatus;
  consumptionAvgKmL: number; // Ex: 38.5 km/L
  notes?: string;
  chassisNumber?: string;
  renavam?: string;
  lastFuelingDate?: string;
  createdAt: string;
}

export interface FuelLog {
  id: string;
  motorcycleId: string;
  motorcyclePlate: string;
  technicianId?: string;
  technicianName?: string;
  date: string;
  odometerKm: number;
  liters: number;
  pricePerLiter: number;
  totalAmount: number;
  gasStation: string;
  notes?: string;
  receiptNumber?: string;
  createdAt: string;
}

export type MaintenanceType = 'PREVENTIVA' | 'CORRETIVA' | 'TROCA_OLEO' | 'PNEU' | 'REVISAO_GERAL';

export interface MaintenanceLog {
  id: string;
  motorcycleId: string;
  motorcyclePlate: string;
  type: MaintenanceType;
  date: string;
  odometerKm: number;
  description: string;
  cost: number;
  workshop: string;
  isCompleted: boolean;
  nextScheduledKm?: number;
  notes?: string;
  createdAt: string;
}

export type StockLocationType =
  | 'LOJA_MATRIZ'
  | 'DEPOSITO_CENTRAL'
  | 'VEICULO_TECNICO'
  | 'AVARIADOS_QUARENTENA';

export interface StockLocation {
  id: string;
  code: string;
  name: string;
  type: StockLocationType;
  technicianId?: string;
  technicianName?: string;
  address?: string;
  isActive?: boolean;
}

export interface StockLocationBalance {
  id: string;
  stockItemId: string;
  stockLocationId: string;
  quantity: number;
  reservedQty: number;
  availableQty: number;
  updatedAt: string;
}

export type StockMovementType =
  | 'ENTRADA_COMPRA'
  | 'SAIDA_VENDA'
  | 'SAIDA_ORDEM_SERVICO'
  | 'TRANSFERENCIA_ENVIO'
  | 'TRANSFERENCIA_RECEBIMENTO'
  | 'AJUSTE_INVENTARIO'
  | 'DEVOLUCAO_CLIENTE'
  | 'PERDA_AVARIA'
  | 'RESERVA_OS'
  | 'LIBERACAO_RESERVA';

export interface StockMovementRecord {
  id: string;
  stockItemId: string;
  stockItemName?: string;
  stockItemSku?: string;
  fromLocationId?: string;
  fromLocationName?: string;
  toLocationId?: string;
  toLocationName?: string;
  type: StockMovementType;
  quantity: number;
  unitCost: number;
  totalCost: number;
  reason: string;
  documentRef?: string;
  performedByUserId: string;
  performedByUserName: string;
  createdAt: string;
}

export interface StockControlPolicy {
  allowNegativeStock: boolean;
  updatedBy?: string;
  updatedAt?: string;
}

export interface RouteStop {
  id: string;
  workOrderId: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  district: string;
  address: string;
  latitude: number;
  longitude: number;
  scheduledTimeWindow: string;
  serviceType: WorkOrderType;
  status: WorkOrderStatus;
  assignedTechId?: string;
  assignedTechName?: string;
  sequenceOrder: number;
  estimatedArrival: string;
  estimatedDurationMinutes: number;
  googleMapsUrl: string;
  wazeUrl: string;
}

export interface ScheduleConflict {
  technicianId: string;
  technicianName: string;
  date: string;
  timeWindow: string;
  conflictingOrderIds: string[];
  conflictingCodes: string[];
}

// -------------------------------------------------------------
// GESTÃO FINANCEIRA, VENDAS (PDV) E CRM DOCTOR ÁGUA 360
// -------------------------------------------------------------

export type TransactionType = 'RECEITA' | 'DESPESA';
export type TransactionStatus = 'PAGO' | 'PENDENTE' | 'VENCIDO' | 'ATRASADO' | 'CANCELADO';
export type CostCenter = 'OPERACAO_CAMPO' | 'LOJA_BALCAO' | 'FROTA' | 'LOCACAO' | 'ADMINISTRATIVO';
export type PaymentMethod = 'PIX' | 'BOLETO' | 'CARTAO_CREDITO' | 'CARTAO_DEBITO' | 'TRANSFERENCIA' | 'DINHEIRO';
export type FinancialCategory = 
  | 'LOCACAO' 
  | 'MENSALIDADE_LOCACAO'
  | 'VENDA_EQUIPAMENTO' 
  | 'SERVICO_REFIL' 
  | 'MANUTENCAO' 
  | 'COMPRA_ESTOQUE' 
  | 'COMPRA_PECAS'
  | 'COMBUSTIVEL' 
  | 'MANUTENCAO_FROTA' 
  | 'FOLHA_PAGAMENTO' 
  | 'SALARIOS'
  | 'IMPOSTOS' 
  | 'OUTROS';

export interface FinancialTransaction {
  id: string;
  description: string;
  entityName?: string; // Cliente ou Fornecedor
  customerName?: string;
  supplierName?: string;
  costCenter?: CostCenter;
  customerId?: string;
  workOrderId?: string;
  rentalContractId?: string;
  relatedOrderId?: string;
  documentNumber?: string;
  invoiceNumber?: string;
  dueDate: string;
  paymentDate?: string;
  amount: number;
  type: TransactionType;
  status: TransactionStatus;
  method?: PaymentMethod;
  paymentMethod?: PaymentMethod;
  category: FinancialCategory;
  notes?: string;
  createdAt: string;
}

export type StockLocationType =
  | 'LOJA_MATRIZ'
  | 'DEPOSITO_CENTRAL'
  | 'VEICULO_TECNICO'
  | 'AVARIADOS_QUARENTENA';

export interface StockLocation {
  id: string;
  code: string;
  name: string;
  type: StockLocationType;
  technicianId?: string;
  technicianName?: string;
  address?: string;
  isActive?: boolean;
}

export interface StockLocationBalance {
  id: string;
  stockItemId: string;
  stockLocationId: string;
  quantity: number;
  reservedQty: number;
  availableQty: number;
  updatedAt: string;
}

export type StockMovementType =
  | 'ENTRADA_COMPRA'
  | 'SAIDA_VENDA'
  | 'SAIDA_ORDEM_SERVICO'
  | 'TRANSFERENCIA_ENVIO'
  | 'TRANSFERENCIA_RECEBIMENTO'
  | 'AJUSTE_INVENTARIO'
  | 'DEVOLUCAO_CLIENTE'
  | 'PERDA_AVARIA'
  | 'RESERVA_OS'
  | 'LIBERACAO_RESERVA';

export interface StockMovementRecord {
  id: string;
  stockItemId: string;
  stockItemName?: string;
  stockItemSku?: string;
  fromLocationId?: string;
  fromLocationName?: string;
  toLocationId?: string;
  toLocationName?: string;
  type: StockMovementType;
  quantity: number;
  unitCost: number;
  totalCost: number;
  reason: string;
  documentRef?: string;
  performedByUserId: string;
  performedByUserName: string;
  createdAt: string;
}

export interface StockControlPolicy {
  allowNegativeStock: boolean;
  updatedBy?: string;
  updatedAt?: string;
}

export interface SaleItem {
  stockItemId: string;
  name: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  subtotal?: number;
  totalPrice: number;
}

export interface SaleRecord {
  id: string;
  code: string; // Ex: VD-1059
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  customerDocument?: string;
  district?: string;
  date?: string;
  items: {
    stockItemId: string;
    name: string;
    sku: string;
    quantity: number;
    unitPrice: number;
    subtotal?: number;
    totalPrice?: number;
  }[];
  totalAmount: number;
  discount?: number;
  paymentMethod: PaymentMethod;
  payments?: SalePaymentEntry[];
  installments?: number;
  cashSessionId?: string;
  origin?: string;
  workOrderId?: string;
  changeAmount?: number;
  status: 'PAGO' | 'PENDENTE' | 'CANCELADO' | 'CONCLUIDA';
  sellerId?: string;
  sellerName?: string;
  notes?: string;
  cancelledByUserId?: string;
  cancelledByUserName?: string;
  cancelledAt?: string;
  cancelReason?: string;
  createdAt: string;
}

export interface SalePaymentEntry {
  id: string;
  method: PaymentMethod;
  amount: number;
  installments?: number;
  receivedAmount?: number;
  changeAmount?: number;
}

export interface CashRegisterMovement {
  id: string;
  sessionId: string;
  type: 'SANGRIA' | 'SUPRIMENTO';
  amount: number;
  amountCents: number;
  reason: string;
  performedByUserId: string;
  performedByUserName: string;
  createdAt: string;
}

export interface CashRegisterSession {
  id: string;
  code: string;
  unitName: string;
  openedByUserId: string;
  openedByUserName: string;
  openedAt: string;
  closedByUserId?: string;
  closedByUserName?: string;
  closedAt?: string;
  openingAmount: number;
  openingAmountCents: number;
  expectedAmount: number;
  expectedAmountCents: number;
  countedAmount?: number;
  countedAmountCents?: number;
  difference?: number;
  differenceCents?: number;
  closingJustification?: string;
  status: 'ABERTO' | 'FECHADO';
  movements: CashRegisterMovement[];
}

export interface BackupLogEntry {
  id: string;
  status: 'SUCESSO' | 'FALHA';
  destinationType: 'LOCAL' | 'S3';
  destinationPath: string;
  fileName: string;
  fileSizeBytes: number;
  retentionRule: string;
  errorMessage?: string;
  startedAt: string;
  finishedAt?: string;
  triggeredBy: string;
}

export type AiChannelType = 'DOCTORBOT' | 'ASSISTENTE_GERENCIAL';

export interface AiUsageRecord {
  id: string;
  channel: AiChannelType;
  tokensUsed: number;
  interactionsCount: number;
  userId?: string;
  userName?: string;
  createdAt: string;
}

export interface AiQuotaConfig {
  monthlyTokenLimit: number;
  monthlyInteractionLimit: number;
  overflowBehavior: 'CONTINUAR_E_REGISTRAR' | 'LIMITAR_BLOQUEAR';
  updatedBy?: string;
  updatedAt?: string;
}

export type StockLocationType =
  | 'LOJA_MATRIZ'
  | 'DEPOSITO_CENTRAL'
  | 'VEICULO_TECNICO'
  | 'AVARIADOS_QUARENTENA';

export interface StockLocation {
  id: string;
  code: string;
  name: string;
  type: StockLocationType;
  technicianId?: string;
  technicianName?: string;
  address?: string;
  isActive?: boolean;
}

export interface StockLocationBalance {
  id: string;
  stockItemId: string;
  stockLocationId: string;
  quantity: number;
  reservedQty: number;
  availableQty: number;
  updatedAt: string;
}

export type StockMovementType =
  | 'ENTRADA_COMPRA'
  | 'SAIDA_VENDA'
  | 'SAIDA_ORDEM_SERVICO'
  | 'TRANSFERENCIA_ENVIO'
  | 'TRANSFERENCIA_RECEBIMENTO'
  | 'AJUSTE_INVENTARIO'
  | 'DEVOLUCAO_CLIENTE'
  | 'PERDA_AVARIA'
  | 'RESERVA_OS'
  | 'LIBERACAO_RESERVA';

export interface StockMovementRecord {
  id: string;
  stockItemId: string;
  stockItemName?: string;
  stockItemSku?: string;
  fromLocationId?: string;
  fromLocationName?: string;
  toLocationId?: string;
  toLocationName?: string;
  type: StockMovementType;
  quantity: number;
  unitCost: number;
  totalCost: number;
  reason: string;
  documentRef?: string;
  performedByUserId: string;
  performedByUserName: string;
  createdAt: string;
}

export interface StockControlPolicy {
  allowNegativeStock: boolean;
  updatedBy?: string;
  updatedAt?: string;
}

export interface CommercialQuote {
  id: string;
  code: string; // Ex: ORC-2026-042
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  district?: string;
  purifierModel: string;
  brand?: string;
  type?: 'LOCACAO_MENSAL' | 'VENDA_DIRETA';
  quantity?: number;
  planType?: 'LOCACAO_MENSAL' | 'COMPRA_AVISTA' | 'MANUTENCAO_ANUAL';
  monthlyRentalValue?: number;
  monthlyAmount?: number;
  equipmentValue?: number;
  installationFee?: number;
  totalValue?: number;
  totalAmount?: number;
  discountPercent?: number;
  items?: {
    id: string;
    name: string;
    kind: 'PRODUTO' | 'SERVICO';
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    stockItemId?: string;
  }[];
  sellerId?: string;
  sellerName?: string;
  convertedToType?: 'VENDA' | 'OS';
  convertedToCode?: string;
  status: 'RASCUNHO' | 'ABERTO' | 'ENVIADO' | 'EM_NEGOCIACAO' | 'APROVADO' | 'REJEITADO' | 'RECUSADO' | 'EXPIRADO';
  validUntil: string;
  notes?: string;
  createdAt: string;
}

export type StockLocationType =
  | 'LOJA_MATRIZ'
  | 'DEPOSITO_CENTRAL'
  | 'VEICULO_TECNICO'
  | 'AVARIADOS_QUARENTENA';

export interface StockLocation {
  id: string;
  code: string;
  name: string;
  type: StockLocationType;
  technicianId?: string;
  technicianName?: string;
  address?: string;
  isActive?: boolean;
}

export interface StockLocationBalance {
  id: string;
  stockItemId: string;
  stockLocationId: string;
  quantity: number;
  reservedQty: number;
  availableQty: number;
  updatedAt: string;
}

export type StockMovementType =
  | 'ENTRADA_COMPRA'
  | 'SAIDA_VENDA'
  | 'SAIDA_ORDEM_SERVICO'
  | 'TRANSFERENCIA_ENVIO'
  | 'TRANSFERENCIA_RECEBIMENTO'
  | 'AJUSTE_INVENTARIO'
  | 'DEVOLUCAO_CLIENTE'
  | 'PERDA_AVARIA'
  | 'RESERVA_OS'
  | 'LIBERACAO_RESERVA';

export interface StockMovementRecord {
  id: string;
  stockItemId: string;
  stockItemName?: string;
  stockItemSku?: string;
  fromLocationId?: string;
  fromLocationName?: string;
  toLocationId?: string;
  toLocationName?: string;
  type: StockMovementType;
  quantity: number;
  unitCost: number;
  totalCost: number;
  reason: string;
  documentRef?: string;
  performedByUserId: string;
  performedByUserName: string;
  createdAt: string;
}

export interface StockControlPolicy {
  allowNegativeStock: boolean;
  updatedBy?: string;
  updatedAt?: string;
}

export interface ServiceTicketInteraction {
  id: string;
  authorName: string;
  authorRole: string;
  message: string;
  createdAt: string;
}

export interface ServiceTicket {
  id: string;
  code: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  channel: 'WHATSAPP' | 'TELEFONE' | 'PRESENCIAL' | 'CRM' | 'IA_DOCTORBOT';
  subject: string;
  status: 'PENDENTE' | 'EM_ANDAMENTO' | 'CONCLUIDO';
  assignedUserId?: string;
  assignedUserName?: string;
  aiHandled?: boolean;
  transferredToHuman?: boolean;
  interactions: ServiceTicketInteraction[];
  createdAt: string;
  updatedAt: string;
}

export interface CustomerFollowUpReminder {
  id: string;
  customerId: string;
  customerName: string;
  sellerId: string;
  sellerName: string;
  dueDate: string;
  note: string;
  completed: boolean;
  createdAt: string;
}

export interface CommissionRule {
  basePercent: number; // ex: 5% sobre vendas concluídas
  goalBonusPercent: number; // ex: +2% quando atingir 100% da meta mensal
  maxSellerDiscountPercent: number; // ex: limite máximo de 10% de desconto sem aprovação
  updatedBy: string;
  updatedAt: string;
}

export type CRMStage = 'PROSPECCAO' | 'DIAGNOSTICO_AGUA' | 'PROPOSTA' | 'CONTRATO_LOCACAO' | 'FECHADO_GANHO' | 'FECHADO_PERDIDO' | 'PERDIDO';

export interface CRMOpportunity {
  id: string;
  title?: string;
  customerName: string;
  contactPerson?: string;
  phone?: string;
  customerPhone?: string;
  email?: string;
  district: string;
  expectedValue?: number;
  estimatedValue?: number;
  monthlyRecurringValue?: number;
  monthlyRentalValue?: number;
  stage: CRMStage;
  probability?: number; // 0 a 100
  source?: string;
  waterQualityIssue?: string;
  suggestedModel?: string;
  purifierModel?: string;
  priority?: 'ALTA' | 'MEDIA' | 'BAIXA';
  unitsCount?: number;
  expectedCloseDate?: string;
  lastContactDate?: string;
  assignedUserName?: string;
  assignedTo?: string;
  notes?: string;
  lossReason?: 'PRECO' | 'CONCORRENCIA' | 'PRAZO' | 'SEM_RETORNO' | 'FORA_DE_AREA' | 'DESISTENCIA';
  lossNotes?: string;
  createdAt: string;
}

export type StockLocationType =
  | 'LOJA_MATRIZ'
  | 'DEPOSITO_CENTRAL'
  | 'VEICULO_TECNICO'
  | 'AVARIADOS_QUARENTENA';

export interface StockLocation {
  id: string;
  code: string;
  name: string;
  type: StockLocationType;
  technicianId?: string;
  technicianName?: string;
  address?: string;
  isActive?: boolean;
}

export interface StockLocationBalance {
  id: string;
  stockItemId: string;
  stockLocationId: string;
  quantity: number;
  reservedQty: number;
  availableQty: number;
  updatedAt: string;
}

export type StockMovementType =
  | 'ENTRADA_COMPRA'
  | 'SAIDA_VENDA'
  | 'SAIDA_ORDEM_SERVICO'
  | 'TRANSFERENCIA_ENVIO'
  | 'TRANSFERENCIA_RECEBIMENTO'
  | 'AJUSTE_INVENTARIO'
  | 'DEVOLUCAO_CLIENTE'
  | 'PERDA_AVARIA'
  | 'RESERVA_OS'
  | 'LIBERACAO_RESERVA';

export interface StockMovementRecord {
  id: string;
  stockItemId: string;
  stockItemName?: string;
  stockItemSku?: string;
  fromLocationId?: string;
  fromLocationName?: string;
  toLocationId?: string;
  toLocationName?: string;
  type: StockMovementType;
  quantity: number;
  unitCost: number;
  totalCost: number;
  reason: string;
  documentRef?: string;
  performedByUserId: string;
  performedByUserName: string;
  createdAt: string;
}

export interface StockControlPolicy {
  allowNegativeStock: boolean;
  updatedBy?: string;
  updatedAt?: string;
}

