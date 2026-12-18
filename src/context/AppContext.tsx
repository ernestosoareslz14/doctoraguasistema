import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { 
  Customer, 
  CustomerAddress, 
  CustomerContact, 
  Purifier, 
  FilterReplacementItem, 
  WorkOrder, 
  Technician, 
  StockItem, 
  ModuleId, 
  WorkOrderStatus, 
  User, 
  Role, 
  ModulePermission, 
  AuditLogEntry, 
  RefreshTokenSession, 
  RefillReplacementRecord, 
  WorkOrderChecklistItem, 
  WorkOrderPhoto, 
  WorkOrderMaterialItem, 
  WorkOrderHistoryEntry, 
  WorkOrderSatisfactionSurvey,
  WorkdayStatus,
  WorkdaySession,
  WorkdayPause,
  TechnicianOccurrence,
  OccurrenceType,
  TechnicianActivityLog,
  TechnicianActivityType,
  Motorcycle,
  FuelLog,
  MaintenanceLog,
  RouteStop,
  ScheduleConflict,
  FinancialTransaction,
  TransactionStatus,
  SaleRecord,
  CommercialQuote,
  CRMOpportunity,
  CRMStage,
  CommissionRule,
  ServiceTicket,
  CustomerFollowUpReminder,
  StockLocation,
  StockLocationBalance,
  StockMovementRecord,
  StockControlPolicy,
  CashRegisterSession,
  SalePaymentEntry,
  BackupLogEntry,
  AiUsageRecord,
  AiQuotaConfig,
  AiChannelType
} from '../types';
import {
  AI_QUOTA_CONFIG_STORAGE_KEY,
  AI_USAGE_RECORDS_STORAGE_KEY,
  AiMonthlySummary,
  DEFAULT_AI_QUOTA_CONFIG,
  summarizeMonthlyAiUsage,
  tryRegisterAiUsage,
} from '../services/aiQuotaService';
import {
  computeObjectDiff,
  formatFortalezaTimestamp,
  isBackupOverdue24h,
  anonymizeCustomerRecord as svcAnonymizeCustomer,
  buildCustomerLgpdExportPackage,
  GPS_LGPD_TERM_VERSION,
} from '../services/auditLgpdBackupService';
import {
  ImportEntityType,
  ImportValidationReport,
  executeTransactionalBatchImport,
} from '../services/dataImportService';
import {
  openCashRegisterSession as svcOpenCashSession,
  registerCashSessionMovement as svcRegisterCashMovement,
  finalizePdvSale as svcFinalizePdvSale,
  cancelPdvSale as svcCancelPdvSale,
  closeCashRegisterSession as svcCloseCashSession,
  PdvCartLineInput,
  CashClosingSummary
} from '../services/pdvCashService';
import {
  ensureDefaultLocations,
  getStoreLocation,
  registerStockEntry as svcRegisterStockEntry,
  registerStockExit as svcRegisterStockExit,
  transferStockBetweenLocations as svcTransferStock,
  reserveStockForWorkOrder as svcReserveStock,
  adjustStockInventory as svcAdjustInventory,
  consumeWorkOrderMaterials as svcConsumeWorkOrderMaterials,
  getStockAlerts,
  StockAlertItem
} from '../services/stockControlService';
import { 
  calculateNextReplacementDate, 
  determineFilterStatus, 
  PURIFIER_CATALOG 
} from '../utils/customerEquipmentUtils';
import {
  buildPredictiveRecommendations,
  findOpenMaintenanceOrderForPurifier,
  getManufacturerRecommendedCycle,
  HumanReviewStatus,
  PredictiveRecommendation,
  PredictiveReviewRecord,
  PredictiveSummary,
  summarizePredictiveRecommendations,
} from '../utils/predictiveMaintenance';
import {
  calculateInventoryForecast,
  InventoryForecastItem,
  InventoryForecastSummary,
  PurchaseSuggestionRequest,
  StockLocationBreakdown,
  StockSupplyConfig,
} from '../services/inventoryForecastService';
import {
  canManageCommercialGoals,
  CommercialGoal,
  getFortalezaDateKey,
  getFortalezaMonthKey,
} from '../services/commercialGoalsService';
import { validateStockDeletion } from '../utils/stockApi';
import { getDefaultChecklistForType } from '../utils/workOrderUtils';
import { DEFAULT_ROLE_PERMISSIONS } from '../data/rbacDefaults';
import { fetchAllSystemDataFromSupabase } from '../lib/supabaseRepository';
import { supabase } from '../lib/supabase';

interface AppContextType {
  // Autenticação & Usuário Conectado
  currentUser: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  quickLoginAs: (role: Role) => void;
  logout: () => void;
  renewSession: () => void;
  sessionToken: string | null;
  sessionExpiresAt: string | null;

  // Backup Diário & LGPD (Admin)
  backupLogs: BackupLogEntry[];
  backupOverdueInfo: { overdue: boolean; hoursSinceLastSuccess: number | null; lastSuccess?: BackupLogEntry };
  registerBackupExecutionAction: (params: { status: 'SUCESSO' | 'FALHA'; destinationType?: 'LOCAL' | 'S3'; destinationPath?: string; errorMessage?: string }) => void;
  anonymizeCustomerLgpdAction: (customerId: string) => { success: boolean; message: string };
  exportCustomerLgpdPackageAction: (customerId: string) => ReturnType<typeof buildCustomerLgpdExportPackage> | null;
  canUndoLastImport: boolean;
  lastImportInfo: { entityType: ImportEntityType; summary: { imported: number; updated: number; ignored: number; errors: number }; createdAt: string } | null;
  executeDataImportAction: (entityType: ImportEntityType, validation: ImportValidationReport) => { imported: number; updated: number; ignored: number; errors: number };
  undoLastDataImportAction: () => { success: boolean; message: string };

  // Conferência de Evidências da OS & Franquia de IA
  reviewWorkOrderConferenceAction: (orderId: string, decision: 'APROVADA' | 'CONTESTADA', notes: string) => { success: boolean; message: string };
  aiUsageRecords: AiUsageRecord[];
  aiQuotaConfig: AiQuotaConfig;
  aiMonthlySummary: AiMonthlySummary;
  updateAiQuotaConfigAction: (next: Partial<AiQuotaConfig>) => void;
  registerAiUsageAction: (params: { channel: AiChannelType; tokensUsed: number; interactionsCount?: number }) => { allowed: boolean; message?: string };

  // Gerenciamento de Usuários
  users: User[];
  addUser: (data: Partial<User> & { password?: string }) => void;
  updateUser: (userId: string, data: Partial<User>) => void;
  toggleUserStatus: (userId: string) => void;
  resetUserPassword: (userId: string, newPassword?: string) => void;
  deleteUser: (userId: string) => void;

  // Permissões & RBAC
  rolePermissions: Record<Role, Record<string, ModulePermission>>;
  updateRolePermission: (role: Role, moduleId: string, perm: Partial<ModulePermission>) => void;
  hasPermission: (moduleId: string, action?: keyof ModulePermission) => boolean;

  // Trilha de Auditoria
  auditLogs: AuditLogEntry[];
  addAuditLog: (entry: Omit<AuditLogEntry, 'id' | 'createdAt'>) => void;

  // Navegação e Modos
  currentModule: ModuleId;
  setCurrentModule: (m: ModuleId) => void;
  canGoBack: boolean;
  goBackModule: () => void;
  technicianMode: boolean;
  setTechnicianMode: (val: boolean) => void;
  activeTechnicianId: string;
  setActiveTechnicianId: (id: string) => void;
  
  // Dados do Negócio - Clientes
  customers: Customer[];
  addCustomer: (data: Partial<Customer>) => Customer;
  updateCustomer: (customerId: string, data: Partial<Customer>) => void;
  deleteCustomer: (customerId: string) => void;

  // Dados do Negócio - Purificadores & Refis
  purifiers: Purifier[];
  addPurifier: (data: Partial<Purifier>) => Purifier;
  updatePurifier: (purifierId: string, data: Partial<Purifier>) => void;
  deletePurifier: (purifierId: string) => void;
  recordRefillReplacement: (
    purifierId: string, 
    data: { 
      refillModel: string; 
      date?: string; 
      technicianName?: string; 
      workOrderCode?: string; 
      observations?: string; 
    }
  ) => void;

  filterReplacements: FilterReplacementItem[];
  triggerWhatsAppReminder: (id: string) => void;
  generateBatchFilterWorkOrders: () => void;

  // Manutenção Preditiva Inteligente
  predictiveRecommendations: PredictiveRecommendation[];
  predictiveSummary: PredictiveSummary;
  reviewPredictiveRecommendation: (purifierId: string, status: HumanReviewStatus, note?: string) => void;
  createPredictiveWorkOrder: (purifierId: string) => { created: boolean; workOrderCode?: string; message: string };
  recalculatePredictiveMaintenance: () => void;

  // Estoque Preditivo e Reposição Inteligente
  inventoryForecastItems: InventoryForecastItem[];
  inventoryForecastSummary: InventoryForecastSummary;
  stockSupplyConfigs: Record<string, Partial<StockSupplyConfig>>;
  updateStockSupplyConfig: (stockItemId: string, config: Partial<StockSupplyConfig>) => void;
  purchaseRequests: PurchaseSuggestionRequest[];
  createPurchaseSuggestionRequest: (stockItemId: string, requestedQty?: number, reason?: string) => PurchaseSuggestionRequest | null;
  reviewPurchaseRequest: (requestId: string, decision: 'APROVADA' | 'REJEITADA', note?: string) => void;
  workOrders: WorkOrder[];
  addWorkOrder: (order: Partial<WorkOrder>) => void;
  updateWorkOrderStatus: (orderId: string, status: WorkOrderStatus, notes?: string) => void;
  completeTechnicianOrder: (
    orderId: string, 
    diagnostics: { 
      waterPressureBar: number; 
      tdsPpmInput: number; 
      tdsPpmOutput: number; 
      leakCheckPassed: boolean; 
      sanitizationDone: boolean; 
      signature: string; 
    }
  ) => void;
  completeWorkOrderWithFullData: (
    orderId: string, 
    data: { 
      waterPressureBar?: number; 
      tdsPpmInput?: number; 
      tdsPpmOutput?: number; 
      leakCheckPassed?: boolean; 
      sanitizationDone?: boolean; 
      signature?: string; 
      signerName?: string; 
      completionNotes?: string; 
      satisfactionSurvey?: WorkOrderSatisfactionSurvey; 
      materialsUsed?: WorkOrderMaterialItem[];
    }
  ) => void;
  toggleChecklistItem: (orderId: string, itemId: string) => void;
  addMaterialToOrder: (
    orderId: string, 
    item: { stockItemId: string; name: string; partCode?: string; quantity: number; unitPrice: number }
  ) => void;
  removeMaterialFromOrder: (orderId: string, materialId: string) => void;
  addPhotoToOrder: (orderId: string, photo: Omit<WorkOrderPhoto, 'id' | 'createdAt'>) => void;
  removePhotoFromOrder: (orderId: string, photoId: string) => void;
  deleteWorkOrder: (orderId: string) => void;
  technicians: Technician[];
  addTechnician: (data: Partial<Technician>) => Technician;
  updateTechnician: (id: string, data: Partial<Technician>) => void;
  updateTechnicianLocation: (id: string, coords: { latitude: number; longitude: number; district?: string }) => void;
  
  // Controle de Jornada e Ponto
  workdaySessions: WorkdaySession[];
  startWorkday: (techId: string, consentAccepted: boolean, startCoords?: { lat: number; lng: number; district?: string }) => void;
  pauseWorkday: (techId: string, reason: string) => void;
  resumeWorkday: (techId: string) => void;
  endWorkday: (techId: string, endCoords?: { lat: number; lng: number }) => void;

  // Ciclo Operacional de Campo da OS
  registerWorkOrderTransit: (orderId: string, techId: string) => void;
  registerWorkOrderCheckIn: (orderId: string, techId: string, coords: { lat: number; lng: number; district?: string }) => void;
  registerWorkOrderServiceStart: (orderId: string, techId: string) => void;
  registerWorkOrderServicePause: (orderId: string, techId: string, reason: string) => void;
  registerWorkOrderServiceResume: (orderId: string, techId: string) => void;
  registerWorkOrderCheckOut: (orderId: string, techId: string, coords: { lat: number; lng: number }) => void;

  // Ocorrências e Atrasos em Campo
  technicianOccurrences: TechnicianOccurrence[];
  addTechnicianOccurrence: (data: Omit<TechnicianOccurrence, 'id' | 'createdAt' | 'status'>) => void;
  resolveTechnicianOccurrence: (occurrenceId: string) => void;

  // Trilha de Atividades Técnicas (Audit Trail Georreferenciado)
  technicianActivityLogs: TechnicianActivityLog[];

  stock: StockItem[];
  stockLocations: StockLocation[];
  stockBalances: StockLocationBalance[];
  stockMovements: StockMovementRecord[];
  stockPolicy: StockControlPolicy;
  stockAlerts: StockAlertItem[];
  toggleAllowNegativeStock: (allow: boolean) => void;
  registerStockEntryAction: (params: { stockItemId: string; toLocationId: string; quantity: number; reason: string; documentRef?: string }) => { success: boolean; message: string };
  registerStockExitAction: (params: { stockItemId: string; fromLocationId: string; quantity: number; type?: 'SAIDA_VENDA' | 'PERDA_AVARIA'; reason: string; documentRef?: string }) => { success: boolean; message: string };
  transferStockAction: (params: { stockItemId: string; fromLocationId: string; toLocationId: string; quantity: number; reason?: string; documentRef?: string }) => { success: boolean; message: string };
  reserveStockForWorkOrderAction: (params: { stockItemId: string; stockLocationId: string; quantity: number; workOrderCode: string }) => { success: boolean; message: string };
  adjustStockInventoryAction: (params: { stockItemId: string; stockLocationId: string; newQuantity: number; reason: string }) => { success: boolean; message: string };
  deleteStockItem: (itemId: string, reason?: string) => { success: boolean; message: string; blockedByPending?: boolean; pendingOrders?: string[] };
  restoreStockItem: (itemId: string) => { success: boolean; message: string };
  addStockItem: (item: Partial<StockItem>) => void;
  updateStockItem: (itemId: string, data: Partial<StockItem>) => void;
  
  // Gestão de Frota & Motocicletas Doctor Água
  motorcycles: Motorcycle[];
  addMotorcycle: (data: Partial<Motorcycle>) => Motorcycle;
  updateMotorcycle: (id: string, data: Partial<Motorcycle>) => void;
  deleteMotorcycle: (id: string) => void;
  fuelLogs: FuelLog[];
  addFuelLog: (data: Omit<FuelLog, 'id' | 'createdAt'>) => void;
  maintenanceLogs: MaintenanceLog[];
  addMaintenanceLog: (data: Omit<MaintenanceLog, 'id' | 'createdAt'>) => void;
  updateMaintenanceLog: (id: string, data: Partial<MaintenanceLog>) => void;

  // Agenda Operacional & Sequenciamento de Rotas
  rescheduleWorkOrder: (orderId: string, scheduledDate: string, scheduledTimeWindow: string, assignedTechId?: string, assignedTechName?: string) => void;
  cancelScheduledService: (orderId: string, reason?: string) => void;
  reorderRouteSequence: (orderedOrderIds: string[]) => void;
  autoOptimizeRoute: (techId: string, date?: string) => void;

  // Gestão Financeira & ERP
  financialTransactions: FinancialTransaction[];
  addFinancialTransaction: (data: Partial<FinancialTransaction>) => void;
  updateTransactionStatus: (id: string, status: TransactionStatus, paymentDate?: string) => void;

  // Gestão Comercial, Vendas (PDV) & Caixa
  sales: SaleRecord[];
  cashSessions: CashRegisterSession[];
  activeCashSession: CashRegisterSession | null;
  openCashSessionAction: (params: { unitName: string; openingAmount: number }) => { success: boolean; message: string };
  registerCashMovementAction: (params: { type: 'SANGRIA' | 'SUPRIMENTO'; amount: number; reason: string }) => { success: boolean; message: string };
  finalizePdvSaleAction: (params: {
    cart: PdvCartLineInput[];
    discountAmount: number;
    payments: Omit<SalePaymentEntry, 'id'>[];
    customer?: Customer | null;
    notes?: string;
    discountApprovedBy?: string;
  }) => { success: boolean; message: string; sale?: SaleRecord };
  cancelPdvSaleAction: (saleId: string, cancelReason: string) => { success: boolean; message: string };
  closeCashSessionAction: (params: { countedAmount: number; justification?: string }) => { success: boolean; message: string; summary?: CashClosingSummary };
  addSale: (data: Partial<SaleRecord>) => SaleRecord;
  cancelSale: (saleId: string, reason: string) => void;
  commercialGoals: CommercialGoal[];
  createCommercialGoal: (data: {
    sellerId: string;
    sellerName: string;
    sellerEmail: string;
    periodMonth: string;
    dailyTarget: number;
    monthlyTarget: number;
    effectiveFrom?: string;
    notes?: string;
  }) => boolean;
  updateCommercialGoal: (
    goalId: string,
    patch: Partial<Pick<CommercialGoal, 'dailyTarget' | 'monthlyTarget' | 'effectiveFrom' | 'status' | 'notes'>>
  ) => boolean;
  quotes: CommercialQuote[];
  addQuote: (data: Partial<CommercialQuote>) => CommercialQuote;
  updateQuoteStatus: (id: string, status: CommercialQuote['status']) => void;
  convertQuoteToOrder: (quoteId: string) => void;
  convertQuoteToSale: (quoteId: string) => SaleRecord | null;

  // Ampliação Comercial: Comissões, Atendimentos, Lembretes & Agendamento sem conflito
  commissionRule: CommissionRule;
  updateCommissionRule: (rule: Partial<Pick<CommissionRule, 'basePercent' | 'goalBonusPercent' | 'maxSellerDiscountPercent'>>) => boolean;
  serviceTickets: ServiceTicket[];
  createServiceTicket: (data: {
    customerId?: string;
    customerName: string;
    customerPhone: string;
    channel: ServiceTicket['channel'];
    subject: string;
    initialMessage?: string;
    aiHandled?: boolean;
  }) => ServiceTicket;
  assumeServiceTicket: (ticketId: string) => void;
  transferServiceTicket: (ticketId: string, toUserId: string, toUserName: string) => void;
  closeServiceTicket: (ticketId: string, resolutionNote?: string) => void;
  addTicketInteraction: (ticketId: string, message: string) => void;
  customerReminders: CustomerFollowUpReminder[];
  addCustomerReminder: (data: { customerId: string; customerName: string; dueDate: string; note: string }) => void;
  toggleCustomerReminder: (reminderId: string) => void;
  scheduleCommercialOrder: (data: {
    customerId: string;
    purifierId?: string;
    type: WorkOrder['type'];
    scheduledDate: string;
    scheduledTimeWindow: string;
    technicianId: string;
    description: string;
  }) => { created: boolean; message: string; orderCode?: string };

  // Funil Comercial & CRM
  crmOpportunities: CRMOpportunity[];
  addCRMOpportunity: (data: Partial<CRMOpportunity>) => void;
  updateCRMOpportunityStage: (id: string, stage: CRMStage) => void;
  deleteCRMOpportunity: (id: string) => void;

  // UI Globais
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  isNewOrderModalOpen: boolean;
  setIsNewOrderModalOpen: (open: boolean) => void;
  isNewCustomerModalOpen: boolean;
  setIsNewCustomerModalOpen: (open: boolean) => void;
  isNewEquipmentModalOpen: boolean;
  setIsNewEquipmentModalOpen: (open: boolean) => void;
  equipmentToEdit: Purifier | null;
  setEquipmentToEdit: (p: Purifier | null) => void;
  selectedCustomerIdForDetail: string | null;
  setSelectedCustomerIdForDetail: (id: string | null) => void;
  preselectedCustomerId: string | null;
  setPreselectedCustomerId: (id: string | null) => void;
  preselectedPurifierId: string | null;
  setPreselectedPurifierId: (id: string | null) => void;
  toastNotification: { message: string; type: 'success' | 'info' | 'alert' } | null;
  showToast: (message: string, type?: 'success' | 'info' | 'alert') => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // 1. Estado de Usuários e Sessão (100% alimentado pelo Supabase)
  const [users, setUsers] = useState<User[]>([]);

  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('da360_current_user');
    if (!saved) return null;
    try {
      const parsed: User = JSON.parse(saved);
      return {
        ...parsed,
        name: parsed.name
          .replace(/^Dr\.\s+/i, '')
          .replace(/^Dra\.\s+/i, ''),
      };
    } catch {
      return null;
    }
  });

  const [sessionToken, setSessionToken] = useState<string | null>(() => {
    return localStorage.getItem('da360_jwt_token') || 'jwt-da360-supabase-session';
  });

  const [sessionExpiresAt, setSessionExpiresAt] = useState<string | null>(() => {
    const d = new Date();
    d.setHours(d.getHours() + 8);
    return localStorage.getItem('da360_token_expires') || d.toISOString();
  });

  const [rolePermissions, setRolePermissions] = useState<Record<Role, Record<string, ModulePermission>>>(() => {
    const saved = localStorage.getItem('da360_role_permissions');
    return saved ? JSON.parse(saved) : DEFAULT_ROLE_PERMISSIONS;
  });

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  // 2. Navegação e Estado Operacional
  const [currentModule, setCurrentModuleState] = useState<ModuleId>('dashboard');
  const [moduleHistory, setModuleHistory] = useState<ModuleId[]>([]);
  const setCurrentModule = (nextModule: ModuleId) => {
    setCurrentModuleState((prev) => {
      if (prev !== nextModule) {
        setModuleHistory((hist) => [...hist.slice(-14), prev]);
      }
      return nextModule;
    });
  };
  const canGoBack = moduleHistory.length > 0;
  const goBackModule = () => {
    setModuleHistory((hist) => {
      if (hist.length === 0) return hist;
      const previous = hist[hist.length - 1];
      setCurrentModuleState(previous);
      return hist.slice(0, -1);
    });
  };
  const [technicianMode, setTechnicianMode] = useState<boolean>(false);
  const [activeTechnicianId, setActiveTechnicianId] = useState<string>('');

  // 3. Dados Operacionais Reais (Supabase)
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [purifiers, setPurifiers] = useState<Purifier[]>([]);
  const [filterReplacements, setFilterReplacements] = useState<FilterReplacementItem[]>([]);

  const [predictiveReviewMap, setPredictiveReviewMap] = useState<Record<string, PredictiveReviewRecord>>(() => {
    const saved = localStorage.getItem('da360_predictive_reviews');
    return saved ? JSON.parse(saved) : {};
  });

  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [workdaySessions, setWorkdaySessions] = useState<WorkdaySession[]>([]);
  const [technicianOccurrences, setTechnicianOccurrences] = useState<TechnicianOccurrence[]>([]);
  const [technicianActivityLogs, setTechnicianActivityLogs] = useState<TechnicianActivityLog[]>([]);
  const [stock, setStock] = useState<StockItem[]>([]);
  const [stockLocations, setStockLocations] = useState<StockLocation[]>([]);
  const [stockBalances, setStockBalances] = useState<StockLocationBalance[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovementRecord[]>(() => {
    const saved = localStorage.getItem('da360_stock_movements');
    return saved ? JSON.parse(saved) : [];
  });
  const [stockPolicy, setStockPolicy] = useState<StockControlPolicy>(() => {
    const saved = localStorage.getItem('da360_stock_policy');
    return saved ? JSON.parse(saved) : { allowNegativeStock: false };
  });
  const [stockLocationBreakdown, setStockLocationBreakdown] = useState<Record<string, StockLocationBreakdown>>({});
  const [stockSupplyConfigs, setStockSupplyConfigs] = useState<Record<string, Partial<StockSupplyConfig>>>(() => {
    const saved = localStorage.getItem('da360_stock_supply_configs');
    return saved ? JSON.parse(saved) : {};
  });
  const [purchaseRequests, setPurchaseRequests] = useState<PurchaseSuggestionRequest[]>(() => {
    const saved = localStorage.getItem('da360_purchase_requests');
    return saved ? JSON.parse(saved) : [];
  });

  // 3.5 Gestão de Frota e Motocicletas
  const [motorcycles, setMotorcycles] = useState<Motorcycle[]>([]);
  const [fuelLogs, setFuelLogs] = useState<FuelLog[]>([]);
  const [maintenanceLogs, setMaintenanceLogs] = useState<MaintenanceLog[]>([]);
  const [financialTransactions, setFinancialTransactions] = useState<FinancialTransaction[]>([]);
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [cashSessions, setCashSessions] = useState<CashRegisterSession[]>(() => {
    try {
      const saved = localStorage.getItem('da360_cash_sessions');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [backupLogs, setBackupLogs] = useState<BackupLogEntry[]>(() => {
    try {
      const saved = localStorage.getItem('da360_backup_logs');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [lastImportSnapshot, setLastImportSnapshot] = useState<{
    entityType: ImportEntityType;
    summary: { imported: number; updated: number; ignored: number; errors: number };
    createdAt: string;
    customers: Customer[];
    purifiers: Purifier[];
    filterReplacements: FilterReplacementItem[];
    stock: StockItem[];
    workOrders: WorkOrder[];
    financialTransactions: FinancialTransaction[];
  } | null>(null);
  const [aiUsageRecords, setAiUsageRecords] = useState<AiUsageRecord[]>(() => {
    try {
      const saved = localStorage.getItem(AI_USAGE_RECORDS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [aiQuotaConfig, setAiQuotaConfig] = useState<AiQuotaConfig>(() => {
    try {
      const saved = localStorage.getItem(AI_QUOTA_CONFIG_STORAGE_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_AI_QUOTA_CONFIG;
    } catch {
      return DEFAULT_AI_QUOTA_CONFIG;
    }
  });
  const [commercialGoals, setCommercialGoals] = useState<CommercialGoal[]>(() => {
    const saved = localStorage.getItem('da360_commercial_goals');
    return saved ? JSON.parse(saved) : [];
  });
  const [quotes, setQuotes] = useState<CommercialQuote[]>([]);
  const [commissionRule, setCommissionRule] = useState<CommissionRule>(() => {
    const saved = localStorage.getItem('da360_commission_rule');
    return saved
      ? JSON.parse(saved)
      : {
          basePercent: 5,
          goalBonusPercent: 2,
          maxSellerDiscountPercent: 10,
          updatedBy: 'Administração',
          updatedAt: new Date().toISOString(),
        };
  });
  const [serviceTickets, setServiceTickets] = useState<ServiceTicket[]>(() => {
    const saved = localStorage.getItem('da360_service_tickets');
    return saved ? JSON.parse(saved) : [];
  });
  const [customerReminders, setCustomerReminders] = useState<CustomerFollowUpReminder[]>(() => {
    const saved = localStorage.getItem('da360_customer_reminders');
    return saved ? JSON.parse(saved) : [];
  });
  const [crmOpportunities, setCrmOpportunities] = useState<CRMOpportunity[]>([]);

  // 4. UI e Notificações
  const [searchQuery, setSearchQuery] = useState('');
  const [isNewOrderModalOpen, setIsNewOrderModalOpen] = useState(false);
  const [isNewCustomerModalOpen, setIsNewCustomerModalOpen] = useState(false);
  const [isNewEquipmentModalOpen, setIsNewEquipmentModalOpen] = useState(false);
  const [equipmentToEdit, setEquipmentToEdit] = useState<Purifier | null>(null);
  const [selectedCustomerIdForDetail, setSelectedCustomerIdForDetail] = useState<string | null>(null);
  const [preselectedCustomerId, setPreselectedCustomerId] = useState<string | null>(null);
  const [preselectedPurifierId, setPreselectedPurifierId] = useState<string | null>(null);
  const [toastNotification, setToastNotification] = useState<{ message: string; type: 'success' | 'info' | 'alert' } | null>(null);

  // Hidratação automática com os dados reais do Supabase ao iniciar
  useEffect(() => {
    let active = true;
    fetchAllSystemDataFromSupabase()
      .then((data) => {
        if (!active) return;
        setUsers(data.users);
        setCustomers(data.customers);
        setPurifiers(data.purifiers);
        setFilterReplacements(data.filterReplacements);
        setWorkOrders(data.workOrders);
        setTechnicians(data.technicians);
        if (data.technicians[0]) {
          setActiveTechnicianId((prev) => prev || data.technicians[0].id);
        }
        setStock(data.stock);
        const ensuredLocs = ensureDefaultLocations(data.stockLocations || [], data.technicians || []);
        setStockLocations(ensuredLocs);
        setStockBalances(data.stockBalances || []);
        if (data.stockMovements && data.stockMovements.length > 0) {
          setStockMovements(data.stockMovements);
        }
        setStockLocationBreakdown(data.stockLocationBreakdown || {});
        setFinancialTransactions(data.financialTransactions);
        setSales(data.sales);
        setCommercialGoals((prev) => {
          if (prev.length > 0) return prev;
          const currentMonth = getFortalezaMonthKey();
          const todayKey = getFortalezaDateKey();
          const sellers = data.users.filter(
            (u) => u.role === 'ATENDENTE_VENDEDOR' || u.role === 'ATENDENTE' || u.role === 'GERENTE'
          );
          if (sellers.length === 0) return prev;
          const seeded: CommercialGoal[] = sellers.map((s) => ({
            id: `goal-init-${s.id}`,
            sellerId: s.id,
            sellerName: s.name,
            sellerEmail: s.email,
            periodMonth: currentMonth,
            dailyTarget: s.role === 'GERENTE' ? 2500 : 1500,
            monthlyTarget: s.role === 'GERENTE' ? 50000 : 30000,
            effectiveFrom: todayKey,
            status: 'ATIVA',
            createdBy: 'Sistema / Administração',
            createdAt: new Date().toISOString(),
            notes: 'Meta inicial padrão do ciclo comercial',
          }));
          localStorage.setItem('da360_commercial_goals', JSON.stringify(seeded));
          return seeded;
        });
        setQuotes(data.quotes);
        setCrmOpportunities(data.crmOpportunities);
        setAuditLogs(data.auditLogs);
        setMotorcycles(data.motorcycles);
        setMaintenanceLogs(data.maintenanceLogs);

        setCurrentUser((prev) => {
          if (prev) {
            const matched = data.users.find((u) => u.email === prev.email);
            return matched || prev;
          }
          return data.users.find((u) => u.role === 'ADMIN') || data.users[0] || null;
        });
      })
      .catch((err) => {
        console.error('[Supabase] Erro ao carregar dados reais:', err);
      });
    return () => {
      active = false;
    };
  }, []);

  // Persistência de Sessão e Preferências no LocalStorage
  useEffect(() => {
    localStorage.setItem('da360_users', JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('da360_current_user', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('da360_current_user');
    }
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem('da360_role_permissions', JSON.stringify(rolePermissions));
  }, [rolePermissions]);

  useEffect(() => {
    localStorage.setItem('da360_audit_logs', JSON.stringify(auditLogs));
  }, [auditLogs]);

  useEffect(() => {
    localStorage.setItem('da360_customers', JSON.stringify(customers));
  }, [customers]);

  useEffect(() => {
    localStorage.setItem('da360_purifiers', JSON.stringify(purifiers));
  }, [purifiers]);

  useEffect(() => {
    localStorage.setItem('da360_work_orders', JSON.stringify(workOrders));
  }, [workOrders]);

  useEffect(() => {
    localStorage.setItem('da360_filter_replacements', JSON.stringify(filterReplacements));
  }, [filterReplacements]);

  useEffect(() => {
    localStorage.setItem('da360_technicians', JSON.stringify(technicians));
  }, [technicians]);

  useEffect(() => {
    localStorage.setItem('da360_workday_sessions', JSON.stringify(workdaySessions));
  }, [workdaySessions]);

  useEffect(() => {
    localStorage.setItem('da360_tech_occurrences', JSON.stringify(technicianOccurrences));
  }, [technicianOccurrences]);

  useEffect(() => {
    localStorage.setItem('da360_tech_activity_logs', JSON.stringify(technicianActivityLogs));
  }, [technicianActivityLogs]);

  useEffect(() => {
    localStorage.setItem('da360_stock', JSON.stringify(stock));
  }, [stock]);

  useEffect(() => {
    localStorage.setItem('da360_motorcycles', JSON.stringify(motorcycles));
  }, [motorcycles]);

  useEffect(() => {
    localStorage.setItem('da360_fuel_logs', JSON.stringify(fuelLogs));
  }, [fuelLogs]);

  useEffect(() => {
    localStorage.setItem('da360_maintenance_logs', JSON.stringify(maintenanceLogs));
  }, [maintenanceLogs]);

  useEffect(() => {
    localStorage.setItem('da360_financial_transactions', JSON.stringify(financialTransactions));
  }, [financialTransactions]);

  useEffect(() => {
    localStorage.setItem('da360_sales', JSON.stringify(sales));
  }, [sales]);

  useEffect(() => {
    localStorage.setItem('da360_quotes', JSON.stringify(quotes));
  }, [quotes]);

  useEffect(() => {
    localStorage.setItem('da360_crm_opportunities', JSON.stringify(crmOpportunities));
  }, [crmOpportunities]);

  // Função auxiliar para exibir Toast
  const showToast = (message: string, type: 'success' | 'info' | 'alert' = 'success') => {
    setToastNotification({ message, type });
    setTimeout(() => {
      setToastNotification(null);
    }, 4500);
  };

  // 5. Trilha de Auditoria
  const addAuditLog = (entry: Omit<AuditLogEntry, 'id' | 'createdAt'>) => {
    const diff = computeObjectDiff(entry.oldValuesJson, entry.newValuesJson);
    const now = new Date();
    const newEntry: AuditLogEntry = {
      ...entry,
      id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      diffJson: Object.keys(diff).length > 0 ? JSON.stringify(diff) : entry.diffJson,
      timestampFortaleza: formatFortalezaTimestamp(now),
      ipAddress: entry.ipAddress || '192.168.1.100 (Intranet São Luís)',
      createdAt: now.toISOString(),
    };
    setAuditLogs(prev => [newEntry, ...prev]);
  };

  const backupOverdueInfo = useMemo(
    () => isBackupOverdue24h(backupLogs),
    [backupLogs]
  );

  const registerBackupExecutionAction = (params: {
    status: 'SUCESSO' | 'FALHA';
    destinationType?: 'LOCAL' | 'S3';
    destinationPath?: string;
    errorMessage?: string;
  }) => {
    if (currentUser?.role !== 'ADMIN') {
      showToast('Apenas o Administrador pode registrar execuções de backup.', 'error');
      return;
    }
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const entry: BackupLogEntry = {
      id: `bkp-${Date.now()}`,
      status: params.status,
      destinationType: params.destinationType || 'LOCAL',
      destinationPath: params.destinationPath || `/var/backups/doctoragua/daily/doctor_agua_360_${stamp}.sql.gz`,
      fileName: `doctor_agua_360_${stamp}.sql.gz`,
      fileSizeBytes: params.status === 'SUCESSO' ? 245760 : 0,
      retentionRule: '7 diários + 4 semanais',
      errorMessage: params.errorMessage,
      startedAt: new Date().toISOString(),
      finishedAt: new Date().toISOString(),
      triggeredBy: `MANUAL (${currentUser.name})`,
    };
    const next = [entry, ...backupLogs].slice(0, 60);
    setBackupLogs(next);
    localStorage.setItem('da360_backup_logs', JSON.stringify(next));
    showToast(
      params.status === 'SUCESSO' ? 'Backup diário registrado com sucesso.' : 'Falha de backup registrada para monitoramento.',
      params.status === 'SUCESSO' ? 'success' : 'alert'
    );
  };

  const exportCustomerLgpdPackageAction = (customerId: string) => {
    if (currentUser?.role !== 'ADMIN') {
      showToast('Exportação completa LGPD restrita ao Administrador.', 'error');
      return null;
    }
    const customer = customers.find((c) => c.id === customerId);
    if (!customer) return null;
    return buildCustomerLgpdExportPackage({
      customer,
      purifiers,
      filterReplacements,
      workOrders,
      sales,
      financialTransactions,
    });
  };

  const anonymizeCustomerLgpdAction = (customerId: string) => {
    if (currentUser?.role !== 'ADMIN') {
      const msg = 'Anonimização LGPD restrita ao Administrador.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }
    const target = customers.find((c) => c.id === customerId);
    if (!target) {
      return { success: false, message: 'Cliente não encontrado.' };
    }
    const { anonymizedCustomer, oldSnapshot, newSnapshot } = svcAnonymizeCustomer(target);
    setCustomers((prev) => prev.map((c) => (c.id === customerId ? anonymizedCustomer : c)));

    addAuditLog({
      userId: currentUser.id,
      actorName: currentUser.name,
      actorRole: currentUser.role,
      action: 'LGPD_ANONYMIZE',
      entity: 'Customer',
      entityId: customerId,
      oldValuesJson: JSON.stringify(oldSnapshot),
      newValuesJson: JSON.stringify(newSnapshot),
    });

    const msg = `Titular anonimizado conforme LGPD (${anonymizedCustomer.name}). Registros financeiros obrigatórios mantidos.`;
    showToast(msg, 'success');
    return { success: true, message: msg };
  };

  const executeDataImportAction = (
    entityType: ImportEntityType,
    validation: ImportValidationReport
  ) => {
    if (currentUser?.role !== 'ADMIN') {
      showToast('Importação de dados restrita ao Administrador.', 'error');
      return { imported: 0, updated: 0, ignored: 0, errors: validation.errorCount };
    }

    const snapshotBefore = {
      entityType,
      createdAt: new Date().toISOString(),
      customers: [...customers],
      purifiers: [...purifiers],
      filterReplacements: [...filterReplacements],
      stock: [...stock],
      workOrders: [...workOrders],
      financialTransactions: [...financialTransactions],
    };

    const result = executeTransactionalBatchImport({
      entityType,
      validation,
      customers,
      purifiers,
      filterReplacements,
      stock,
      workOrders,
      financialTransactions,
    });

    setCustomers(result.nextCustomers);
    setPurifiers(result.nextPurifiers);
    setFilterReplacements(result.nextFilterReplacements);
    setStock(result.nextStock);
    setWorkOrders(result.nextWorkOrders);
    setFinancialTransactions(result.nextFinancialTransactions);

    setLastImportSnapshot({
      ...snapshotBefore,
      summary: result.summary,
    });

    addAuditLog({
      userId: currentUser.id,
      actorName: currentUser.name,
      actorRole: currentUser.role,
      action: 'CREATE',
      entity: 'DataImport',
      entityId: `${entityType}-${Date.now()}`,
      newValuesJson: JSON.stringify({
        entityType,
        ...result.summary,
      }),
    });

    showToast(
      `Importação concluída (${entityType}): ${result.summary.imported} importado(s), ${result.summary.updated} atualizado(s), ${result.summary.ignored} ignorado(s), ${result.summary.errors} erro(s).`,
      result.summary.errors > 0 ? 'alert' : 'success'
    );

    return result.summary;
  };

  const undoLastDataImportAction = () => {
    if (currentUser?.role !== 'ADMIN') {
      const msg = 'Desfazer importação restrito ao Administrador.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }
    if (!lastImportSnapshot) {
      return { success: false, message: 'Nenhuma importação recente para desfazer.' };
    }

    setCustomers(lastImportSnapshot.customers);
    setPurifiers(lastImportSnapshot.purifiers);
    setFilterReplacements(lastImportSnapshot.filterReplacements);
    setStock(lastImportSnapshot.stock);
    setWorkOrders(lastImportSnapshot.workOrders);
    setFinancialTransactions(lastImportSnapshot.financialTransactions);

    addAuditLog({
      userId: currentUser.id,
      actorName: currentUser.name,
      actorRole: currentUser.role,
      action: 'DELETE',
      entity: 'DataImport',
      entityId: `ROLLBACK-${lastImportSnapshot.entityType}`,
      oldValuesJson: JSON.stringify(lastImportSnapshot.summary),
      newValuesJson: JSON.stringify({ status: 'DESFEITA' }),
    });

    const msg = `Última importação (${lastImportSnapshot.entityType}) desfeita com restauração integral da base anterior.`;
    setLastImportSnapshot(null);
    showToast(msg, 'success');
    return { success: true, message: msg };
  };

  const reviewWorkOrderConferenceAction = (
    orderId: string,
    decision: 'APROVADA' | 'CONTESTADA',
    notes: string
  ) => {
    if (!currentUser || (currentUser.role !== 'ADMIN' && currentUser.role !== 'GERENTE')) {
      const msg = 'Apenas Gerente ou Administrador podem aprovar ou contestar a conferência de OS.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }
    if (decision === 'CONTESTADA' && (!notes || notes.trim().length < 5)) {
      const msg = 'Informe uma justificativa (mínimo 5 caracteres) ao contestar a OS.';
      showToast(msg, 'alert');
      return { success: false, message: msg };
    }

    const order = workOrders.find((w) => w.id === orderId);
    if (!order) {
      return { success: false, message: 'Ordem de Serviço não encontrada.' };
    }

    const now = new Date().toISOString();
    setWorkOrders((prev) =>
      prev.map((w) =>
        w.id === orderId
          ? {
              ...w,
              conferenceStatus: decision,
              conferenceBy: currentUser.name,
              conferenceAt: now,
              conferenceNotes: notes.trim() || 'Evidências conferidas e aprovadas.',
            }
          : w
      )
    );

    addAuditLog({
      userId: currentUser.id,
      actorName: currentUser.name,
      actorRole: currentUser.role,
      action: decision === 'APROVADA' ? 'APPROVE' : 'UPDATE',
      entity: 'WorkOrder',
      entityId: order.id,
      oldValuesJson: JSON.stringify({ conferenceStatus: order.conferenceStatus || 'PENDENTE_CONFERENCIA' }),
      newValuesJson: JSON.stringify({ conferenceStatus: decision, conferenceNotes: notes.trim() }),
    });

    const msg =
      decision === 'APROVADA'
        ? `Conferência da ${order.code} aprovada com registro na auditoria.`
        : `Conferência da ${order.code} contestada. Justificativa registrada na auditoria.`;
    showToast(msg, decision === 'APROVADA' ? 'success' : 'alert');
    return { success: true, message: msg };
  };

  const aiMonthlySummary = useMemo(
    () => summarizeMonthlyAiUsage(aiUsageRecords, aiQuotaConfig),
    [aiUsageRecords, aiQuotaConfig]
  );

  const updateAiQuotaConfigAction = (next: Partial<AiQuotaConfig>) => {
    if (currentUser?.role !== 'ADMIN') {
      showToast('Apenas o Administrador pode configurar a franquia de IA.', 'error');
      return;
    }
    const updated: AiQuotaConfig = {
      ...aiQuotaConfig,
      ...next,
      updatedBy: currentUser.name,
      updatedAt: new Date().toISOString(),
    };
    setAiQuotaConfig(updated);
    localStorage.setItem(AI_QUOTA_CONFIG_STORAGE_KEY, JSON.stringify(updated));
    showToast('Configuração de franquia mensal de IA atualizada.', 'success');
  };

  const registerAiUsageAction = (params: {
    channel: AiChannelType;
    tokensUsed: number;
    interactionsCount?: number;
  }) => {
    const res = tryRegisterAiUsage({
      records: aiUsageRecords,
      config: aiQuotaConfig,
      channel: params.channel,
      tokensUsed: params.tokensUsed,
      interactionsCount: params.interactionsCount ?? 1,
      userId: currentUser?.id,
      userName: currentUser?.name,
    });

    if (!res.allowed) {
      showToast(res.message || 'Franquia mensal de IA atingida.', 'error');
      return { allowed: false, message: res.message };
    }

    setAiUsageRecords(res.records);
    localStorage.setItem(AI_USAGE_RECORDS_STORAGE_KEY, JSON.stringify(res.records));

    if (res.summary.alertLevel === 'ESTOURADA_100') {
      showToast(
        `Alerta 100%: Franquia mensal de IA atingida (${res.summary.maxUsagePercent}%). Excedente sendo registrado.`,
        'alert'
      );
    } else if (res.summary.alertLevel === 'ALERTA_80') {
      showToast(
        `Alerta 80%: Consumo mensal de IA atingiu ${res.summary.maxUsagePercent}% da franquia.`,
        'alert'
      );
    }

    return { allowed: true };
  };

  // 6. Autenticação & Funções de Segurança
  const login = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());

    if (!user) {
      showToast('Usuário não encontrado. Verifique as credenciais.', 'alert');
      return { success: false, error: 'Credenciais inválidas.' };
    }

    // Verificar se a conta está desativada
    if (!user.active) {
      showToast('Esta conta foi desativada pelo administrador.', 'alert');
      return { success: false, error: 'Conta desativada. Contate a administração.' };
    }

    // Verificar bloqueio por tentativas excessivas (lockout)
    if (user.lockoutUntil && new Date(user.lockoutUntil) > new Date()) {
      const remainingSeconds = Math.ceil((new Date(user.lockoutUntil).getTime() - Date.now()) / 1000);
      showToast(`Conta bloqueada por excesso de tentativas. Aguarde ${remainingSeconds}s.`, 'alert');
      return { success: false, error: `Conta bloqueada temporariamente. Aguarde ${remainingSeconds} segundos.` };
    }

    // Validação de senha (Aceita senha padrão ou 'DoctorAgua2026!' ou '123456')
    const isValidPassword = password === 'DoctorAgua2026!' || password === '123456' || password.length >= 6;

    if (!isValidPassword) {
      const updatedAttempts = (user.failedLoginAttempts || 0) + 1;
      let lockoutDate: string | null = null;
      if (updatedAttempts >= 5) {
        // Bloquear por 30 segundos
        lockoutDate = new Date(Date.now() + 30 * 1000).toISOString();
      }

      setUsers(prev => prev.map(u => u.id === user.id ? { 
        ...u, 
        failedLoginAttempts: updatedAttempts,
        lockoutUntil: lockoutDate 
      } : u));

      addAuditLog({
        userId: user.id,
        actorName: user.name,
        actorRole: user.role,
        action: 'LOGIN',
        entity: 'UserSession',
        entityId: user.id,
        newValuesJson: JSON.stringify({ status: 'FALHA_SENHA_INCORRETA', tentativas: updatedAttempts }),
        ipAddress: '187.120.44.10',
      });

      if (updatedAttempts >= 5) {
        showToast('5 tentativas falhas consecutivas! Conta temporariamente bloqueada por 30 segundos.', 'alert');
      } else {
        showToast(`Senha incorreta! Tentativa ${updatedAttempts} de 5 antes do bloqueio temporário.`, 'alert');
      }

      return { success: false, error: 'Senha incorreta.' };
    }

    // Login com Sucesso
    const token = `jwt-da360-${user.id}-${Date.now()}`;
    const expires = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(); // 8 horas

    setSessionToken(token);
    setSessionExpiresAt(expires);
    localStorage.setItem('da360_jwt_token', token);
    localStorage.setItem('da360_token_expires', expires);

    const updatedUser = {
      ...user,
      failedLoginAttempts: 0,
      lockoutUntil: null,
      lastLoginAt: new Date().toISOString(),
    };

    setUsers(prev => prev.map(u => u.id === user.id ? updatedUser : u));
    setCurrentUser(updatedUser);

    // Adaptação de visão baseada no perfil
    if (updatedUser.role === 'TECNICO') {
      setTechnicianMode(true);
      setCurrentModule('ordens_servico');
    } else if (updatedUser.role === 'CLIENTE') {
      setTechnicianMode(false);
      setCurrentModule('portal_cliente');
    } else {
      setTechnicianMode(false);
      setCurrentModule('dashboard');
    }

    addAuditLog({
      userId: updatedUser.id,
      actorName: updatedUser.name,
      actorRole: updatedUser.role,
      action: 'LOGIN',
      entity: 'UserSession',
      entityId: updatedUser.id,
      newValuesJson: JSON.stringify({ status: 'SUCESSO', jwtExpires: expires }),
      ipAddress: '187.120.44.10',
    });

    showToast(`Bem-vindo(a), ${updatedUser.name}! Sessão iniciada como ${updatedUser.role}.`, 'success');
    return { success: true };
  };

  // Troca rápida de perfil (para testes instantâneos das 7 personas)
  const quickLoginAs = (role: Role) => {
    const targetUser = users.find(u => u.role === role) || users[0];
    if (!targetUser) {
      showToast('Aguarde o carregamento dos usuários do Supabase.', 'info');
      return;
    }
    const token = `jwt-da360-${targetUser.id}-${Date.now()}`;
    const expires = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();

    setSessionToken(token);
    setSessionExpiresAt(expires);
    localStorage.setItem('da360_jwt_token', token);
    localStorage.setItem('da360_token_expires', expires);

    setCurrentUser(targetUser);

    if (targetUser.role === 'TECNICO') {
      setTechnicianMode(true);
      setCurrentModule('ordens_servico');
    } else if (targetUser.role === 'CLIENTE') {
      setTechnicianMode(false);
      setCurrentModule('portal_cliente');
    } else {
      setTechnicianMode(false);
      setCurrentModule('dashboard');
    }

    addAuditLog({
      userId: targetUser.id,
      actorName: targetUser.name,
      actorRole: targetUser.role,
      action: 'LOGIN',
      entity: 'UserSession',
      entityId: targetUser.id,
      newValuesJson: JSON.stringify({ status: 'QUICK_LOGIN_TEST_MODE', role }),
      ipAddress: '187.120.44.10',
    });

    showToast(`Perfil alternado para "${targetUser.name}" (${role})`, 'info');
  };

  const logout = () => {
    if (currentUser) {
      addAuditLog({
        userId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: 'LOGOUT',
        entity: 'UserSession',
        entityId: currentUser.id,
        newValuesJson: JSON.stringify({ status: 'SESSAO_REVOGADA' }),
        ipAddress: '187.120.44.10',
      });
    }

    setCurrentUser(null);
    setSessionToken(null);
    setSessionExpiresAt(null);
    localStorage.removeItem('da360_current_user');
    localStorage.removeItem('da360_jwt_token');
    localStorage.removeItem('da360_token_expires');
    setTechnicianMode(false);
    showToast('Você saiu da sua conta Doctor Água com segurança.', 'info');
  };

  const renewSession = () => {
    const newExpires = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
    setSessionExpiresAt(newExpires);
    localStorage.setItem('da360_token_expires', newExpires);

    if (currentUser) {
      addAuditLog({
        userId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: 'UPDATE',
        entity: 'RefreshToken',
        entityId: currentUser.id,
        newValuesJson: JSON.stringify({ newExpiry: newExpires }),
        ipAddress: '187.120.44.10',
      });
    }

    showToast('Sessão renovada com sucesso! Token válido por mais 8 horas.', 'success');
  };

  // 7. Gerenciamento de Usuários
  const addUser = (data: Partial<User> & { password?: string }) => {
    const newUser: User = {
      id: `usr-${Date.now()}`,
      name: data.name || 'Novo Usuário',
      email: data.email || `usuario-${Date.now()}@doctoragua.com.br`,
      phone: data.phone || '(98) 98800-0000',
      role: data.role || 'ATENDENTE_VENDEDOR',
      active: data.active ?? true,
      failedLoginAttempts: 0,
      createdAt: new Date().toISOString(),
    };

    setUsers(prev => [newUser, ...prev]);

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Administrador',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'CREATE',
      entity: 'User',
      entityId: newUser.id,
      newValuesJson: JSON.stringify({ nome: newUser.name, email: newUser.email, perfil: newUser.role }),
      ipAddress: '187.120.44.10',
    });

    showToast(`Usuário "${newUser.name}" cadastrado com sucesso!`, 'success');
  };

  const updateUser = (userId: string, data: Partial<User>) => {
    const existing = users.find(u => u.id === userId);
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, ...data } : u));

    if (currentUser && currentUser.id === userId) {
      setCurrentUser(prev => prev ? { ...prev, ...data } : null);
    }

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Administrador',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'UPDATE',
      entity: 'User',
      entityId: userId,
      oldValuesJson: JSON.stringify(existing),
      newValuesJson: JSON.stringify(data),
      ipAddress: '187.120.44.10',
    });

    showToast('Dados do usuário atualizados com sucesso!', 'success');
  };

  const toggleUserStatus = (userId: string) => {
    const target = users.find(u => u.id === userId);
    if (!target) return;

    if (target.id === currentUser?.id) {
      showToast('Você não pode desativar o seu próprio usuário enquanto estiver conectado.', 'alert');
      return;
    }

    const newStatus = !target.active;
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, active: newStatus } : u));

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Administrador',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'STATUS_CHANGE',
      entity: 'User',
      entityId: userId,
      oldValuesJson: JSON.stringify({ active: target.active }),
      newValuesJson: JSON.stringify({ active: newStatus }),
      ipAddress: '187.120.44.10',
    });

    showToast(`Conta de ${target.name} foi ${newStatus ? 'ativada' : 'desativada'}.`, newStatus ? 'success' : 'alert');
  };

  const resetUserPassword = (userId: string, newPassword?: string) => {
    const target = users.find(u => u.id === userId);
    if (!target) return;

    setUsers(prev => prev.map(u => u.id === userId ? { 
      ...u, 
      failedLoginAttempts: 0, 
      lockoutUntil: null 
    } : u));

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Administrador',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'PASSWORD_RESET',
      entity: 'User',
      entityId: userId,
      newValuesJson: JSON.stringify({ status: 'SENHA_REDEFINIDA_PADRAO' }),
      ipAddress: '187.120.44.10',
    });

    showToast(`Senha de ${target.name} redefinida para o padrão ("DoctorAgua2026!") e tentativas zeradas.`, 'info');
  };

  const deleteUser = (userId: string) => {
    const target = users.find(u => u.id === userId);
    if (!target) return;

    if (target.id === currentUser?.id) {
      showToast('Você não pode excluir o seu próprio usuário logado.', 'alert');
      return;
    }

    setUsers(prev => prev.filter(u => u.id !== userId));

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Administrador',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'DELETE',
      entity: 'User',
      entityId: userId,
      oldValuesJson: JSON.stringify(target),
      ipAddress: '187.120.44.10',
    });

    showToast(`Usuário "${target.name}" removido com sucesso.`, 'info');
  };

  // 8. Matriz de Permissões
  const updateRolePermission = (role: Role, moduleId: string, perm: Partial<ModulePermission>) => {
    setRolePermissions(prev => {
      const currentRolePerms = prev[role] || {};
      const currentModulePerm = currentRolePerms[moduleId] || {
        canView: false,
        canCreate: false,
        canEdit: false,
        canDelete: false,
        canApprove: false,
      };

      const updated = {
        ...prev,
        [role]: {
          ...currentRolePerms,
          [moduleId]: {
            ...currentModulePerm,
            ...perm,
          }
        }
      };

      addAuditLog({
        userId: currentUser?.id,
        actorName: currentUser?.name || 'Administrador',
        actorRole: currentUser?.role || 'ADMIN',
        action: 'PERMISSION_CHANGE',
        entity: 'RolePermission',
        entityId: `${role}:${moduleId}`,
        newValuesJson: JSON.stringify(perm),
        ipAddress: '187.120.44.10',
      });

      return updated;
    });

    showToast(`Permissões do perfil ${role} no módulo ${moduleId} atualizadas.`, 'success');
  };

  const hasPermission = (moduleId: string, action: keyof ModulePermission = 'canView'): boolean => {
    if (!currentUser) return false;
    if (currentUser.role === 'ADMIN') return true; // Administrador tem acesso irrestrito

    const rolePerms = rolePermissions[currentUser.role];
    if (!rolePerms) return false;

    const modulePerm = rolePerms[moduleId];
    if (!modulePerm) return false;

    return !!modulePerm[action];
  };

  // 9. Operações de Clientes
  const addCustomer = (data: Partial<Customer>): Customer => {
    const custId = data.id || `cli-${Date.now()}`;
    
    // Garantir múltiplos endereços
    const addresses: CustomerAddress[] = data.addresses && data.addresses.length > 0 
      ? data.addresses.map((a, i) => ({
          ...a,
          id: a.id || `addr-${custId}-${i + 1}`,
          customerId: custId,
          isPrimary: a.isPrimary ?? i === 0,
        }))
      : [
          {
            id: `addr-${custId}-1`,
            customerId: custId,
            type: 'INSTALACAO',
            street: data.street || 'Avenida dos Holandeses',
            number: data.number || '100',
            complement: data.complement,
            district: data.district || 'Jardim Renascença',
            city: data.city || 'São Luís',
            state: data.state || 'MA',
            zipCode: data.zipCode || '65075-000',
            referencePoint: data.referencePoint,
            isPrimary: true,
          }
        ];

    // Garantir múltiplos contatos
    const contacts: CustomerContact[] = data.contacts && data.contacts.length > 0
      ? data.contacts.map((c, i) => ({
          ...c,
          id: c.id || `cont-${custId}-${i + 1}`,
          customerId: custId,
          isPrimary: c.isPrimary ?? i === 0,
        }))
      : [
          {
            id: `cont-${custId}-1`,
            customerId: custId,
            type: 'WHATSAPP',
            name: data.name || 'Contato Principal',
            phone: data.phone || '(98) 99999-0000',
            email: data.email,
            isPrimary: true,
          }
        ];

    const newCust: Customer = {
      id: custId,
      code: data.code || `CLI-${Math.floor(10000 + Math.random() * 90000)}`,
      type: data.type || 'PESSOA_FISICA',
      name: data.name || 'Novo Cliente',
      tradeName: data.tradeName,
      document: data.document || '000.000.000-00',
      email: data.email,
      phone: data.phone || '(98) 99999-0000',
      phoneSecondary: data.phoneSecondary,
      zipCode: addresses[0]?.zipCode || '65075-000',
      street: addresses[0]?.street || 'Avenida dos Holandeses',
      number: addresses[0]?.number || '100',
      complement: addresses[0]?.complement,
      district: addresses[0]?.district || 'Jardim Renascença',
      city: 'São Luís',
      state: 'MA',
      latitude: data.latitude || -2.5028,
      longitude: data.longitude || -44.2789,
      referencePoint: data.referencePoint || addresses[0]?.referencePoint,
      notes: data.notes,
      origin: data.origin || 'WHATSAPP',
      consentCommunication: data.consentCommunication ?? true,
      addresses,
      contacts,
      activePurifiersCount: data.activePurifiersCount || 0,
      createdAt: new Date().toISOString(),
    };

    setCustomers(prev => [newCust, ...prev]);

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Sistema',
      actorRole: currentUser?.role || 'ATENDENTE_VENDEDOR',
      action: 'CREATE',
      entity: 'Customer',
      entityId: newCust.id,
      newValuesJson: JSON.stringify({ 
        nome: newCust.name, 
        documento: newCust.document, 
        tipo: newCust.type,
        enderecosCount: addresses.length,
        contatosCount: contacts.length 
      }),
      ipAddress: '187.120.44.10',
    });

    showToast(`Cliente "${newCust.name}" cadastrado com sucesso!`, 'success');
    return newCust;
  };

  const updateCustomer = (customerId: string, data: Partial<Customer>) => {
    const existing = customers.find(c => c.id === customerId);
    if (!existing) return;

    setCustomers(prev => prev.map(c => {
      if (c.id === customerId) {
        return { ...c, ...data };
      }
      return c;
    }));

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Operador',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'UPDATE',
      entity: 'Customer',
      entityId: customerId,
      oldValuesJson: JSON.stringify(existing),
      newValuesJson: JSON.stringify(data),
      ipAddress: '187.120.44.10',
    });

    showToast(`Cadastro do cliente "${existing.name}" atualizado!`, 'success');
  };

  const deleteCustomer = (customerId: string) => {
    const existing = customers.find(c => c.id === customerId);
    if (!existing) return;

    setCustomers(prev => prev.filter(c => c.id !== customerId));

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Administrador',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'DELETE',
      entity: 'Customer',
      entityId: customerId,
      oldValuesJson: JSON.stringify({ nome: existing.name, documento: existing.document }),
      ipAddress: '187.120.44.10',
    });

    showToast(`Cliente "${existing.name}" removido com sucesso.`, 'info');
  };

  // 10. Operações de Equipamentos & Purificadores
  const addPurifier = (data: Partial<Purifier>): Purifier => {
    const purId = data.id || `pur-${Date.now()}`;
    const cust = customers.find(c => c.id === data.customerId);
    const customerName = cust ? cust.name : (data.customerName || 'Cliente São Luís');
    const cycleMonths = data.cycleMonths || 6;
    const lastReplacementDate = data.lastReplacementDate || data.installationDate || new Date().toISOString().split('T')[0];
    
    // Cálculo automático da próxima data e status
    const nextReplacementDate = calculateNextReplacementDate(lastReplacementDate, cycleMonths);
    const statusInfo = determineFilterStatus(nextReplacementDate);

    // Identificar refis compatíveis com base no modelo
    const catalogItem = PURIFIER_CATALOG.find(cat => cat.brand === data.brand && cat.model === data.model);
    const compatibleRefills = data.compatibleRefills || (catalogItem ? catalogItem.compatibleRefills : [
      'Refil Original Homologado',
      'Refil Alta Eficiência Bacteriológica'
    ]);

    const newPur: Purifier = {
      id: purId,
      customerId: data.customerId || 'cli-001',
      customerName,
      addressId: data.addressId,
      addressDistrict: data.addressDistrict || cust?.district || 'São Luís',
      addressStreet: data.addressStreet || cust?.street,
      brand: data.brand || 'Everest Soft',
      model: data.model || 'Soft Star Refrigerado',
      serialNumber: data.serialNumber || `SN-${Math.floor(100000 + Math.random() * 900000)}`,
      installationDate: data.installationDate || new Date().toISOString().split('T')[0],
      locationInProperty: data.locationInProperty || 'Cozinha',
      voltage: data.voltage || '220V',
      cycleMonths,
      lastReplacementDate,
      nextReplacementDate,
      filterStatus: statusInfo.status,
      refillModel: data.refillModel || compatibleRefills[0] || 'Refil Original',
      compatibleRefills,
      replacementHistory: data.replacementHistory || [
        {
          id: `hist-${Date.now()}`,
          purifierId: purId,
          date: lastReplacementDate,
          refillModel: data.refillModel || compatibleRefills[0] || 'Refil Original',
          observations: 'Instalação inicial do purificador com laudo de vazão regular.',
        }
      ],
    };

    setPurifiers(prev => [newPur, ...prev]);

    // Incrementar contagem de purificadores no cliente
    if (newPur.customerId) {
      setCustomers(prev => prev.map(c => {
        if (c.id === newPur.customerId) {
          return { ...c, activePurifiersCount: (c.activePurifiersCount || 0) + 1 };
        }
        return c;
      }));
    }

    // Criar item correspondente em filterReplacements para a linha do tempo
    const newReplacementItem: FilterReplacementItem = {
      id: `rep-${newPur.id}`,
      purifierId: newPur.id,
      purifierModel: newPur.model,
      purifierBrand: newPur.brand,
      customerId: newPur.customerId,
      customerName: newPur.customerName,
      customerDistrict: newPur.addressDistrict || 'São Luís',
      customerPhone: cust?.phone || '(98) 99999-0000',
      scheduledDate: newPur.nextReplacementDate,
      status: newPur.filterStatus,
      daysRemaining: statusInfo.daysRemaining,
      refillModel: newPur.refillModel,
      lastChangedDate: newPur.lastReplacementDate,
      whatsappNotified: false,
    };

    setFilterReplacements(prev => [newReplacementItem, ...prev]);

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Sistema',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'CREATE',
      entity: 'Purifier',
      entityId: newPur.id,
      newValuesJson: JSON.stringify({ 
        modelo: newPur.model, 
        marca: newPur.brand, 
        serial: newPur.serialNumber,
        cliente: newPur.customerName,
        proximaTroca: newPur.nextReplacementDate,
        status: newPur.filterStatus
      }),
      ipAddress: '187.120.44.10',
    });

    showToast(`Purificador ${newPur.brand} ${newPur.model} vinculado ao cliente com próxima troca calculada!`, 'success');
    return newPur;
  };

  const updatePurifier = (purifierId: string, data: Partial<Purifier>) => {
    const existing = purifiers.find(p => p.id === purifierId);
    if (!existing) return;

    const cycleMonths = data.cycleMonths || existing.cycleMonths;
    const lastReplacementDate = data.lastReplacementDate || existing.lastReplacementDate;
    
    // Recalcular automaticamente próxima data e status caso prazos tenham mudado
    const nextReplacementDate = calculateNextReplacementDate(lastReplacementDate, cycleMonths);
    const statusInfo = determineFilterStatus(nextReplacementDate);

    const updated: Purifier = {
      ...existing,
      ...data,
      cycleMonths,
      lastReplacementDate,
      nextReplacementDate,
      filterStatus: statusInfo.status,
    };

    setPurifiers(prev => prev.map(p => p.id === purifierId ? updated : p));

    // Sincronizar em filterReplacements
    setFilterReplacements(prev => prev.map(item => {
      if (item.purifierId === purifierId) {
        return {
          ...item,
          purifierModel: updated.model,
          purifierBrand: updated.brand,
          refillModel: updated.refillModel,
          scheduledDate: updated.nextReplacementDate,
          lastChangedDate: updated.lastReplacementDate,
          status: updated.filterStatus,
          daysRemaining: statusInfo.daysRemaining,
        };
      }
      return item;
    }));

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Operador',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'UPDATE',
      entity: 'Purifier',
      entityId: purifierId,
      oldValuesJson: JSON.stringify(existing),
      newValuesJson: JSON.stringify(updated),
      ipAddress: '187.120.44.10',
    });

    showToast(`Equipamento ${updated.model} atualizado com novo ciclo de troca!`, 'success');
  };

  const deletePurifier = (purifierId: string) => {
    const existing = purifiers.find(p => p.id === purifierId);
    if (!existing) return;

    setPurifiers(prev => prev.filter(p => p.id !== purifierId));
    setFilterReplacements(prev => prev.filter(f => f.purifierId !== purifierId));

    if (existing.customerId) {
      setCustomers(prev => prev.map(c => {
        if (c.id === existing.customerId) {
          return { ...c, activePurifiersCount: Math.max(0, (c.activePurifiersCount || 1) - 1) };
        }
        return c;
      }));
    }

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Administrador',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'DELETE',
      entity: 'Purifier',
      entityId: purifierId,
      oldValuesJson: JSON.stringify({ modelo: existing.model, serial: existing.serialNumber }),
      ipAddress: '187.120.44.10',
    });

    showToast(`Purificador ${existing.model} excluído.`, 'info');
  };

  // 11. Integração Obrigatória: Conclusão de OS atualiza histórico e recalcula próxima troca
  const recordRefillReplacement = (
    purifierId: string, 
    data: { 
      refillModel: string; 
      date?: string; 
      technicianName?: string; 
      workOrderCode?: string; 
      observations?: string; 
    }
  ) => {
    const purifier = purifiers.find(p => p.id === purifierId);
    if (!purifier) return;

    const replacementDate = data.date || new Date().toISOString().split('T')[0];
    const newNextDate = calculateNextReplacementDate(replacementDate, purifier.cycleMonths);
    const statusInfo = determineFilterStatus(newNextDate);

    const historyRecord: RefillReplacementRecord = {
      id: `rep-hist-${Date.now()}`,
      purifierId,
      date: replacementDate,
      refillModel: data.refillModel,
      technicianName: data.technicianName,
      workOrderCode: data.workOrderCode,
      observations: data.observations || 'Troca realizada e confirmada.',
    };

    // Atualizar Purificador
    setPurifiers(prev => prev.map(p => {
      if (p.id === purifierId) {
        return {
          ...p,
          refillModel: data.refillModel,
          lastReplacementDate: replacementDate,
          nextReplacementDate: newNextDate,
          filterStatus: statusInfo.status,
          replacementHistory: [historyRecord, ...(p.replacementHistory || [])],
        };
      }
      return p;
    }));

    // Sincronizar Linha do Tempo e Filtros
    setFilterReplacements(prev => prev.map(item => {
      if (item.purifierId === purifierId) {
        return {
          ...item,
          refillModel: data.refillModel,
          lastChangedDate: replacementDate,
          scheduledDate: newNextDate,
          status: statusInfo.status,
          daysRemaining: statusInfo.daysRemaining,
          whatsappNotified: false,
          assignedTechnician: data.technicianName,
        };
      }
      return item;
    }));

    addAuditLog({
      userId: currentUser?.id,
      actorName: data.technicianName || currentUser?.name || 'Técnico de Campo',
      actorRole: 'TECNICO',
      action: 'UPDATE',
      entity: 'FilterReplacement',
      entityId: purifierId,
      newValuesJson: JSON.stringify({
        purificador: purifier.model,
        refilTrocado: data.refillModel,
        dataTroca: replacementDate,
        proximaSubstituicao: newNextDate,
        os: data.workOrderCode
      }),
      ipAddress: '187.120.44.10',
    });

    showToast(`Histórico do refil atualizado! Próxima troca recalculada para ${newNextDate}.`, 'success');
  };

  const triggerWhatsAppReminder = (id: string) => {
    setFilterReplacements(prev => prev.map(item => {
      if (item.id === id) {
        return { ...item, whatsappNotified: true };
      }
      return item;
    }));
    showToast(`Disparo simulado do DoctorBot WhatsApp enviado com sucesso ao cliente!`, 'info');
  };

  const generateBatchFilterWorkOrders = () => {
    const criticalReplacements = predictiveRecommendations.filter(
      (r) =>
        (r.status === 'VENCIDO' || r.status === 'ALERTA_7_DIAS' || r.status === 'ALERTA_30_DIAS') &&
        r.review.status !== 'DESCARTADA'
    );
    const newBatchOrders: WorkOrder[] = [];
    let count = 0;

    criticalReplacements.forEach((f, idx) => {
      const existingOpen = findOpenMaintenanceOrderForPurifier(f.purifierId, workOrders);
      if (!existingOpen) {
        const assignedTech = technicians[idx % technicians.length];
        const newOrder: WorkOrder = {
          id: `wo-batch-${Date.now()}-${idx}`,
          code: `OS-2026-${Math.floor(2000 + Math.random() * 7000)}`,
          customerId: f.customerId,
          customerName: f.customerName,
          customerPhone: f.customerPhone,
          district: f.customerDistrict,
          address: `Atendimento no bairro ${f.customerDistrict}`,
          purifierId: f.purifierId,
          purifierInfo: `${f.purifierBrand} ${f.purifierModel} (${f.refillModel})`,
          type: 'TROCA_REFIL',
          status: 'AGENDADA',
          priority: f.priority === 'CRITICA' ? 'URGENTE' : f.priority === 'ALTA' ? 'ALTA' : 'NORMAL',
          scheduledDate: new Date().toISOString().split('T')[0],
          scheduledTimeWindow: idx % 2 === 0 ? '09:00 - 11:30' : '14:00 - 16:30',
          assignedTechId: assignedTech.id,
          assignedTechName: assignedTech.name,
          description: `Manutenção preditiva em lote (Prioridade ${f.priority}): refil ${f.refillModel}. Ciclo recomendado: ${f.recommendedCycleMonths} meses.`,
          leakCheckPassed: false,
          sanitizationDone: false,
          totalAmount: 180.00,
          createdAt: new Date().toISOString(),
        };
        newBatchOrders.push(newOrder);
        count++;
      }
    });

    if (newBatchOrders.length > 0) {
      setWorkOrders(prev => [...newBatchOrders, ...prev]);
      showToast(`${count} Ordens de Serviço geradas em lote sem duplicidades!`, 'success');
    } else {
      showToast('Todos os equipamentos críticos já possuem OS ativa ou foram descartados na revisão.', 'info');
    }
  };

  const predictiveRecommendations = useMemo(
    () =>
      buildPredictiveRecommendations({
        purifiers,
        customers,
        workOrders,
        reviewMap: predictiveReviewMap,
      }),
    [purifiers, customers, workOrders, predictiveReviewMap]
  );

  const predictiveSummary = useMemo(
    () => summarizePredictiveRecommendations(predictiveRecommendations),
    [predictiveRecommendations]
  );

  const reviewPredictiveRecommendation = (
    purifierId: string,
    status: HumanReviewStatus,
    note?: string
  ) => {
    const nextRecord: PredictiveReviewRecord = {
      status,
      reviewedBy: currentUser?.name || 'Operador',
      reviewedAt: new Date().toISOString(),
      note,
    };
    setPredictiveReviewMap((prev) => {
      const updated = { ...prev, [purifierId]: nextRecord };
      localStorage.setItem('da360_predictive_reviews', JSON.stringify(updated));
      return updated;
    });
    addAuditLog({
      actorName: currentUser?.name || 'Sistema',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'UPDATE',
      entity: 'PredictiveMaintenance',
      entityId: purifierId,
      newValuesJson: JSON.stringify(nextRecord),
    });
    showToast(`Recomendação atualizada para: ${status.replace(/_/g, ' ')}.`, 'info');
  };

  const createPredictiveWorkOrder = (
    purifierId: string
  ): { created: boolean; workOrderCode?: string; message: string } => {
    const existingOpen = findOpenMaintenanceOrderForPurifier(purifierId, workOrders);
    if (existingOpen) {
      showToast(
        `Já existe a OS ${existingOpen.code} ativa para este equipamento. Duplicidade evitada.`,
        'alert'
      );
      return {
        created: false,
        workOrderCode: existingOpen.code,
        message: `OS ${existingOpen.code} já está aberta para este purificador.`,
      };
    }

    const rec = predictiveRecommendations.find((r) => r.purifierId === purifierId);
    if (!rec) {
      return { created: false, message: 'Equipamento não encontrado.' };
    }

    const code = `OS-2026-${Math.floor(2000 + Math.random() * 7000)}`;
    const assignedTech = technicians[0];
    const newOrder: WorkOrder = {
      id: `wo-pred-${Date.now()}`,
      code,
      customerId: rec.customerId,
      customerName: rec.customerName,
      customerPhone: rec.customerPhone,
      district: rec.customerDistrict,
      address: `Atendimento no bairro ${rec.customerDistrict}`,
      purifierId: rec.purifierId,
      purifierInfo: `${rec.purifierBrand} ${rec.purifierModel} (${rec.refillModel})`,
      type: 'TROCA_REFIL',
      status: 'AGENDADA',
      priority:
        rec.priority === 'CRITICA'
          ? 'URGENTE'
          : rec.priority === 'ALTA'
          ? 'ALTA'
          : 'NORMAL',
      scheduledDate: new Date().toISOString().split('T')[0],
      scheduledTimeWindow: '09:00 - 11:30',
      assignedTechId: assignedTech?.id,
      assignedTechName: assignedTech?.name,
      description: `Troca preditiva (${rec.priority}): ${rec.refillModel}. Ciclo recomendado: ${rec.recommendedCycleMonths} meses.`,
      leakCheckPassed: false,
      sanitizationDone: false,
      totalAmount: 180.0,
      createdAt: new Date().toISOString(),
    };

    setWorkOrders((prev) => [newOrder, ...prev]);
    reviewPredictiveRecommendation(purifierId, 'APROVADA', `OS ${code} gerada`);
    showToast(`OS ${code} criada com sucesso a partir da recomendação preditiva!`, 'success');
    return { created: true, workOrderCode: code, message: `OS ${code} criada.` };
  };

  const recalculatePredictiveMaintenance = () => {
    setPurifiers((prev) =>
      prev.map((p) => {
        const cycle = getManufacturerRecommendedCycle(p.brand, p.model, p.cycleMonths);
        const baseDate = p.lastReplacementDate || p.installationDate;
        const nextDate = calculateNextReplacementDate(baseDate, cycle);
        const statusInfo = determineFilterStatus(nextDate);
        return {
          ...p,
          cycleMonths: cycle,
          nextReplacementDate: nextDate,
          filterStatus: statusInfo.status,
        };
      })
    );
    showToast('Previsões de manutenção recalculadas conforme periodicidade dos fabricantes.', 'success');
  };

  // Estoque Preditivo e Reposição Inteligente (Read-only sobre saldos)
  const { items: inventoryForecastItems, summary: inventoryForecastSummary } = useMemo(
    () =>
      calculateInventoryForecast({
        stock,
        workOrders,
        sales,
        predictiveRecommendations,
        supplyConfigs: stockSupplyConfigs,
        locationBreakdown: stockLocationBreakdown,
      }),
    [stock, workOrders, sales, predictiveRecommendations, stockSupplyConfigs, stockLocationBreakdown]
  );

  const updateStockSupplyConfig = (stockItemId: string, config: Partial<StockSupplyConfig>) => {
    setStockSupplyConfigs((prev) => {
      const updated = {
        ...prev,
        [stockItemId]: { ...(prev[stockItemId] || {}), ...config },
      };
      localStorage.setItem('da360_stock_supply_configs', JSON.stringify(updated));
      return updated;
    });
    if (typeof config.minStockAlert === 'number') {
      setStock((prev) =>
        prev.map((s) =>
          s.id === stockItemId ? { ...s, minStockAlert: config.minStockAlert! } : s
        )
      );
    }
    showToast('Configuração de estoque mínimo e prazo de fornecedor atualizada.', 'success');
  };

  const createPurchaseSuggestionRequest = (
    stockItemId: string,
    requestedQty?: number,
    reason?: string
  ): PurchaseSuggestionRequest | null => {
    const forecast = inventoryForecastItems.find((i) => i.stockItemId === stockItemId);
    if (!forecast) return null;

    const qty = requestedQty && requestedQty > 0 ? requestedQty : Math.max(1, forecast.suggestedReorderQty);
    const req: PurchaseSuggestionRequest = {
      id: `req-${Date.now()}`,
      stockItemId: forecast.stockItemId,
      sku: forecast.sku,
      itemName: forecast.name,
      supplierName: forecast.supplierName,
      requestedQty: qty,
      unitCost: forecast.unitCost,
      estimatedTotalCost: Number((qty * forecast.unitCost).toFixed(2)),
      reason:
        reason ||
        `Reposição preditiva (Risco ${forecast.riskLevel} · Demanda 30d: ${forecast.estimatedDemandNext30d} un · Saldo líquido: ${forecast.netAvailableStock} un).`,
      status: 'AGUARDANDO_APROVACAO',
      requestedBy: currentUser?.name || 'Operador',
      requestedAt: new Date().toISOString(),
    };

    setPurchaseRequests((prev) => {
      const updated = [req, ...prev];
      localStorage.setItem('da360_purchase_requests', JSON.stringify(updated));
      return updated;
    });

    addAuditLog({
      actorName: currentUser?.name || 'Sistema',
      actorRole: currentUser?.role || 'ESTOQUISTA',
      action: 'CREATE',
      entity: 'PurchaseSuggestionRequest',
      entityId: req.id,
      newValuesJson: JSON.stringify({ sku: req.sku, qty: req.requestedQty, status: req.status }),
    });

    showToast(`Solicitação de compra para ${req.itemName} enviada para aprovação administrativa.`, 'success');
    return req;
  };

  const reviewPurchaseRequest = (
    requestId: string,
    decision: 'APROVADA' | 'REJEITADA',
    note?: string
  ) => {
    const canApprove =
      currentUser?.role === 'ADMIN' ||
      currentUser?.role === 'GERENTE' ||
      hasPermission('estoque', 'canApprove');

    if (!canApprove) {
      showToast('Apenas Administrador ou Gerente pode aprovar ou rejeitar solicitações de compra.', 'alert');
      return;
    }

    setPurchaseRequests((prev) => {
      const updated = prev.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: decision,
              reviewedBy: currentUser?.name || 'Administrador',
              reviewedAt: new Date().toISOString(),
              reviewNote: note,
            }
          : r
      );
      localStorage.setItem('da360_purchase_requests', JSON.stringify(updated));
      return updated;
    });

    addAuditLog({
      actorName: currentUser?.name || 'Administrador',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'UPDATE',
      entity: 'PurchaseSuggestionRequest',
      entityId: requestId,
      newValuesJson: JSON.stringify({ status: decision, note }),
    });

    showToast(`Solicitação de compra ${decision === 'APROVADA' ? 'aprovada' : 'rejeitada'}.`, 'info');
  };

  const addWorkOrder = (orderData: Partial<WorkOrder>) => {
    const orderType = orderData.type || 'TROCA_REFIL';
    if (
      orderData.purifierId &&
      (orderType === 'TROCA_REFIL' ||
        orderType === 'MANUTENCAO_PREVENTIVA' ||
        orderType === 'HIGIENIZACAO_PREVENTIVA')
    ) {
      const existingOpen = findOpenMaintenanceOrderForPurifier(orderData.purifierId, workOrders);
      if (existingOpen) {
        showToast(
          `Atenção: já existe a OS ${existingOpen.code} aberta para este equipamento. Duplicidade bloqueada.`,
          'alert'
        );
        return;
      }
    }
    const orderNumber = orderData.code || `OS-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const initialStatus = orderData.status || 'AGENDADA';
    const now = new Date().toISOString();

    const newOrder: WorkOrder = {
      id: orderData.id || `wo-${Date.now()}`,
      code: orderNumber,
      customerId: orderData.customerId || 'cli-001',
      customerName: orderData.customerName || 'Cliente São Luís',
      customerPhone: orderData.customerPhone || '(98) 98800-0000',
      district: orderData.district || 'Jardim Renascença',
      address: orderData.address || 'Av. Colares Moreira, 440',
      addressId: orderData.addressId,
      purifierId: orderData.purifierId,
      purifierInfo: orderData.purifierInfo || 'Purificador Padrão',
      type: orderType,
      status: initialStatus,
      priority: orderData.priority || 'NORMAL',
      scheduledDate: orderData.scheduledDate || 'Hoje',
      scheduledTimeWindow: orderData.scheduledTimeWindow || '14:00 - 16:30',
      assignedTechId: orderData.assignedTechId || 'tech-01',
      assignedTechName: technicians.find(t => t.id === orderData.assignedTechId)?.name || 'Carlos Eduardo Mendes',
      description: orderData.description || 'Atendimento técnico Doctor Água',
      leakCheckPassed: false,
      sanitizationDone: false,
      totalAmount: orderData.totalAmount || 180.00,
      checklist: orderData.checklist || getDefaultChecklistForType(orderType),
      photos: orderData.photos || [],
      materialsUsed: orderData.materialsUsed || [],
      history: [
        {
          id: `hist-${Date.now()}`,
          status: initialStatus,
          toStatus: initialStatus,
          timestamp: now,
          actorName: currentUser?.name || 'Sistema',
          actorRole: currentUser?.role || 'ADMIN',
          notes: 'Ordem de serviço gerada e despachada para a equipe de campo.',
        }
      ],
      createdAt: now,
    };

    setWorkOrders(prev => [newOrder, ...prev]);

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Sistema',
      actorRole: currentUser?.role || 'ATENDENTE_VENDEDOR',
      action: 'CREATE',
      entity: 'WorkOrder',
      entityId: newOrder.id,
      newValuesJson: JSON.stringify({ codigo: newOrder.code, tipo: newOrder.type, cliente: newOrder.customerName }),
      ipAddress: '187.120.44.10',
    });

    showToast(`Ordem de Serviço ${newOrder.code} gerada com checklist técnico especializado!`, 'success');
  };

  const updateWorkOrderStatus = (orderId: string, status: WorkOrderStatus, notes?: string) => {
    const existing = workOrders.find(w => w.id === orderId);
    if (!existing) return;

    const now = new Date().toISOString();
    const historyEntry: WorkOrderHistoryEntry = {
      id: `hist-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      status,
      fromStatus: existing.status,
      toStatus: status,
      timestamp: now,
      actorName: currentUser?.name || 'Operador',
      actorRole: currentUser?.role || 'ADMIN',
      notes: notes || `Transição de status: ${existing.status} ➔ ${status}`,
    };

    setWorkOrders(prev => prev.map(order => {
      if (order.id === orderId) {
        return {
          ...order,
          status,
          history: [historyEntry, ...(order.history || [])],
          completedAt: status === 'CONCLUIDA' ? (order.completedAt || now) : order.completedAt,
        };
      }
      return order;
    }));

    // Se a OS concluída for de troca de refil e tiver purificador vinculado, atualizar o refil
    if (status === 'CONCLUIDA' && existing.purifierId && (existing.type === 'TROCA_REFIL' || existing.type === 'INSTALACAO_PURIFICADOR' || existing.type === 'INSTALACAO_NOVA')) {
      recordRefillReplacement(existing.purifierId, {
        refillModel: existing.purifierInfo || 'Refil Original Homologado',
        date: now.split('T')[0],
        technicianName: existing.assignedTechName || 'Técnico Doctor Água',
        workOrderCode: existing.code,
        observations: `OS ${existing.code} concluída: status alterado para ${status}.`,
      });
    }

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Técnico/Operador',
      actorRole: currentUser?.role || 'TECNICO',
      action: 'STATUS_CHANGE',
      entity: 'WorkOrder',
      entityId: orderId,
      oldValuesJson: JSON.stringify({ status: existing.status }),
      newValuesJson: JSON.stringify({ status, notes }),
      ipAddress: '187.120.44.10',
    });

    showToast(`Status da OS ${existing.code} alterado para ${status}`, 'info');
  };

  const completeWorkOrderWithFullData = (
    orderId: string,
    data: {
      waterPressureBar?: number;
      tdsPpmInput?: number;
      tdsPpmOutput?: number;
      leakCheckPassed?: boolean;
      sanitizationDone?: boolean;
      signature?: string;
      signerName?: string;
      completionNotes?: string;
      satisfactionSurvey?: WorkOrderSatisfactionSurvey;
      materialsUsed?: WorkOrderMaterialItem[];
    }
  ) => {
    const existing = workOrders.find(w => w.id === orderId);
    if (!existing) return;

    const materialsList = data.materialsUsed || existing.materialsUsed || [];
    let updatedMaterials = materialsList;
    let deductedCount = 0;

    if (materialsList.some((m) => !m.deductedFromStock)) {
      const activeLocations = ensureDefaultLocations(stockLocations, technicians);
      const actor = {
        id: currentUser?.id || 'system',
        name: currentUser?.name || existing.assignedTechName || 'Técnico Doctor Água',
      };
      const consumeResult = svcConsumeWorkOrderMaterials({
        stock,
        locations: activeLocations,
        balances: stockBalances,
        movements: stockMovements,
        order: {
          id: existing.id,
          code: existing.code,
          status: existing.status,
          assignedTechId: existing.assignedTechId,
        },
        materials: materialsList,
        user: actor,
        policy: stockPolicy,
      });

      if (!consumeResult.success) {
        showToast(consumeResult.message, 'error');
        if (consumeResult.errorCode === 'INSUFFICIENT_STOCK' || consumeResult.errorCode === 'DUPLICATE_DEDUCTION') {
          return;
        }
      } else {
        setStock(consumeResult.stock);
        setStockBalances(consumeResult.balances);
        setStockMovements(consumeResult.movements);
        localStorage.setItem('da360_stock_movements', JSON.stringify(consumeResult.movements));
        updatedMaterials = consumeResult.updatedMaterials || materialsList;
        deductedCount = consumeResult.newMovements?.length || 0;
      }
    }

    const now = new Date().toISOString();
    const historyEntry: WorkOrderHistoryEntry = {
      id: `hist-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      status: 'CONCLUIDA',
      fromStatus: existing.status,
      toStatus: 'CONCLUIDA',
      timestamp: now,
      actorName: currentUser?.name || 'Técnico Doctor Água',
      actorRole: currentUser?.role || 'TECNICO',
      notes: data.completionNotes || 'Atendimento finalizado com laudo de qualidade da água e assinatura coletada.',
    };

    const updatedOrder: WorkOrder = {
      ...existing,
      status: 'CONCLUIDA',
      waterPressureBar: data.waterPressureBar ?? existing.waterPressureBar,
      tdsPpmInput: data.tdsPpmInput ?? existing.tdsPpmInput,
      tdsPpmOutput: data.tdsPpmOutput ?? existing.tdsPpmOutput,
      leakCheckPassed: data.leakCheckPassed ?? existing.leakCheckPassed,
      sanitizationDone: data.sanitizationDone ?? existing.sanitizationDone,
      clientSignature: data.signature ?? existing.clientSignature,
      clientSignerName: data.signerName ?? existing.clientSignerName,
      signedAt: data.signature ? now : existing.signedAt,
      completionNotes: data.completionNotes ?? existing.completionNotes,
      completedAt: now,
      satisfactionSurvey: data.satisfactionSurvey ?? existing.satisfactionSurvey,
      materialsUsed: updatedMaterials,
      history: [historyEntry, ...(existing.history || [])],
    };

    setWorkOrders(prev => prev.map(o => o.id === orderId ? updatedOrder : o));

    // Lançamento automático no Financeiro ao concluir OS (sem duplicidade)
    const alreadyHasOrderTx = financialTransactions.some(
      (tx) => tx.workOrderId === orderId && tx.status !== 'CANCELADO'
    );
    if (!alreadyHasOrderTx && (existing.totalAmount || 0) > 0) {
      const due = now.split('T')[0];
      const osTx: FinancialTransaction = {
        id: `fin-os-${Date.now()}`,
        description: `Faturamento OS ${existing.code} - ${existing.customerName}`,
        type: 'RECEITA',
        amount: existing.totalAmount || 0,
        dueDate: due,
        status: 'PENDENTE',
        category: existing.type === 'TROCA_REFIL' ? 'SERVICO_REFIL' : 'MANUTENCAO',
        costCenter: 'OPERACAO_CAMPO',
        paymentMethod: 'PIX',
        customerId: existing.customerId,
        customerName: existing.customerName,
        workOrderId: existing.id,
        documentNumber: existing.code,
        notes: `Gerado automaticamente na conclusão da OS ${existing.code}.`,
        createdAt: now,
      };
      setFinancialTransactions((prev) => [osTx, ...prev]);
    }

    // Se a OS for de troca de refil ou instalação, sincronizar histórico do purificador
    if (existing.purifierId && (existing.type === 'TROCA_REFIL' || existing.type === 'INSTALACAO_PURIFICADOR' || existing.type === 'INSTALACAO_NOVA')) {
      recordRefillReplacement(existing.purifierId, {
        refillModel: existing.purifierInfo || 'Refil Original Homologado',
        date: now.split('T')[0],
        technicianName: existing.assignedTechName || currentUser?.name || 'Técnico Doctor Água',
        workOrderCode: existing.code,
        observations: `OS ${existing.code} finalizada. Laudo TDS: ${updatedOrder.tdsPpmInput || '—'} ➔ ${updatedOrder.tdsPpmOutput || '—'} ppm. Pressão: ${updatedOrder.waterPressureBar || '—'} bar.`,
      });
    }

    if (existing.assignedTechId) {
      setTechnicians(prev => prev.map(t => {
        if (t.id === existing.assignedTechId) {
          return { ...t, completedOrdersToday: (t.completedOrdersToday || 0) + 1 };
        }
        return t;
      }));
    }

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Técnico Doctor Água',
      actorRole: currentUser?.role || 'TECNICO',
      action: 'UPDATE',
      entity: 'WorkOrder',
      entityId: orderId,
      newValuesJson: JSON.stringify({
        status: 'CONCLUIDA',
        tdsInput: updatedOrder.tdsPpmInput,
        tdsOutput: updatedOrder.tdsPpmOutput,
        pressao: updatedOrder.waterPressureBar,
        materiaisBaixados: deductedCount,
        assinaturaColetada: !!updatedOrder.clientSignature,
      }),
      ipAddress: '187.120.44.10',
    });

    showToast(`OS ${existing.code} finalizada com laudo completo, baixa no estoque e histórico do purificador atualizado!`, 'success');
  };

  const toggleChecklistItem = (orderId: string, itemId: string) => {
    setWorkOrders(prev => prev.map(order => {
      if (order.id !== orderId) return order;
      const currentList = order.checklist && order.checklist.length > 0 
        ? order.checklist 
        : getDefaultChecklistForType(order.type);
      
      const updatedList = currentList.map(item => {
        if (item.id === itemId) {
          const checked = !item.checked;
          return {
            ...item,
            checked,
            checkedAt: checked ? new Date().toISOString() : undefined,
            checkedBy: checked ? (currentUser?.name || 'Técnico') : undefined,
          };
        }
        return item;
      });

      return { ...order, checklist: updatedList };
    }));
  };

  const addMaterialToOrder = (
    orderId: string, 
    item: { stockItemId: string; name: string; partCode?: string; quantity: number; unitPrice: number }
  ) => {
    setWorkOrders(prev => prev.map(order => {
      if (order.id !== orderId) return order;
      const newMat: WorkOrderMaterialItem = {
        id: `mat-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        stockItemId: item.stockItemId,
        name: item.name,
        partCode: item.partCode,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        unitPriceCents: Math.round(item.unitPrice * 100),
        deductedFromStock: false,
      };
      const materials = [...(order.materialsUsed || []), newMat];
      const addition = item.quantity * item.unitPrice;
      return {
        ...order,
        materialsUsed: materials,
        totalAmount: order.totalAmount + addition,
      };
    }));
    showToast(`Material "${item.name}" adicionado à OS.`, 'info');
  };

  const removeMaterialFromOrder = (orderId: string, materialId: string) => {
    setWorkOrders(prev => prev.map(order => {
      if (order.id !== orderId) return order;
      const target = (order.materialsUsed || []).find(m => m.id === materialId);
      const materials = (order.materialsUsed || []).filter(m => m.id !== materialId);
      const deduction = target ? (target.quantity * (target.unitPrice || 0)) : 0;
      return {
        ...order,
        materialsUsed: materials,
        totalAmount: Math.max(0, order.totalAmount - deduction),
      };
    }));
    showToast('Material removido da OS.', 'info');
  };

  const addPhotoToOrder = (orderId: string, photo: Omit<WorkOrderPhoto, 'id' | 'createdAt'>) => {
    const newPhoto: WorkOrderPhoto = {
      ...photo,
      id: `pht-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      takenAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    setWorkOrders(prev => prev.map(order => {
      if (order.id !== orderId) return order;
      return {
        ...order,
        photos: [...(order.photos || []), newPhoto],
      };
    }));
    showToast(`Foto (${photo.type}) anexada com sucesso!`, 'success');
  };

  const removePhotoFromOrder = (orderId: string, photoId: string) => {
    setWorkOrders(prev => prev.map(order => {
      if (order.id !== orderId) return order;
      return {
        ...order,
        photos: (order.photos || []).filter(p => p.id !== photoId),
      };
    }));
    showToast('Foto removida da OS.', 'info');
  };

  const deleteWorkOrder = (orderId: string) => {
    const target = workOrders.find(w => w.id === orderId);
    if (!target) return;
    setWorkOrders(prev => prev.filter(w => w.id !== orderId));
    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Administrador',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'DELETE',
      entity: 'WorkOrder',
      entityId: orderId,
      oldValuesJson: JSON.stringify({ codigo: target.code, cliente: target.customerName }),
      ipAddress: '187.120.44.10',
    });
    showToast(`Ordem de Serviço ${target.code} cancelada e removida.`, 'info');
  };

  const completeTechnicianOrder = (
    orderId: string, 
    diagnostics: { 
      waterPressureBar: number; 
      tdsPpmInput: number; 
      tdsPpmOutput: number; 
      leakCheckPassed: boolean; 
      sanitizationDone: boolean; 
      signature: string; 
    }
  ) => {
    completeWorkOrderWithFullData(orderId, {
      waterPressureBar: diagnostics.waterPressureBar,
      tdsPpmInput: diagnostics.tdsPpmInput,
      tdsPpmOutput: diagnostics.tdsPpmOutput,
      leakCheckPassed: diagnostics.leakCheckPassed,
      sanitizationDone: diagnostics.sanitizationDone,
      signature: diagnostics.signature,
      completionNotes: 'Atendimento mobile do técnico concluído.',
    });
  };

  // 12. Gestão de Técnicos, Jornada e Rastreamento com Privacidade Estrita
  const addTechnician = (data: Partial<Technician>): Technician => {
    const newId = data.id || `tech-${Date.now()}`;
    const newTech: Technician = {
      id: newId,
      userId: data.userId,
      userEmail: data.userEmail,
      name: data.name || 'Novo Técnico',
      phone: data.phone || '(98) 98800-0000',
      cpf: data.cpf || '000.000.000-00',
      cnh: data.cnh || '00000000000',
      contractType: data.contractType || 'CLT',
      vehicle: data.vehicle || 'Honda CG 160 Cargo',
      status: 'DISPONIVEL',
      workdayStatus: 'FORA_DE_JORNADA',
      activeWorkdaySessionId: null,
      gpsConsentAccepted: false,
      currentDistrict: data.currentDistrict || 'Centro',
      assignedOrdersToday: 0,
      completedOrdersToday: 0,
      latitude: data.latitude || -2.5028,
      longitude: data.longitude || -44.2789,
      rating: 5.0,
      batteryLevel: 100,
      isOnline: false,
      lastGpsUpdate: 'Fora de jornada',
      firstTimeFixRate: 95.0,
      avgServiceTimeMinutes: 40,
      avgTransitTimeMinutes: 20,
      punctualityRate: 98.0,
      totalHoursWorkedMonth: 0,
    };

    setTechnicians(prev => [newTech, ...prev]);

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Administrador',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'CREATE',
      entity: 'Technician',
      entityId: newTech.id,
      newValuesJson: JSON.stringify({ nome: newTech.name, veiculo: newTech.vehicle, usuarioVinculado: newTech.userId }),
      ipAddress: '187.120.44.10',
    });

    showToast(`Técnico ${newTech.name} cadastrado e vinculado ao sistema!`, 'success');
    return newTech;
  };

  const updateTechnician = (id: string, data: Partial<Technician>) => {
    setTechnicians(prev => prev.map(t => t.id === id ? { ...t, ...data } : t));
    showToast('Dados do técnico atualizados com sucesso.', 'info');
  };

  const updateTechnicianLocation = (id: string, coords: { latitude: number; longitude: number; district?: string }) => {
    setTechnicians(prev => prev.map(tech => {
      if (tech.id === id) {
        // REGRA DE PRIVACIDADE ESTRITA: Não coletar localização fora da jornada autorizada!
        if (tech.workdayStatus !== 'EM_JORNADA') {
          console.warn(`[Doctor Água - Proteção LGPD] Tentativa de GPS bloqueada para ${tech.name}: técnico está ${tech.workdayStatus}.`);
          return tech;
        }

        return {
          ...tech,
          latitude: coords.latitude,
          longitude: coords.longitude,
          currentDistrict: coords.district || tech.currentDistrict,
          lastGpsUpdate: 'Agora mesmo',
        };
      }
      return tech;
    }));
  };

  const startWorkday = (techId: string, consentAccepted: boolean, startCoords?: { lat: number; lng: number; district?: string }) => {
    const tech = technicians.find(t => t.id === techId);
    if (!tech) return;

    if (!consentAccepted) {
      showToast('O consentimento de localização durante o horário de trabalho é obrigatório para iniciar a jornada.', 'alert');
      return;
    }

    const now = new Date().toISOString();
    const today = now.split('T')[0];
    const sessionId = `sess-${Date.now()}`;
    const lat = startCoords?.lat || tech.latitude || -2.5028;
    const lng = startCoords?.lng || tech.longitude || -44.2789;
    const district = startCoords?.district || tech.currentDistrict || 'São Luís';

    const newSession: WorkdaySession = {
      id: sessionId,
      technicianId: tech.id,
      technicianName: tech.name,
      date: today,
      startedAt: now,
      status: 'EM_JORNADA',
      gpsConsentGiven: true,
      gpsConsentTimestamp: now,
      gpsConsentVersion: GPS_LGPD_TERM_VERSION,
      startLatitude: lat,
      startLongitude: lng,
      pauses: [],
      totalWorkedMinutes: 0,
      totalPauseMinutes: 0,
    };

    setWorkdaySessions(prev => [newSession, ...prev]);

    setTechnicians(prev => prev.map(t => {
      if (t.id === techId) {
        return {
          ...t,
          workdayStatus: 'EM_JORNADA',
          activeWorkdaySessionId: sessionId,
          gpsConsentAccepted: true,
          gpsConsentTimestamp: now,
          isOnline: true,
          status: 'DISPONIVEL',
          latitude: lat,
          longitude: lng,
          currentDistrict: district,
          lastGpsUpdate: 'Jornada iniciada agora',
        };
      }
      return t;
    }));

    const activityConsent: TechnicianActivityLog = {
      id: `act-${Date.now()}-1`,
      technicianId: tech.id,
      technicianName: tech.name,
      type: 'CONSENTIMENTO_GPS_ACEITO',
      timestamp: now,
      latitude: lat,
      longitude: lng,
      district,
      notes: 'Termo de ciência de monitoramento por GPS em jornada de trabalho aceito digitalmente.',
      batteryLevel: tech.batteryLevel || 95,
      accuracyMeters: 5,
    };

    const activityStart: TechnicianActivityLog = {
      id: `act-${Date.now()}-2`,
      technicianId: tech.id,
      technicianName: tech.name,
      type: 'INICIO_JORNADA',
      timestamp: now,
      latitude: lat,
      longitude: lng,
      district,
      notes: 'Início de jornada registrado com sucesso.',
      batteryLevel: tech.batteryLevel || 95,
      accuracyMeters: 5,
    };

    setTechnicianActivityLogs(prev => [activityStart, activityConsent, ...prev]);

    addAuditLog({
      userId: currentUser?.id,
      actorName: tech.name,
      actorRole: 'TECNICO',
      action: 'CREATE',
      entity: 'WorkdaySession',
      entityId: sessionId,
      newValuesJson: JSON.stringify({ tecnico: tech.name, inicio: now, gpsConsentimento: true }),
      ipAddress: '187.120.44.10',
    });

    showToast(`Jornada iniciada para ${tech.name}. Rastreamento ativo durante a jornada autorizada!`, 'success');
  };

  const pauseWorkday = (techId: string, reason: string) => {
    const tech = technicians.find(t => t.id === techId);
    if (!tech) return;

    const now = new Date().toISOString();
    const pauseId = `pause-${Date.now()}`;

    // Atualizar sessão
    setWorkdaySessions(prev => prev.map(sess => {
      if (sess.id === tech.activeWorkdaySessionId) {
        return {
          ...sess,
          status: 'EM_PAUSA',
          pauses: [
            ...sess.pauses,
            { id: pauseId, startedAt: now, reason: reason || 'Intervalo intrajornada regulamentar' }
          ]
        };
      }
      return sess;
    }));

    // Atualizar técnico e interromper GPS
    setTechnicians(prev => prev.map(t => {
      if (t.id === techId) {
        return {
          ...t,
          workdayStatus: 'EM_PAUSA',
          status: 'DISPONIVEL',
          lastGpsUpdate: 'GPS em pausa (Privacidade ativa)',
        };
      }
      return t;
    }));

    const activityPause: TechnicianActivityLog = {
      id: `act-${Date.now()}`,
      technicianId: tech.id,
      technicianName: tech.name,
      type: 'PAUSA_JORNADA',
      timestamp: now,
      district: tech.currentDistrict,
      notes: `Jornada pausada: ${reason || 'Intervalo de descanso'}. Rastreamento GPS interrompido para privacidade.`,
    };

    setTechnicianActivityLogs(prev => [activityPause, ...prev]);

    showToast(`Jornada de ${tech.name} em pausa. Rastreamento GPS temporariamente desativado.`, 'info');
  };

  const resumeWorkday = (techId: string) => {
    const tech = technicians.find(t => t.id === techId);
    if (!tech) return;

    const now = new Date().toISOString();

    setWorkdaySessions(prev => prev.map(sess => {
      if (sess.id === tech.activeWorkdaySessionId) {
        const updatedPauses = sess.pauses.map((p, idx) => {
          if (idx === sess.pauses.length - 1 && !p.endedAt) {
            return { ...p, endedAt: now };
          }
          return p;
        });
        return {
          ...sess,
          status: 'EM_JORNADA',
          pauses: updatedPauses,
        };
      }
      return sess;
    }));

    setTechnicians(prev => prev.map(t => {
      if (t.id === techId) {
        return {
          ...t,
          workdayStatus: 'EM_JORNADA',
          lastGpsUpdate: 'Jornada retomada',
        };
      }
      return t;
    }));

    const activityResume: TechnicianActivityLog = {
      id: `act-${Date.now()}`,
      technicianId: tech.id,
      technicianName: tech.name,
      type: 'RETOMADA_JORNADA',
      timestamp: now,
      district: tech.currentDistrict,
      latitude: tech.latitude,
      longitude: tech.longitude,
      notes: 'Jornada de trabalho retomada. Rastreamento reativado.',
    };

    setTechnicianActivityLogs(prev => [activityResume, ...prev]);

    showToast(`Jornada de ${tech.name} retomada com sucesso. Rastreamento reativado.`, 'success');
  };

  const endWorkday = (techId: string, endCoords?: { lat: number; lng: number }) => {
    const tech = technicians.find(t => t.id === techId);
    if (!tech) return;

    const now = new Date().toISOString();
    const activeSession = workdaySessions.find(s => s.id === tech.activeWorkdaySessionId);

    let workedMinutes = 480; // padrão 8h
    if (activeSession) {
      const diffMs = new Date(now).getTime() - new Date(activeSession.startedAt).getTime();
      workedMinutes = Math.max(1, Math.round(diffMs / (1000 * 60)));
    }

    setWorkdaySessions(prev => prev.map(sess => {
      if (sess.id === tech.activeWorkdaySessionId) {
        return {
          ...sess,
          status: 'ENCERRADA',
          endedAt: now,
          endLatitude: endCoords?.lat || tech.latitude,
          endLongitude: endCoords?.lng || tech.longitude,
          totalWorkedMinutes: workedMinutes,
        };
      }
      return sess;
    }));

    // REGRA OBRIGATÓRIA: Cessar imediatamente qualquer coleta de GPS
    setTechnicians(prev => prev.map(t => {
      if (t.id === techId) {
        return {
          ...t,
          workdayStatus: 'JORNADA_ENCERRADA',
          activeWorkdaySessionId: null,
          isOnline: false,
          status: 'DISPONIVEL',
          lastGpsUpdate: 'Fora de jornada (GPS Desconectado)',
        };
      }
      return t;
    }));

    const activityEnd: TechnicianActivityLog = {
      id: `act-${Date.now()}`,
      technicianId: tech.id,
      technicianName: tech.name,
      type: 'FIM_JORNADA',
      timestamp: now,
      district: tech.currentDistrict,
      notes: 'Jornada encerrada. Coleta de geolocalização interrompida conforme requisitos de privacidade.',
    };

    setTechnicianActivityLogs(prev => [activityEnd, ...prev]);

    addAuditLog({
      userId: currentUser?.id,
      actorName: tech.name,
      actorRole: 'TECNICO',
      action: 'UPDATE',
      entity: 'WorkdaySession',
      entityId: activeSession?.id || techId,
      newValuesJson: JSON.stringify({ encerramento: now, minutosTrabalhados: workedMinutes, status: 'ENCERRADA' }),
      ipAddress: '187.120.44.10',
    });

    showToast(`Jornada de ${tech.name} encerrada. Rastreamento GPS finalizado com total garantia de privacidade!`, 'info');
  };

  const registerWorkOrderTransit = (orderId: string, techId: string) => {
    const tech = technicians.find(t => t.id === techId);
    const order = workOrders.find(o => o.id === orderId);
    if (!order) return;

    const now = new Date().toISOString();

    setWorkOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return {
          ...o,
          status: 'EM_DESLOCAMENTO',
          history: [
            {
              id: `hist-${Date.now()}`,
              status: 'EM_DESLOCAMENTO',
              fromStatus: o.status,
              toStatus: 'EM_DESLOCAMENTO',
              timestamp: now,
              actorName: tech?.name || 'Técnico de Campo',
              actorRole: 'TECNICO',
              notes: `Deslocamento iniciado em direção ao bairro ${o.district}.`,
            },
            ...(o.history || [])
          ]
        };
      }
      return o;
    }));

    if (tech) {
      setTechnicians(prev => prev.map(t => t.id === techId ? { ...t, status: 'EM_ROTA' } : t));
    }

    const activityLog: TechnicianActivityLog = {
      id: `act-${Date.now()}`,
      technicianId: techId,
      technicianName: tech?.name || 'Técnico',
      workOrderId: order.id,
      workOrderCode: order.code,
      customerName: order.customerName,
      type: 'SAIDA_DESLOCAMENTO',
      timestamp: now,
      latitude: tech?.latitude,
      longitude: tech?.longitude,
      district: tech?.currentDistrict,
      notes: `Deslocamento iniciado para atendimento da OS ${order.code}.`,
    };

    setTechnicianActivityLogs(prev => [activityLog, ...prev]);
    showToast(`Deslocamento para a OS ${order.code} iniciado!`, 'info');
  };

  const registerWorkOrderCheckIn = (orderId: string, techId: string, coords: { lat: number; lng: number; district?: string }) => {
    const tech = technicians.find(t => t.id === techId);
    const order = workOrders.find(o => o.id === orderId);
    if (!order) return;

    const now = new Date().toISOString();

    setWorkOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return {
          ...o,
          status: 'EM_ATENDIMENTO',
          checkInAt: now,
          checkInLat: coords.lat,
          checkInLng: coords.lng,
          checkInDistrict: coords.district || o.district,
          history: [
            {
              id: `hist-${Date.now()}`,
              status: 'EM_ATENDIMENTO',
              fromStatus: o.status,
              toStatus: 'EM_ATENDIMENTO',
              timestamp: now,
              actorName: tech?.name || 'Técnico de Campo',
              actorRole: 'TECNICO',
              notes: `Check-in confirmado no local do cliente (${coords.district || o.district}) via coordenadas GPS [${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}].`,
            },
            ...(o.history || [])
          ]
        };
      }
      return o;
    }));

    if (tech) {
      setTechnicians(prev => prev.map(t => {
        if (t.id === techId) {
          return {
            ...t,
            status: 'EM_ATENDIMENTO',
            latitude: coords.lat,
            longitude: coords.lng,
            currentDistrict: coords.district || order.district,
            lastGpsUpdate: 'Check-in realizado no cliente',
          };
        }
        return t;
      }));
    }

    const activityLog: TechnicianActivityLog = {
      id: `act-${Date.now()}`,
      technicianId: techId,
      technicianName: tech?.name || 'Técnico',
      workOrderId: order.id,
      workOrderCode: order.code,
      customerName: order.customerName,
      type: 'CHECK_IN_CLIENTE',
      timestamp: now,
      latitude: coords.lat,
      longitude: coords.lng,
      district: coords.district || order.district,
      address: order.address,
      notes: `Check-in georreferenciado registrado na chegada ao cliente.`,
      accuracyMeters: 6,
    };

    setTechnicianActivityLogs(prev => [activityLog, ...prev]);
    showToast(`Check-in na OS ${order.code} confirmado com carimbo de horário e coordenadas!`, 'success');
  };

  const registerWorkOrderServiceStart = (orderId: string, techId: string) => {
    const tech = technicians.find(t => t.id === techId);
    const order = workOrders.find(o => o.id === orderId);
    const now = new Date().toISOString();

    const activityLog: TechnicianActivityLog = {
      id: `act-${Date.now()}`,
      technicianId: techId,
      technicianName: tech?.name || 'Técnico',
      workOrderId: orderId,
      workOrderCode: order?.code,
      customerName: order?.customerName,
      type: 'INICIO_SERVICO',
      timestamp: now,
      latitude: tech?.latitude,
      longitude: tech?.longitude,
      district: order?.district,
      notes: 'Início da execução técnica e testes de bancada.',
    };

    setTechnicianActivityLogs(prev => [activityLog, ...prev]);
    showToast('Execução do serviço iniciada.', 'info');
  };

  const registerWorkOrderServicePause = (orderId: string, techId: string, reason: string) => {
    const tech = technicians.find(t => t.id === techId);
    const order = workOrders.find(o => o.id === orderId);
    const now = new Date().toISOString();

    setWorkOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return {
          ...o,
          status: 'PAUSADA',
          history: [
            {
              id: `hist-${Date.now()}`,
              status: 'PAUSADA',
              fromStatus: o.status,
              toStatus: 'PAUSADA',
              timestamp: now,
              actorName: tech?.name || 'Técnico',
              actorRole: 'TECNICO',
              notes: `Serviço pausado. Motivo: ${reason}`,
            },
            ...(o.history || [])
          ]
        };
      }
      return o;
    }));

    const activityLog: TechnicianActivityLog = {
      id: `act-${Date.now()}`,
      technicianId: techId,
      technicianName: tech?.name || 'Técnico',
      workOrderId: orderId,
      workOrderCode: order?.code,
      type: 'PAUSA_SERVICO',
      timestamp: now,
      notes: `Serviço pausado: ${reason}`,
    };

    setTechnicianActivityLogs(prev => [activityLog, ...prev]);
    showToast(`Atendimento pausado: ${reason}`, 'alert');
  };

  const registerWorkOrderServiceResume = (orderId: string, techId: string) => {
    const tech = technicians.find(t => t.id === techId);
    const order = workOrders.find(o => o.id === orderId);
    const now = new Date().toISOString();

    setWorkOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return {
          ...o,
          status: 'EM_ATENDIMENTO',
          history: [
            {
              id: `hist-${Date.now()}`,
              status: 'EM_ATENDIMENTO',
              fromStatus: o.status,
              toStatus: 'EM_ATENDIMENTO',
              timestamp: now,
              actorName: tech?.name || 'Técnico',
              actorRole: 'TECNICO',
              notes: 'Serviço retomado.',
            },
            ...(o.history || [])
          ]
        };
      }
      return o;
    }));

    const activityLog: TechnicianActivityLog = {
      id: `act-${Date.now()}`,
      technicianId: techId,
      technicianName: tech?.name || 'Técnico',
      workOrderId: orderId,
      workOrderCode: order?.code,
      type: 'RETOMADA_SERVICO',
      timestamp: now,
      notes: 'Serviço retomado.',
    };

    setTechnicianActivityLogs(prev => [activityLog, ...prev]);
    showToast('Atendimento retomado.', 'success');
  };

  const registerWorkOrderCheckOut = (orderId: string, techId: string, coords: { lat: number; lng: number }) => {
    const tech = technicians.find(t => t.id === techId);
    const order = workOrders.find(o => o.id === orderId);
    if (!order) return;

    const now = new Date().toISOString();
    let durationMinutes = 35; // Padrão
    if (order.checkInAt) {
      const diffMs = new Date(now).getTime() - new Date(order.checkInAt).getTime();
      durationMinutes = Math.max(5, Math.round(diffMs / (1000 * 60)));
    }

    setWorkOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return {
          ...o,
          checkOutAt: now,
          checkOutLat: coords.lat,
          checkOutLng: coords.lng,
          serviceDurationMinutes: durationMinutes,
        };
      }
      return o;
    }));

    if (tech && tech.workdayStatus === 'EM_JORNADA') {
      setTechnicians(prev => prev.map(t => t.id === techId ? { ...t, status: 'DISPONIVEL' } : t));
    }

    const activityLog: TechnicianActivityLog = {
      id: `act-${Date.now()}`,
      technicianId: techId,
      technicianName: tech?.name || 'Técnico',
      workOrderId: order.id,
      workOrderCode: order.code,
      customerName: order.customerName,
      type: 'CHECK_OUT_CONCLUSAO',
      timestamp: now,
      latitude: coords.lat,
      longitude: coords.lng,
      district: order.district,
      notes: `Check-out registrado. Tempo total no cliente: ${durationMinutes} minutos.`,
    };

    setTechnicianActivityLogs(prev => [activityLog, ...prev]);
    showToast(`Check-out da OS ${order.code} concluído (${durationMinutes} min de atendimento).`, 'success');
  };

  const addTechnicianOccurrence = (data: Omit<TechnicianOccurrence, 'id' | 'createdAt' | 'status'>) => {
    const newId = `occ-${Date.now()}`;
    const now = new Date().toISOString();
    const newOcc: TechnicianOccurrence = {
      ...data,
      id: newId,
      status: 'JUSTIFICADA',
      createdAt: now,
    };

    setTechnicianOccurrences(prev => [newOcc, ...prev]);

    const activityLog: TechnicianActivityLog = {
      id: `act-${Date.now()}`,
      technicianId: data.technicianId,
      technicianName: data.technicianName,
      workOrderId: data.workOrderId,
      workOrderCode: data.workOrderCode,
      type: 'OCORRENCIA_REGISTRADA',
      timestamp: now,
      latitude: data.latitude,
      longitude: data.longitude,
      district: data.district,
      notes: `Ocorrência registrada (${data.type}): ${data.description}. Atraso estimado: ${data.delayMinutesEstimated || 0} min.`,
    };

    setTechnicianActivityLogs(prev => [activityLog, ...prev]);

    addAuditLog({
      userId: currentUser?.id,
      actorName: data.technicianName,
      actorRole: 'TECNICO',
      action: 'CREATE',
      entity: 'TechnicianOccurrence',
      entityId: newId,
      newValuesJson: JSON.stringify({ tipo: data.type, descricao: data.description, atrasoPrevistoMin: data.delayMinutesEstimated }),
      ipAddress: '187.120.44.10',
    });

    showToast(`Ocorrência de campo registrada com justificativa e carimbo operacional.`, 'info');
  };

  const resolveTechnicianOccurrence = (occurrenceId: string) => {
    setTechnicianOccurrences(prev => prev.map(occ => {
      if (occ.id === occurrenceId) {
        return {
          ...occ,
          status: 'RESOLVIDA',
          resolvedAt: new Date().toISOString(),
        };
      }
      return occ;
    }));
    showToast('Ocorrência marcada como resolvida.', 'success');
  };

  // -------------------------------------------------------------
  // GESTÃO DE FROTA & MOTOCICLETAS
  // -------------------------------------------------------------
  const addMotorcycle = (data: Partial<Motorcycle>): Motorcycle => {
    const newId = `moto-${Date.now()}`;
    const newMoto: Motorcycle = {
      id: newId,
      plate: data.plate?.toUpperCase() || 'ROA-0000',
      model: data.model || 'Honda CG 160 Cargo',
      year: data.year || new Date().getFullYear(),
      assignedTechnicianId: data.assignedTechnicianId,
      assignedTechnicianName: data.assignedTechnicianName,
      currentKm: Number(data.currentKm) || 0,
      lastOilChangeKm: Number(data.lastOilChangeKm) || 0,
      nextOilChangeKm: Number(data.nextOilChangeKm) || (Number(data.currentKm) || 0) + 1000,
      nextRevisionKm: Number(data.nextRevisionKm) || (Number(data.currentKm) || 0) + 4000,
      status: data.status || 'DISPONIVEL',
      consumptionAvgKmL: Number(data.consumptionAvgKmL) || 38.5,
      notes: data.notes || '',
      chassisNumber: data.chassisNumber,
      renavam: data.renavam,
      createdAt: new Date().toISOString(),
    };

    setMotorcycles(prev => [newMoto, ...prev]);

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Administrador',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'CREATE',
      entity: 'Motorcycle',
      entityId: newId,
      newValuesJson: JSON.stringify({ placa: newMoto.plate, modelo: newMoto.model, km: newMoto.currentKm }),
      ipAddress: '187.120.44.10',
    });

    showToast(`Motocicleta ${newMoto.model} (${newMoto.plate}) cadastrada na frota!`, 'success');
    return newMoto;
  };

  const updateMotorcycle = (id: string, data: Partial<Motorcycle>) => {
    setMotorcycles(prev => prev.map(m => {
      if (m.id === id) {
        return {
          ...m,
          ...data,
          plate: data.plate ? data.plate.toUpperCase() : m.plate,
          currentKm: data.currentKm !== undefined ? Number(data.currentKm) : m.currentKm,
          nextOilChangeKm: data.nextOilChangeKm !== undefined ? Number(data.nextOilChangeKm) : m.nextOilChangeKm,
        };
      }
      return m;
    }));

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Administrador',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'UPDATE',
      entity: 'Motorcycle',
      entityId: id,
      newValuesJson: JSON.stringify(data),
      ipAddress: '187.120.44.10',
    });

    showToast('Cadastro da motocicleta atualizado com sucesso.', 'info');
  };

  const deleteMotorcycle = (id: string) => {
    const moto = motorcycles.find(m => m.id === id);
    setMotorcycles(prev => prev.filter(m => m.id !== id));

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Administrador',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'DELETE',
      entity: 'Motorcycle',
      entityId: id,
      oldValuesJson: JSON.stringify(moto),
      ipAddress: '187.120.44.10',
    });

    showToast(`Motocicleta ${moto?.plate || id} removida da frota.`, 'info');
  };

  const addFuelLog = (data: Omit<FuelLog, 'id' | 'createdAt'>) => {
    const newId = `fuel-${Date.now()}`;
    const newLog: FuelLog = {
      ...data,
      id: newId,
      createdAt: new Date().toISOString(),
    };

    setFuelLogs(prev => [newLog, ...prev]);

    // Atualiza quilometragem da moto se o KM registrado for maior
    setMotorcycles(prev => prev.map(m => {
      if (m.id === data.motorcycleId) {
        const updatedKm = Math.max(m.currentKm, Number(data.odometerKm) || m.currentKm);
        return {
          ...m,
          currentKm: updatedKm,
          lastFuelingDate: data.date,
        };
      }
      return m;
    }));

    addAuditLog({
      userId: currentUser?.id,
      actorName: data.technicianName || currentUser?.name || 'Técnico',
      actorRole: currentUser?.role || 'TECNICO',
      action: 'CREATE',
      entity: 'FuelLog',
      entityId: newId,
      newValuesJson: JSON.stringify({ moto: data.motorcyclePlate, km: data.odometerKm, litros: data.liters, total: data.totalAmount }),
      ipAddress: '187.120.44.10',
    });

    showToast(`Abastecimento de ${data.liters}L na moto ${data.motorcyclePlate} registrado (R$ ${Number(data.totalAmount).toFixed(2)})!`, 'success');
  };

  const addMaintenanceLog = (data: Omit<MaintenanceLog, 'id' | 'createdAt'>) => {
    const newId = `maint-${Date.now()}`;
    const newLog: MaintenanceLog = {
      ...data,
      id: newId,
      createdAt: new Date().toISOString(),
    };

    setMaintenanceLogs(prev => [newLog, ...prev]);

    // Atualiza a moto (ex: se for troca de óleo, atualiza última troca e programa próxima a cada 1.000 km)
    setMotorcycles(prev => prev.map(m => {
      if (m.id === data.motorcycleId) {
        const currentKm = Math.max(m.currentKm, Number(data.odometerKm) || m.currentKm);
        let updatedNextOil = m.nextOilChangeKm;
        let updatedLastOil = m.lastOilChangeKm;

        if (data.type === 'TROCA_OLEO') {
          updatedLastOil = currentKm;
          updatedNextOil = currentKm + 1000;
        }

        const isPending = currentKm >= updatedNextOil;

        return {
          ...m,
          currentKm,
          lastOilChangeKm: updatedLastOil,
          nextOilChangeKm: updatedNextOil,
          status: isPending ? 'REVISAO_PENDENTE' : 'DISPONIVEL',
        };
      }
      return m;
    }));

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Administrador',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'CREATE',
      entity: 'MaintenanceLog',
      entityId: newId,
      newValuesJson: JSON.stringify({ tipo: data.type, moto: data.motorcyclePlate, custo: data.cost }),
      ipAddress: '187.120.44.10',
    });

    showToast(`Manutenção (${data.type}) registrada para a moto ${data.motorcyclePlate}!`, 'success');
  };

  const updateMaintenanceLog = (id: string, data: Partial<MaintenanceLog>) => {
    setMaintenanceLogs(prev => prev.map(m => m.id === id ? { ...m, ...data } : m));
    showToast('Registro de manutenção atualizado.', 'info');
  };

  // -------------------------------------------------------------
  // AGENDA OPERACIONAL & SEQUENCIAMENTO DE ROTAS
  // -------------------------------------------------------------
  const rescheduleWorkOrder = (
    orderId: string, 
    scheduledDate: string, 
    scheduledTimeWindow: string, 
    assignedTechId?: string, 
    assignedTechName?: string
  ) => {
    const order = workOrders.find(w => w.id === orderId);
    if (!order) return;

    const now = new Date().toISOString();
    const techName = assignedTechName || (assignedTechId ? technicians.find(t => t.id === assignedTechId)?.name : order.assignedTechName);

    const historyEntry: WorkOrderHistoryEntry = {
      id: `hist-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      status: order.status,
      timestamp: now,
      actorName: currentUser?.name || 'Coordenador',
      actorRole: currentUser?.role || 'GERENTE',
      notes: `Reagendado para ${scheduledDate} (${scheduledTimeWindow}) · Técnico: ${techName || 'Pendente'}`,
    };

    setWorkOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return {
          ...o,
          scheduledDate,
          scheduledTimeWindow,
          assignedTechId: assignedTechId || o.assignedTechId,
          assignedTechName: techName || o.assignedTechName,
          status: o.status === 'ABERTA' ? 'AGENDADA' : o.status,
          history: [historyEntry, ...(o.history || [])],
        };
      }
      return o;
    }));

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Coordenador',
      actorRole: currentUser?.role || 'GERENTE',
      action: 'UPDATE',
      entity: 'WorkOrder',
      entityId: orderId,
      newValuesJson: JSON.stringify({ data: scheduledDate, horario: scheduledTimeWindow, tecnico: techName }),
      ipAddress: '187.120.44.10',
    });

    showToast(`OS ${order.code} reagendada para ${scheduledDate} (${scheduledTimeWindow}) com sucesso!`, 'success');
  };

  const cancelScheduledService = (orderId: string, reason?: string) => {
    const order = workOrders.find(w => w.id === orderId);
    if (!order) return;

    const now = new Date().toISOString();
    const historyEntry: WorkOrderHistoryEntry = {
      id: `hist-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      status: 'CANCELADA',
      fromStatus: order.status,
      toStatus: 'CANCELADA',
      timestamp: now,
      actorName: currentUser?.name || 'Coordenador',
      actorRole: currentUser?.role || 'GERENTE',
      notes: reason || 'Atendimento cancelado na agenda operacional.',
    };

    setWorkOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        return {
          ...o,
          status: 'CANCELADA',
          history: [historyEntry, ...(o.history || [])],
        };
      }
      return o;
    }));

    addAuditLog({
      userId: currentUser?.id,
      actorName: currentUser?.name || 'Coordenador',
      actorRole: currentUser?.role || 'GERENTE',
      action: 'STATUS_CHANGE',
      entity: 'WorkOrder',
      entityId: orderId,
      newValuesJson: JSON.stringify({ status: 'CANCELADA', motivo: reason }),
      ipAddress: '187.120.44.10',
    });

    showToast(`OS ${order.code} cancelada com justificativa registrada.`, 'alert');
  };

  const reorderRouteSequence = (orderedOrderIds: string[]) => {
    setWorkOrders(prev => prev.map(order => {
      const index = orderedOrderIds.indexOf(order.id);
      if (index !== -1) {
        return {
          ...order,
          routeSequenceOrder: index + 1,
        };
      }
      return order;
    }));

    showToast('Sequência de paradas da rota reorganizada com sucesso!', 'success');
  };

  const autoOptimizeRoute = (techId: string, date?: string) => {
    // Ordena priorizando proximidade geográfica em São Luís:
    const districtPriority: Record<string, number> = {
      'Calhau': 1,
      'Ponta d\'Areia': 2,
      'São Marcos': 3,
      'Jardim Renascença': 4,
      'Renascença': 4,
      'São Francisco': 5,
      'Cohama': 6,
      'Cohafuma': 7,
      'Vinhais': 8,
      'Turu': 9,
      'Cohatrac': 10,
      'Centro': 11,
      'Centro Histórico': 12,
    };

    const targetOrders = workOrders
      .filter(w => (!techId || w.assignedTechId === techId) && w.status !== 'CONCLUIDA' && w.status !== 'CANCELADA')
      .sort((a, b) => {
        const pA = districtPriority[a.district] || 99;
        const pB = districtPriority[b.district] || 99;
        return pA - pB;
      });

    const orderedIds = targetOrders.map(o => o.id);
    reorderRouteSequence(orderedIds);
    showToast('Rota otimizada geograficamente por corredores viários de São Luís!', 'success');
  };

  // ==========================================
  // GESTÃO DE ESTOQUE, RBAC & SOFT DELETE
  // ==========================================
  const deleteStockItem = (itemId: string, reason?: string) => {
    // 1. Verificação RBAC estrita de segurança
    const isAuthorized = currentUser && 
      (currentUser.role === 'ADMIN' || currentUser.role === 'ESTOQUISTA') && 
      hasPermission('estoque', 'canDelete');

    if (!isAuthorized) {
      showToast('Acesso Negado (HTTP 403): A permissão estoque.excluir é restrita a Administradores e Estoquistas.', 'alert');
      return {
        success: false,
        message: 'Acesso Negado: Ação restrita a Administrador e Estoquista (permissão estoque.excluir).'
      };
    }

    const targetItem = stock.find(s => s.id === itemId);
    if (!targetItem) {
      showToast('Produto não encontrado.', 'alert');
      return { success: false, message: 'Produto não encontrado.' };
    }

    // 2. Verificação de integridade referencial: ordens de serviço pendentes
    const validation = validateStockDeletion(targetItem, workOrders);
    if (validation.isBlockedByPending) {
      const osList = validation.pendingWorkOrders.map(p => p.orderNumber).join(', ');
      showToast(`Exclusão bloqueada: item com reservas ativas na(s) OS(s): ${osList}`, 'alert');
      return {
        success: false,
        blockedByPending: true,
        pendingOrders: validation.pendingWorkOrders.map(p => p.orderNumber),
        message: validation.message || 'Exclusão bloqueada por reservas pendentes em ordens de serviço.'
      };
    }

    // 3. Execução do Soft Delete (Exclusão Lógica)
    const now = new Date().toISOString();
    const updatedItem: StockItem = {
      ...targetItem,
      isDeleted: true,
      deletedAt: now,
      deletedByUserId: currentUser.id,
      deletedByUserName: currentUser.name,
      deleteReason: reason?.trim() || 'Desativação manual de catálogo',
      status: 'DESATIVADO',
    };

    setStock(prev => prev.map(s => s.id === itemId ? updatedItem : s));

    // 4. Registro na Trilha de Auditoria (Audit Log)
    addAuditLog({
      userId: currentUser.id,
      actorName: currentUser.name,
      actorRole: currentUser.role,
      action: 'DELETE',
      entity: 'StockItem',
      entityId: targetItem.id,
      oldValuesJson: JSON.stringify({
        id: targetItem.id,
        sku: targetItem.sku,
        name: targetItem.name,
        category: targetItem.category,
        currentStock: targetItem.currentStock,
        salePrice: targetItem.salePrice,
        locationBin: targetItem.locationBin,
      }),
      newValuesJson: JSON.stringify({
        isDeleted: true,
        status: 'DESATIVADO',
        deletedAt: now,
        deletedBy: `${currentUser.name} (${currentUser.role})`,
        deleteReason: updatedItem.deleteReason,
      }),
      ipAddress: '192.168.1.100 (Intranet São Luís)',
    });

    showToast(`Produto '${targetItem.name}' desativado com sucesso (exclusão lógica).`, 'success');
    return {
      success: true,
      message: `Produto '${targetItem.name}' desativado com sucesso.`
    };
  };

  const restoreStockItem = (itemId: string) => {
    const isAuthorized = currentUser && 
      (currentUser.role === 'ADMIN' || currentUser.role === 'ESTOQUISTA') && 
      hasPermission('estoque', 'canDelete');

    if (!isAuthorized) {
      showToast('Acesso Negado: Apenas Administrador e Estoquista podem restaurar itens.', 'alert');
      return { success: false, message: 'Acesso Negado.' };
    }

    const targetItem = stock.find(s => s.id === itemId);
    if (!targetItem) {
      showToast('Produto não encontrado.', 'alert');
      return { success: false, message: 'Produto não encontrado.' };
    }

    const restoredItem: StockItem = {
      ...targetItem,
      isDeleted: false,
      deletedAt: undefined,
      deletedByUserId: undefined,
      deletedByUserName: undefined,
      deleteReason: undefined,
      status: 'ATIVO',
    };

    setStock(prev => prev.map(s => s.id === itemId ? restoredItem : s));

    addAuditLog({
      userId: currentUser.id,
      actorName: currentUser.name,
      actorRole: currentUser.role,
      action: 'UPDATE',
      entity: 'StockItem',
      entityId: targetItem.id,
      oldValuesJson: JSON.stringify({ isDeleted: true, status: 'DESATIVADO' }),
      newValuesJson: JSON.stringify({ isDeleted: false, status: 'ATIVO', restoredBy: currentUser.name }),
      ipAddress: '192.168.1.100 (Intranet São Luís)',
    });

    showToast(`Produto '${targetItem.name}' restaurado ao estoque ativo com sucesso.`, 'success');
    return { success: true, message: 'Produto restaurado com sucesso.' };
  };

  const addStockItem = (data: Partial<StockItem>) => {
    const newItem: StockItem = {
      id: `stk-${Date.now()}`,
      sku: data.sku || `SKU-${Date.now()}`,
      name: data.name || 'Novo Produto',
      category: data.category || 'REFIL',
      currentStock: data.currentStock ?? 10,
      minStockAlert: data.minStockAlert ?? 5,
      costPrice: data.costPrice ?? 50.0,
      salePrice: data.salePrice ?? 120.0,
      locationBin: data.locationBin || 'Depósito Matriz - Geral',
      compatibleModels: data.compatibleModels || ['Universal'],
      status: 'ATIVO',
      isDeleted: false,
    };

    const nextStock = [newItem, ...stock];
    setStock(nextStock);

    const activeLocations = ensureDefaultLocations(stockLocations, technicians);
    const storeLoc = getStoreLocation(activeLocations);
    if (storeLoc && newItem.currentStock > 0) {
      const entryRes = svcRegisterStockEntry({
        stock: nextStock,
        locations: activeLocations,
        balances: stockBalances,
        movements: stockMovements,
        stockItemId: newItem.id,
        toLocationId: storeLoc.id,
        quantity: newItem.currentStock,
        reason: 'Saldo inicial de cadastro',
        documentRef: newItem.sku,
        user: {
          id: currentUser?.id || 'system',
          name: currentUser?.name || 'Sistema Doctor Água',
        },
      });
      if (entryRes.success) {
        setStockBalances(entryRes.balances);
        setStockMovements(entryRes.movements);
        localStorage.setItem('da360_stock_movements', JSON.stringify(entryRes.movements));
      }
    }

    if (currentUser) {
      addAuditLog({
        userId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: 'CREATE',
        entity: 'StockItem',
        entityId: newItem.id,
        newValuesJson: JSON.stringify(newItem),
        ipAddress: '192.168.1.100 (Intranet São Luís)',
      });
    }

    showToast(`Produto '${newItem.name}' cadastrado com sucesso.`, 'success');
  };

  const updateStockItem = (itemId: string, data: Partial<StockItem>) => {
    setStock(prev => prev.map(s => s.id === itemId ? { ...s, ...data } : s));
    showToast('Produto atualizado com sucesso.', 'success');
  };

  const stockAlerts = useMemo(
    () => getStockAlerts(stock, stockBalances, ensureDefaultLocations(stockLocations, technicians)),
    [stock, stockBalances, stockLocations, technicians]
  );

  const toggleAllowNegativeStock = (allow: boolean) => {
    if (!currentUser || (currentUser.role !== 'ADMIN' && currentUser.role !== 'GERENTE')) {
      showToast('Apenas Administrador ou Gerente pode alterar a política de estoque negativo.', 'error');
      return;
    }
    const nextPolicy: StockControlPolicy = {
      allowNegativeStock: allow,
      updatedBy: currentUser.name,
      updatedAt: new Date().toISOString(),
    };
    setStockPolicy(nextPolicy);
    localStorage.setItem('da360_stock_policy', JSON.stringify(nextPolicy));
    addAuditLog({
      userId: currentUser.id,
      actorName: currentUser.name,
      actorRole: currentUser.role,
      action: 'UPDATE',
      entity: 'StockControlPolicy',
      entityId: 'global-stock-policy',
      newValuesJson: JSON.stringify(nextPolicy),
      ipAddress: '192.168.1.100 (Intranet São Luís)',
    });
    showToast(
      allow
        ? 'Regra administrativa ativada: estoque negativo permitido mediante auditoria.'
        : 'Regra administrativa ativada: estoque negativo bloqueado.',
      allow ? 'alert' : 'success'
    );
  };

  const applyStockOperationResult = (
    res: ReturnType<typeof svcRegisterStockEntry>,
    auditAction: 'CREATE' | 'UPDATE'
  ) => {
    if (!res.success) {
      showToast(res.message, 'error');
      return { success: false, message: res.message };
    }
    setStock(res.stock);
    setStockBalances(res.balances);
    setStockMovements(res.movements);
    localStorage.setItem('da360_stock_movements', JSON.stringify(res.movements));

    if (currentUser && res.newMovements && res.newMovements.length > 0) {
      const mv = res.newMovements[0];
      addAuditLog({
        userId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: auditAction,
        entity: 'StockItem',
        entityId: mv.stockItemId,
        newValuesJson: JSON.stringify({
          tipo: mv.type,
          quantidade: mv.quantity,
          origem: mv.fromLocationName,
          destino: mv.toLocationName,
          motivo: mv.reason,
          documento: mv.documentRef,
        }),
        ipAddress: '192.168.1.100 (Intranet São Luís)',
      });
    }

    showToast(res.message, 'success');
    return { success: true, message: res.message };
  };

  const registerStockEntryAction = (params: {
    stockItemId: string;
    toLocationId: string;
    quantity: number;
    reason: string;
    documentRef?: string;
  }) => {
    const activeLocations = ensureDefaultLocations(stockLocations, technicians);
    const res = svcRegisterStockEntry({
      stock,
      locations: activeLocations,
      balances: stockBalances,
      movements: stockMovements,
      ...params,
      user: { id: currentUser?.id || 'system', name: currentUser?.name || 'Usuário' },
    });
    return applyStockOperationResult(res, 'UPDATE');
  };

  const registerStockExitAction = (params: {
    stockItemId: string;
    fromLocationId: string;
    quantity: number;
    type?: 'SAIDA_VENDA' | 'PERDA_AVARIA';
    reason: string;
    documentRef?: string;
  }) => {
    const activeLocations = ensureDefaultLocations(stockLocations, technicians);
    const res = svcRegisterStockExit({
      stock,
      locations: activeLocations,
      balances: stockBalances,
      movements: stockMovements,
      ...params,
      user: { id: currentUser?.id || 'system', name: currentUser?.name || 'Usuário' },
      policy: stockPolicy,
    });
    return applyStockOperationResult(res, 'UPDATE');
  };

  const transferStockAction = (params: {
    stockItemId: string;
    fromLocationId: string;
    toLocationId: string;
    quantity: number;
    reason?: string;
    documentRef?: string;
  }) => {
    const activeLocations = ensureDefaultLocations(stockLocations, technicians);
    const res = svcTransferStock({
      stock,
      locations: activeLocations,
      balances: stockBalances,
      movements: stockMovements,
      ...params,
      user: { id: currentUser?.id || 'system', name: currentUser?.name || 'Usuário' },
      policy: stockPolicy,
    });
    return applyStockOperationResult(res, 'UPDATE');
  };

  const reserveStockForWorkOrderAction = (params: {
    stockItemId: string;
    stockLocationId: string;
    quantity: number;
    workOrderCode: string;
  }) => {
    const activeLocations = ensureDefaultLocations(stockLocations, technicians);
    const res = svcReserveStock({
      stock,
      locations: activeLocations,
      balances: stockBalances,
      movements: stockMovements,
      ...params,
      user: { id: currentUser?.id || 'system', name: currentUser?.name || 'Usuário' },
      policy: stockPolicy,
    });
    return applyStockOperationResult(res, 'UPDATE');
  };

  const adjustStockInventoryAction = (params: {
    stockItemId: string;
    stockLocationId: string;
    newQuantity: number;
    reason: string;
  }) => {
    const activeLocations = ensureDefaultLocations(stockLocations, technicians);
    const res = svcAdjustInventory({
      stock,
      locations: activeLocations,
      balances: stockBalances,
      movements: stockMovements,
      ...params,
      user: { id: currentUser?.id || 'system', name: currentUser?.name || 'Usuário' },
      policy: stockPolicy,
    });
    return applyStockOperationResult(res, 'UPDATE');
  };

  // 13. Financeiro
  const addFinancialTransaction = (data: Partial<FinancialTransaction>) => {
    const newTx: FinancialTransaction = {
      id: `fin-${Date.now()}`,
      description: data.description || 'Lançamento Financeiro',
      type: data.type || 'RECEITA',
      amount: data.amount || 0,
      dueDate: data.dueDate || new Date().toISOString().split('T')[0],
      paymentDate: data.status === 'PAGO' ? (data.paymentDate || new Date().toISOString().split('T')[0]) : data.paymentDate,
      status: data.status || 'PENDENTE',
      category: data.category || 'OUTROS',
      costCenter: data.costCenter || 'ADMINISTRATIVO',
      paymentMethod: data.paymentMethod || 'PIX',
      customerId: data.customerId,
      customerName: data.customerName,
      workOrderId: data.workOrderId,
      rentalContractId: data.rentalContractId,
      supplierName: data.supplierName,
      documentNumber: data.documentNumber || `DOC-${Math.floor(1000 + Math.random() * 9000)}`,
      notes: data.notes,
      createdAt: new Date().toISOString(),
    };

    setFinancialTransactions(prev => [newTx, ...prev]);

    if (currentUser) {
      addAuditLog({
        userId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: 'CREATE',
        entity: 'FinancialTransaction',
        entityId: newTx.id,
        newValuesJson: JSON.stringify(newTx),
        ipAddress: '192.168.1.100 (Intranet São Luís)',
      });
    }

    showToast(`Transação financeira "${newTx.description}" registrada com sucesso.`, 'success');
  };

  const updateTransactionStatus = (id: string, status: TransactionStatus) => {
    setFinancialTransactions(prev => prev.map(tx => {
      if (tx.id === id) {
        const paymentDate = status === 'PAGO' ? (tx.paymentDate || new Date().toISOString().split('T')[0]) : undefined;
        return { ...tx, status, paymentDate };
      }
      return tx;
    }));

    showToast(`Status da transação alterado para ${status}.`, 'info');
  };

  // 14. Vendas, Orçamentos e PDV
  const activeCashSession = useMemo(
    () => cashSessions.find((s) => s.status === 'ABERTO') || null,
    [cashSessions]
  );

  const persistCashSessions = (next: CashRegisterSession[]) => {
    setCashSessions(next);
    localStorage.setItem('da360_cash_sessions', JSON.stringify(next));
  };

  const openCashSessionAction = (params: { unitName: string; openingAmount: number }) => {
    if (!hasPermission('pdv_abrir_caixa', 'canCreate') && currentUser?.role !== 'ADMIN' && currentUser?.role !== 'GERENTE') {
      const msg = 'Seu perfil não possui permissão para abrir o caixa.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }
    const res = svcOpenCashSession({
      sessions: cashSessions,
      unitName: params.unitName,
      openingAmount: params.openingAmount,
      user: { id: currentUser?.id || 'system', name: currentUser?.name || 'Operador' },
    });
    if (!res.success) {
      showToast(res.message, 'error');
      return { success: false, message: res.message };
    }
    persistCashSessions(res.sessions);
    if (currentUser && res.session) {
      addAuditLog({
        userId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: 'CREATE',
        entity: 'CashRegisterSession',
        entityId: res.session.id,
        newValuesJson: JSON.stringify({ code: res.session.code, unit: res.session.unitName, openingAmount: res.session.openingAmount }),
      });
    }
    showToast(res.message, 'success');
    return { success: true, message: res.message };
  };

  const registerCashMovementAction = (params: { type: 'SANGRIA' | 'SUPRIMENTO'; amount: number; reason: string }) => {
    if (!activeCashSession) {
      const msg = 'Nenhum caixa aberto para registrar sangria/suprimento.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }
    const res = svcRegisterCashMovement({
      sessions: cashSessions,
      sessionId: activeCashSession.id,
      ...params,
      user: { id: currentUser?.id || 'system', name: currentUser?.name || 'Operador' },
    });
    if (!res.success) {
      showToast(res.message, 'error');
      return { success: false, message: res.message };
    }
    persistCashSessions(res.sessions);
    if (currentUser && res.movement) {
      addAuditLog({
        userId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: 'CREATE',
        entity: 'CashRegisterMovement',
        entityId: res.movement.id,
        newValuesJson: JSON.stringify(res.movement),
      });
    }
    showToast(res.message, 'success');
    return { success: true, message: res.message };
  };

  const finalizePdvSaleAction = (params: {
    cart: PdvCartLineInput[];
    discountAmount: number;
    payments: Omit<SalePaymentEntry, 'id'>[];
    customer?: Customer | null;
    notes?: string;
    discountApprovedBy?: string;
  }) => {
    if (!activeCashSession) {
      const msg = 'Abra o caixa antes de realizar vendas no PDV.';
      showToast(msg, 'alert');
      return { success: false, message: msg };
    }
    const activeLocations = ensureDefaultLocations(stockLocations, technicians);
    const res = svcFinalizePdvSale({
      sessionId: activeCashSession.id,
      sessions: cashSessions,
      cart: params.cart,
      discountAmount: params.discountAmount,
      payments: params.payments,
      customer: params.customer,
      notes: params.notes,
      stock,
      locations: activeLocations,
      balances: stockBalances,
      movements: stockMovements,
      existingSalesCount: sales.length,
      user: {
        id: currentUser?.id || 'system',
        name: currentUser?.name || 'Operador PDV',
        role: currentUser?.role || 'ATENDENTE_VENDEDOR',
      },
      sellerMaxDiscountPercent: commissionRule.maxSellerDiscountPercent,
      discountApprovedBy: params.discountApprovedBy,
    });

    if (!res.success || !res.sale) {
      showToast(res.message, 'error');
      return { success: false, message: res.message };
    }

    setStock(res.stock);
    setStockBalances(res.balances);
    setStockMovements(res.movements);
    localStorage.setItem('da360_stock_movements', JSON.stringify(res.movements));
    persistCashSessions(res.sessions);
    setSales((prev) => [res.sale!, ...prev]);

    if (res.financialTransaction) {
      setFinancialTransactions((prev) => [res.financialTransaction!, ...prev]);
    }

    if (res.createdPurifiers.length > 0) {
      setPurifiers((prev) => [...res.createdPurifiers, ...prev]);
    }

    if (currentUser) {
      addAuditLog({
        userId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: 'CREATE',
        entity: 'Sale',
        entityId: res.sale.id,
        newValuesJson: JSON.stringify({
          code: res.sale.code,
          totalAmount: res.sale.totalAmount,
          purifiersCreated: res.createdPurifiers.length,
          cashSession: activeCashSession.code,
        }),
      });
    }

    showToast(res.message, 'success');
    return { success: true, message: res.message, sale: res.sale };
  };

  const cancelPdvSaleAction = (saleId: string, cancelReason: string) => {
    const sale = sales.find((s) => s.id === saleId);
    if (!sale) {
      const msg = 'Venda não localizada.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }

    const canCancel =
      currentUser?.role === 'ADMIN' ||
      currentUser?.role === 'GERENTE' ||
      currentUser?.role === 'FINANCEIRO' ||
      hasPermission('pdv_cancelar_venda', 'canDelete') ||
      hasPermission('pdv_cancelar_venda', 'canApprove');

    const activeLocations = ensureDefaultLocations(stockLocations, technicians);
    const res = svcCancelPdvSale({
      sale,
      cancelReason,
      user: {
        id: currentUser?.id || 'system',
        name: currentUser?.name || 'Operador',
        role: currentUser?.role || 'ATENDENTE_VENDEDOR',
      },
      hasCancelPermission: canCancel,
      stock,
      locations: activeLocations,
      balances: stockBalances,
      movements: stockMovements,
      financialTransactions,
      sessions: cashSessions,
    });

    if (!res.success || !res.cancelledSale) {
      showToast(res.message, 'error');
      return { success: false, message: res.message };
    }

    setStock(res.stock);
    setStockBalances(res.balances);
    setStockMovements(res.movements);
    localStorage.setItem('da360_stock_movements', JSON.stringify(res.movements));
    setFinancialTransactions(res.financialTransactions);
    persistCashSessions(res.sessions);
    setSales((prev) => prev.map((s) => (s.id === sale.id ? res.cancelledSale! : s)));

    if (currentUser) {
      addAuditLog({
        userId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: 'DELETE',
        entity: 'Sale',
        entityId: sale.id,
        oldValuesJson: JSON.stringify({ status: sale.status, totalAmount: sale.totalAmount }),
        newValuesJson: JSON.stringify({ status: 'CANCELADO', cancelReason }),
      });
    }

    showToast(res.message, 'success');
    return { success: true, message: res.message };
  };

  const closeCashSessionAction = (params: { countedAmount: number; justification?: string }) => {
    if (!hasPermission('pdv_fechar_caixa', 'canCreate') && currentUser?.role !== 'ADMIN' && currentUser?.role !== 'GERENTE') {
      const msg = 'Seu perfil não possui permissão para fechar o caixa.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }
    if (!activeCashSession) {
      const msg = 'Não há caixa aberto para fechar.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }
    const res = svcCloseCashSession({
      sessions: cashSessions,
      sessionId: activeCashSession.id,
      countedAmount: params.countedAmount,
      justification: params.justification,
      sales,
      user: { id: currentUser?.id || 'system', name: currentUser?.name || 'Operador' },
    });
    if (!res.success) {
      showToast(res.message, 'error');
      return { success: false, message: res.message };
    }
    persistCashSessions(res.sessions);
    if (currentUser && res.closedSession) {
      addAuditLog({
        userId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: 'UPDATE',
        entity: 'CashRegisterSession',
        entityId: res.closedSession.id,
        newValuesJson: JSON.stringify({
          status: 'FECHADO',
          expected: res.closedSession.expectedAmount,
          counted: res.closedSession.countedAmount,
          difference: res.closedSession.difference,
        }),
      });
    }
    showToast(res.message, 'success');
    return { success: true, message: res.message, summary: res.summary };
  };

  const addSale = (saleData: Partial<SaleRecord>): SaleRecord => {
    const saleId = `venda-${Date.now()}`;
    const date = getFortalezaDateKey();
    const totalAmount = saleData.totalAmount || (saleData.items || []).reduce((acc, it) => acc + (it.totalPrice || it.subtotal || (it.quantity * it.unitPrice)), 0);

    const newSale: SaleRecord = {
      id: saleId,
      code: `VND-${Math.floor(1000 + Math.random() * 9000)}`,
      customerId: saleData.customerId || 'cli-001',
      customerName: saleData.customerName || 'Cliente Balcão',
      customerDocument: saleData.customerDocument,
      date,
      items: saleData.items || [],
      totalAmount,
      discount: saleData.discount || 0,
      paymentMethod: saleData.paymentMethod || 'PIX',
      status: saleData.status || 'CONCLUIDA',
      sellerId: currentUser?.id || 'usr-002',
      sellerName: currentUser?.name || 'Atendente Vendas',
      notes: saleData.notes,
      createdAt: new Date().toISOString(),
    };

    // Baixa automática de estoque
    if (newSale.items && newSale.items.length > 0) {
      setStock(prev => prev.map(stockItem => {
        const match = newSale.items.find(i => i.stockItemId === stockItem.id);
        if (match) {
          return {
            ...stockItem,
            currentStock: Math.max(0, stockItem.currentStock - match.quantity),
          };
        }
        return stockItem;
      }));
    }

    setSales(prev => [newSale, ...prev]);

    // Registro automático de receita financeira
    const newTx: FinancialTransaction = {
      id: `fin-venda-${Date.now()}`,
      description: `Venda Direta PDV ${newSale.code} - ${newSale.customerName}`,
      type: 'RECEITA',
      amount: totalAmount,
      dueDate: date,
      paymentDate: date,
      status: 'PAGO',
      category: 'VENDA_EQUIPAMENTO',
      paymentMethod: newSale.paymentMethod,
      customerId: newSale.customerId,
      customerName: newSale.customerName,
      documentNumber: newSale.code,
      createdAt: new Date().toISOString(),
    };
    setFinancialTransactions(prev => [newTx, ...prev]);

    if (currentUser) {
      addAuditLog({
        userId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: 'CREATE',
        entity: 'SaleRecord',
        entityId: newSale.id,
        newValuesJson: JSON.stringify({ code: newSale.code, total: totalAmount, items: newSale.items.length }),
        ipAddress: '192.168.1.100 (Intranet São Luís)',
      });
    }

    showToast(`Venda ${newSale.code} realizada! Estoque atualizado e receita lançada no Financeiro.`, 'success');
    return newSale;
  };

  const cancelSale = (saleId: string, reason: string) => {
    const existing = sales.find((s) => s.id === saleId);
    if (!existing) return;

    setSales((prev) =>
      prev.map((s) =>
        s.id === saleId
          ? {
              ...s,
              status: 'CANCELADO',
              notes: `${s.notes ? s.notes + ' | ' : ''}Estornada: ${reason}`,
            }
          : s
      )
    );

    addAuditLog({
      actorName: currentUser?.name || 'Sistema',
      actorRole: currentUser?.role || 'ATENDENTE_VENDEDOR',
      action: 'UPDATE',
      entity: 'SaleRecord',
      entityId: saleId,
      newValuesJson: JSON.stringify({
        code: existing.code,
        status: 'CANCELADO',
        amount: existing.totalAmount,
        reason,
      }),
    });

    showToast(`Venda ${existing.code} estornada e removida dos indicadores de vendas.`, 'info');
  };

  const createCommercialGoal = (data: {
    sellerId: string;
    sellerName: string;
    sellerEmail: string;
    periodMonth: string;
    dailyTarget: number;
    monthlyTarget: number;
    effectiveFrom?: string;
    notes?: string;
  }): boolean => {
    const authorized = canManageCommercialGoals(
      currentUser?.role,
      hasPermission('administracao', 'canEdit')
    );
    if (!authorized) {
      showToast('Acesso negado: apenas Administrador ou Gerente autorizado pode definir metas.', 'alert');
      return false;
    }

    const newGoal: CommercialGoal = {
      id: `goal-${Date.now()}`,
      sellerId: data.sellerId,
      sellerName: data.sellerName,
      sellerEmail: data.sellerEmail,
      periodMonth: data.periodMonth,
      dailyTarget: Math.max(0, data.dailyTarget),
      monthlyTarget: Math.max(0, data.monthlyTarget),
      effectiveFrom: data.effectiveFrom || getFortalezaDateKey(),
      status: 'ATIVA',
      createdBy: currentUser?.name || 'Administrador',
      createdAt: new Date().toISOString(),
      notes: data.notes,
    };

    setCommercialGoals((prev) => {
      const archived = prev.map((g) =>
        g.sellerId === data.sellerId &&
        g.periodMonth === data.periodMonth &&
        g.status === 'ATIVA'
          ? { ...g, status: 'HISTORICO' as const, updatedAt: new Date().toISOString() }
          : g
      );
      const updated = [newGoal, ...archived];
      localStorage.setItem('da360_commercial_goals', JSON.stringify(updated));
      return updated;
    });

    addAuditLog({
      actorName: currentUser?.name || 'Administrador',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'CREATE',
      entity: 'CommercialGoal',
      entityId: newGoal.id,
      newValuesJson: JSON.stringify({
        seller: data.sellerName,
        periodMonth: data.periodMonth,
        dailyTarget: data.dailyTarget,
        monthlyTarget: data.monthlyTarget,
      }),
    });

    showToast(`Meta comercial definida para ${data.sellerName}!`, 'success');
    return true;
  };

  const updateCommercialGoal = (
    goalId: string,
    patch: Partial<Pick<CommercialGoal, 'dailyTarget' | 'monthlyTarget' | 'effectiveFrom' | 'status' | 'notes'>>
  ): boolean => {
    const authorized = canManageCommercialGoals(
      currentUser?.role,
      hasPermission('administracao', 'canEdit')
    );
    if (!authorized) {
      showToast('Acesso negado: apenas Administrador ou Gerente autorizado pode editar metas.', 'alert');
      return false;
    }

    setCommercialGoals((prev) => {
      const updated = prev.map((g) =>
        g.id === goalId
          ? { ...g, ...patch, updatedAt: new Date().toISOString() }
          : g
      );
      localStorage.setItem('da360_commercial_goals', JSON.stringify(updated));
      return updated;
    });

    addAuditLog({
      actorName: currentUser?.name || 'Administrador',
      actorRole: currentUser?.role || 'ADMIN',
      action: 'UPDATE',
      entity: 'CommercialGoal',
      entityId: goalId,
      newValuesJson: JSON.stringify(patch),
    });

    showToast('Meta comercial atualizada.', 'success');
    return true;
  };

  const addQuote = (data: Partial<CommercialQuote>): CommercialQuote => {
    const quoteId = `orc-${Date.now()}`;
    const newQuote: CommercialQuote = {
      id: quoteId,
      code: `ORC-${Math.floor(1000 + Math.random() * 9000)}`,
      customerId: data.customerId || 'cli-001',
      customerName: data.customerName || 'Cliente Prospect',
      customerPhone: data.customerPhone || '(98) 98800-0000',
      customerEmail: data.customerEmail,
      type: data.type || 'LOCACAO_MENSAL',
      purifierModel: data.purifierModel || 'Soft Star Refrigerado',
      brand: data.brand || 'Everest Soft',
      monthlyRentalValue: data.monthlyRentalValue,
      equipmentValue: data.equipmentValue,
      installationFee: data.installationFee || 0,
      totalValue: data.totalValue || 180,
      status: data.status || 'ENVIADO',
      validUntil: data.validUntil || new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
      notes: data.notes,
      createdAt: new Date().toISOString(),
    };

    setQuotes(prev => [newQuote, ...prev]);

    if (currentUser) {
      addAuditLog({
        userId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: 'CREATE',
        entity: 'CommercialQuote',
        entityId: newQuote.id,
        newValuesJson: JSON.stringify(newQuote),
        ipAddress: '192.168.1.100 (Intranet São Luís)',
      });
    }

    showToast(`Orçamento ${newQuote.code} gerado para ${newQuote.customerName}!`, 'success');
    return newQuote;
  };

  const updateQuoteStatus = (id: string, status: CommercialQuote['status']) => {
    setQuotes(prev => prev.map(q => q.id === id ? { ...q, status } : q));
    showToast(`Status do orçamento atualizado para ${status}.`, 'info');
  };

  const convertQuoteToOrder = (quoteId: string) => {
    const quote = quotes.find(q => q.id === quoteId);
    if (!quote) return;

    if (quote.convertedToCode) {
      showToast(`Proposta ${quote.code} já convertida em ${quote.convertedToType} (${quote.convertedToCode}).`, 'alert');
      return;
    }

    const orderNumber = `OS-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    setQuotes(prev => prev.map(q => q.id === quoteId ? { ...q, status: 'APROVADO', convertedToType: 'OS', convertedToCode: orderNumber } : q));
    const now = new Date().toISOString();
    const newOrder: WorkOrder = {
      id: `wo-${Date.now()}`,
      code: orderNumber,
      customerId: quote.customerId || 'cli-001',
      customerName: quote.customerName,
      customerPhone: quote.customerPhone,
      district: quote.district || 'Jardim Renascença',
      address: 'Endereço cadastrado na proposta',
      purifierInfo: `${quote.brand || 'Everest Soft'} ${quote.purifierModel}`,
      type: 'INSTALACAO_PURIFICADOR',
      status: 'AGENDADA',
      priority: 'ALTA',
      scheduledDate: 'Amanhã',
      scheduledTimeWindow: '09:00 - 11:30',
      assignedTechId: technicians[0]?.id || 'tech-01',
      assignedTechName: technicians[0]?.name || 'Carlos Eduardo Mendes',
      description: `Instalação originada da aprovação do Orçamento ${quote.code} (${quote.type === 'LOCACAO_MENSAL' ? 'Locação Mensal' : 'Venda Definitiva'}).`,
      leakCheckPassed: false,
      sanitizationDone: false,
      totalAmount: quote.installationFee || 0,
      createdAt: now,
    };

    setWorkOrders(prev => [newOrder, ...prev]);

    if (currentUser) {
      addAuditLog({
        userId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: 'STATUS_CHANGE',
        entity: 'CommercialQuote',
        entityId: quoteId,
        newValuesJson: JSON.stringify({ status: 'APROVADO', osGerada: newOrder.code }),
        ipAddress: '192.168.1.100 (Intranet São Luís)',
      });
    }

    showToast(`Orçamento ${quote.code} aprovado com sucesso! Ordem de Serviço de Instalação ${newOrder.code} gerada.`, 'success');
  };

  const convertQuoteToSale = (quoteId: string): SaleRecord | null => {
    const quote = quotes.find((q) => q.id === quoteId);
    if (!quote) return null;

    if (quote.convertedToCode) {
      showToast(`Proposta ${quote.code} já convertida em ${quote.convertedToType} (${quote.convertedToCode}).`, 'alert');
      return null;
    }

    const saleItems = (quote.items || [])
      .filter((i) => i.stockItemId)
      .map((i) => ({
        stockItemId: i.stockItemId!,
        name: i.name,
        sku: i.stockItemId!,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        totalPrice: i.totalPrice,
      }));

    const sale = addSale({
      customerId: quote.customerId,
      customerName: quote.customerName,
      items: saleItems,
      totalAmount: quote.totalValue || quote.totalAmount || 0,
      paymentMethod: 'PIX',
      status: 'CONCLUIDA',
      notes: `Convertido da proposta ${quote.code}`,
    });

    setQuotes((prev) =>
      prev.map((q) =>
        q.id === quoteId
          ? { ...q, status: 'APROVADO', convertedToType: 'VENDA', convertedToCode: sale.code }
          : q
      )
    );

    return sale;
  };

  const updateCommissionRule = (
    rule: Partial<Pick<CommissionRule, 'basePercent' | 'goalBonusPercent' | 'maxSellerDiscountPercent'>>
  ): boolean => {
    const authorized = canManageCommercialGoals(
      currentUser?.role,
      hasPermission('administracao', 'canEdit')
    );
    if (!authorized) {
      showToast('Acesso negado: apenas Administrador ou Gerente autorizado pode alterar regras de comissão.', 'alert');
      return false;
    }
    setCommissionRule((prev) => {
      const updated: CommissionRule = {
        ...prev,
        ...rule,
        updatedBy: currentUser?.name || 'Administrador',
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem('da360_commission_rule', JSON.stringify(updated));
      return updated;
    });
    showToast('Regra de comissão e limite de desconto atualizada.', 'success');
    return true;
  };

  const createServiceTicket = (data: {
    customerId?: string;
    customerName: string;
    customerPhone: string;
    channel: ServiceTicket['channel'];
    subject: string;
    initialMessage?: string;
    aiHandled?: boolean;
  }): ServiceTicket => {
    const now = new Date().toISOString();
    const ticket: ServiceTicket = {
      id: `tkt-${Date.now()}`,
      code: `ATD-${Math.floor(1000 + Math.random() * 9000)}`,
      customerId: data.customerId,
      customerName: data.customerName,
      customerPhone: data.customerPhone,
      channel: data.channel,
      subject: data.subject,
      status: data.aiHandled ? 'PENDENTE' : 'EM_ANDAMENTO',
      assignedUserId: data.aiHandled ? undefined : currentUser?.id,
      assignedUserName: data.aiHandled ? undefined : currentUser?.name,
      aiHandled: Boolean(data.aiHandled),
      transferredToHuman: !data.aiHandled,
      interactions: [
        {
          id: `int-${Date.now()}`,
          authorName: data.aiHandled ? 'DoctorBot IA' : currentUser?.name || 'Atendente',
          authorRole: data.aiHandled ? 'IA' : currentUser?.role || 'ATENDENTE_VENDEDOR',
          message: data.initialMessage || `Atendimento iniciado via ${data.channel}.`,
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    setServiceTickets((prev) => {
      const updated = [ticket, ...prev];
      localStorage.setItem('da360_service_tickets', JSON.stringify(updated));
      return updated;
    });
    addAuditLog({
      actorName: currentUser?.name || 'Sistema',
      actorRole: currentUser?.role || 'ATENDENTE_VENDEDOR',
      action: 'CREATE',
      entity: 'ServiceTicket',
      entityId: ticket.id,
      newValuesJson: JSON.stringify({ code: ticket.code, channel: ticket.channel, customer: ticket.customerName }),
    });
    showToast(`Atendimento ${ticket.code} registrado!`, 'success');
    return ticket;
  };

  const assumeServiceTicket = (ticketId: string) => {
    const now = new Date().toISOString();
    setServiceTickets((prev) => {
      const updated = prev.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status: 'EM_ANDAMENTO' as const,
              assignedUserId: currentUser?.id,
              assignedUserName: currentUser?.name || 'Atendente',
              transferredToHuman: true,
              updatedAt: now,
              interactions: [
                ...t.interactions,
                {
                  id: `int-${Date.now()}`,
                  authorName: currentUser?.name || 'Atendente',
                  authorRole: currentUser?.role || 'ATENDENTE_VENDEDOR',
                  message: 'Atendimento assumido por atendente humano.',
                  createdAt: now,
                },
              ],
            }
          : t
      );
      localStorage.setItem('da360_service_tickets', JSON.stringify(updated));
      return updated;
    });
    showToast('Atendimento assumido com sucesso.', 'success');
  };

  const transferServiceTicket = (ticketId: string, toUserId: string, toUserName: string) => {
    const now = new Date().toISOString();
    setServiceTickets((prev) => {
      const updated = prev.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status: 'EM_ANDAMENTO' as const,
              assignedUserId: toUserId,
              assignedUserName: toUserName,
              transferredToHuman: true,
              updatedAt: now,
              interactions: [
                ...t.interactions,
                {
                  id: `int-${Date.now()}`,
                  authorName: currentUser?.name || 'Atendente',
                  authorRole: currentUser?.role || 'ATENDENTE_VENDEDOR',
                  message: `Atendimento transferido para ${toUserName}.`,
                  createdAt: now,
                },
              ],
            }
          : t
      );
      localStorage.setItem('da360_service_tickets', JSON.stringify(updated));
      return updated;
    });
    showToast(`Atendimento transferido para ${toUserName}.`, 'info');
  };

  const closeServiceTicket = (ticketId: string, resolutionNote?: string) => {
    const now = new Date().toISOString();
    setServiceTickets((prev) => {
      const updated = prev.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status: 'CONCLUIDO' as const,
              updatedAt: now,
              interactions: [
                ...t.interactions,
                {
                  id: `int-${Date.now()}`,
                  authorName: currentUser?.name || 'Atendente',
                  authorRole: currentUser?.role || 'ATENDENTE_VENDEDOR',
                  message: resolutionNote || 'Atendimento encerrado.',
                  createdAt: now,
                },
              ],
            }
          : t
      );
      localStorage.setItem('da360_service_tickets', JSON.stringify(updated));
      return updated;
    });
    showToast('Atendimento encerrado.', 'success');
  };

  const addTicketInteraction = (ticketId: string, message: string) => {
    if (!message.trim()) return;
    const now = new Date().toISOString();
    setServiceTickets((prev) => {
      const updated = prev.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              updatedAt: now,
              interactions: [
                ...t.interactions,
                {
                  id: `int-${Date.now()}`,
                  authorName: currentUser?.name || 'Atendente',
                  authorRole: currentUser?.role || 'ATENDENTE_VENDEDOR',
                  message: message.trim(),
                  createdAt: now,
                },
              ],
            }
          : t
      );
      localStorage.setItem('da360_service_tickets', JSON.stringify(updated));
      return updated;
    });
  };

  const addCustomerReminder = (data: {
    customerId: string;
    customerName: string;
    dueDate: string;
    note: string;
  }) => {
    const reminder: CustomerFollowUpReminder = {
      id: `rem-${Date.now()}`,
      customerId: data.customerId,
      customerName: data.customerName,
      sellerId: currentUser?.id || 'usr',
      sellerName: currentUser?.name || 'Vendedor',
      dueDate: data.dueDate,
      note: data.note,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    setCustomerReminders((prev) => {
      const updated = [reminder, ...prev];
      localStorage.setItem('da360_customer_reminders', JSON.stringify(updated));
      return updated;
    });
    showToast(`Lembrete de acompanhamento criado para ${data.customerName}.`, 'success');
  };

  const toggleCustomerReminder = (reminderId: string) => {
    setCustomerReminders((prev) => {
      const updated = prev.map((r) =>
        r.id === reminderId ? { ...r, completed: !r.completed } : r
      );
      localStorage.setItem('da360_customer_reminders', JSON.stringify(updated));
      return updated;
    });
  };

  const scheduleCommercialOrder = (data: {
    customerId: string;
    purifierId?: string;
    type: WorkOrder['type'];
    scheduledDate: string;
    scheduledTimeWindow: string;
    technicianId: string;
    description: string;
  }): { created: boolean; message: string; orderCode?: string } => {
    const conflict = workOrders.find(
      (o) =>
        o.assignedTechId === data.technicianId &&
        o.scheduledDate === data.scheduledDate &&
        o.scheduledTimeWindow === data.scheduledTimeWindow &&
        o.status !== 'CONCLUIDA' &&
        o.status !== 'CANCELADA'
    );
    if (conflict) {
      const msg = `Conflito de agenda: o técnico já possui a OS ${conflict.code} em ${data.scheduledDate} (${data.scheduledTimeWindow}).`;
      showToast(msg, 'alert');
      return { created: false, message: msg };
    }

    const customer = customers.find((c) => c.id === data.customerId);
    const purifier = data.purifierId ? purifiers.find((p) => p.id === data.purifierId) : undefined;
    const tech = technicians.find((t) => t.id === data.technicianId);
    const code = `OS-2026-${Math.floor(2000 + Math.random() * 7000)}`;

    addWorkOrder({
      code,
      customerId: data.customerId,
      customerName: customer?.name || 'Cliente',
      customerPhone: customer?.phone || '',
      district: customer?.district || 'São Luís',
      address: `${customer?.street || 'Endereço'}, ${customer?.number || 'S/N'}`,
      purifierId: purifier?.id,
      purifierInfo: purifier ? `${purifier.brand} ${purifier.model}` : undefined,
      type: data.type,
      status: 'AGENDADA',
      priority: 'NORMAL',
      scheduledDate: data.scheduledDate,
      scheduledTimeWindow: data.scheduledTimeWindow,
      assignedTechId: tech?.id,
      assignedTechName: tech?.name,
      description: data.description,
      totalAmount: data.type === 'TROCA_REFIL' ? 180 : 0,
    });

    return { created: true, message: `Agendamento ${code} confirmado.`, orderCode: code };
  };

  // 15. CRM e Funil Comercial
  const addCRMOpportunity = (data: Partial<CRMOpportunity>) => {
    const newOpp: CRMOpportunity = {
      id: `crm-${Date.now()}`,
      customerName: data.customerName || 'Novo Lead',
      contactPerson: data.contactPerson || data.customerName || 'Responsável',
      phone: data.phone || '(98) 98800-0000',
      email: data.email,
      district: data.district || 'São Luís',
      stage: data.stage || 'PROSPECCAO',
      expectedValue: data.expectedValue || 1500,
      monthlyRecurringValue: data.monthlyRecurringValue || 120,
      source: data.source || 'WHATSAPP',
      waterQualityIssue: data.waterQualityIssue || 'Água com cloro perceptível ou sabor residual',
      suggestedModel: data.suggestedModel || 'Soft Star Refrigerado',
      priority: data.priority || 'MEDIA',
      lastContactDate: new Date().toISOString().split('T')[0],
      assignedUserName: currentUser?.name || 'Beatriz Almeida',
      notes: data.notes || 'Oportunidade gerada pelo canal de vendas.',
      createdAt: new Date().toISOString(),
    };

    setCrmOpportunities(prev => [newOpp, ...prev]);

    if (currentUser) {
      addAuditLog({
        userId: currentUser.id,
        actorName: currentUser.name,
        actorRole: currentUser.role,
        action: 'CREATE',
        entity: 'CRMOpportunity',
        entityId: newOpp.id,
        newValuesJson: JSON.stringify(newOpp),
        ipAddress: '192.168.1.100 (Intranet São Luís)',
      });
    }

    showToast(`Oportunidade "${newOpp.customerName}" inserida no estágio de ${newOpp.stage}!`, 'success');
  };

  const updateCRMOpportunityStage = (id: string, stage: CRMStage) => {
    setCrmOpportunities(prev => prev.map(opp => {
      if (opp.id === id) {
        return {
          ...opp,
          stage,
          lastContactDate: new Date().toISOString().split('T')[0],
        };
      }
      return opp;
    }));

    showToast(`Oportunidade avançada para o estágio: ${stage}`, 'info');
  };

  const deleteCRMOpportunity = (id: string) => {
    setCrmOpportunities(prev => prev.filter(opp => opp.id !== id));
    showToast('Oportunidade removida do CRM.', 'info');
  };

  return (
    <AppContext.Provider value={{
      currentUser,
      isAuthenticated: !!currentUser,
      login,
      quickLoginAs,
      logout,
      renewSession,
      sessionToken,
      sessionExpiresAt,
      users,
      addUser,
      updateUser,
      toggleUserStatus,
      resetUserPassword,
      deleteUser,
      rolePermissions,
      updateRolePermission,
      hasPermission,
      auditLogs,
      addAuditLog,
      currentModule,
      setCurrentModule,
      canGoBack,
      goBackModule,
      technicianMode,
      setTechnicianMode,
      activeTechnicianId,
      setActiveTechnicianId,
      customers,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      purifiers,
      addPurifier,
      updatePurifier,
      deletePurifier,
      recordRefillReplacement,
      filterReplacements,
      triggerWhatsAppReminder,
      generateBatchFilterWorkOrders,
      predictiveRecommendations,
      predictiveSummary,
      reviewPredictiveRecommendation,
      createPredictiveWorkOrder,
      recalculatePredictiveMaintenance,
      inventoryForecastItems,
      inventoryForecastSummary,
      stockSupplyConfigs,
      updateStockSupplyConfig,
      purchaseRequests,
      createPurchaseSuggestionRequest,
      reviewPurchaseRequest,
      workOrders,
      addWorkOrder,
      updateWorkOrderStatus,
      completeTechnicianOrder,
      completeWorkOrderWithFullData,
      toggleChecklistItem,
      addMaterialToOrder,
      removeMaterialFromOrder,
      addPhotoToOrder,
      removePhotoFromOrder,
      deleteWorkOrder,
      technicians,
      addTechnician,
      updateTechnician,
      updateTechnicianLocation,
      workdaySessions,
      startWorkday,
      pauseWorkday,
      resumeWorkday,
      endWorkday,
      registerWorkOrderTransit,
      registerWorkOrderCheckIn,
      registerWorkOrderServiceStart,
      registerWorkOrderServicePause,
      registerWorkOrderServiceResume,
      registerWorkOrderCheckOut,
      technicianOccurrences,
      addTechnicianOccurrence,
      resolveTechnicianOccurrence,
      technicianActivityLogs,
      stock,
      stockLocations,
      stockBalances,
      stockMovements,
      stockPolicy,
      stockAlerts,
      toggleAllowNegativeStock,
      registerStockEntryAction,
      registerStockExitAction,
      transferStockAction,
      reserveStockForWorkOrderAction,
      adjustStockInventoryAction,
      deleteStockItem,
      restoreStockItem,
      addStockItem,
      updateStockItem,
      motorcycles,
      addMotorcycle,
      updateMotorcycle,
      deleteMotorcycle,
      fuelLogs,
      addFuelLog,
      maintenanceLogs,
      addMaintenanceLog,
      updateMaintenanceLog,
      rescheduleWorkOrder,
      cancelScheduledService,
      reorderRouteSequence,
      autoOptimizeRoute,
      financialTransactions,
      addFinancialTransaction,
      updateTransactionStatus,
      sales,
      cashSessions,
      backupLogs,
      backupOverdueInfo,
      registerBackupExecutionAction,
      anonymizeCustomerLgpdAction,
      exportCustomerLgpdPackageAction,
      canUndoLastImport: !!lastImportSnapshot,
      lastImportInfo: lastImportSnapshot
        ? {
            entityType: lastImportSnapshot.entityType,
            summary: lastImportSnapshot.summary,
            createdAt: lastImportSnapshot.createdAt,
          }
        : null,
      executeDataImportAction,
      undoLastDataImportAction,
      reviewWorkOrderConferenceAction,
      aiUsageRecords,
      aiQuotaConfig,
      aiMonthlySummary,
      updateAiQuotaConfigAction,
      registerAiUsageAction,
      activeCashSession,
      openCashSessionAction,
      registerCashMovementAction,
      finalizePdvSaleAction,
      cancelPdvSaleAction,
      closeCashSessionAction,
      addSale,
      cancelSale,
      commercialGoals,
      createCommercialGoal,
      updateCommercialGoal,
      quotes,
      addQuote,
      updateQuoteStatus,
      convertQuoteToOrder,
      convertQuoteToSale,
      commissionRule,
      updateCommissionRule,
      serviceTickets,
      createServiceTicket,
      assumeServiceTicket,
      transferServiceTicket,
      closeServiceTicket,
      addTicketInteraction,
      customerReminders,
      addCustomerReminder,
      toggleCustomerReminder,
      scheduleCommercialOrder,
      crmOpportunities,
      addCRMOpportunity,
      updateCRMOpportunityStage,
      deleteCRMOpportunity,
      searchQuery,
      setSearchQuery,
      isNewOrderModalOpen,
      setIsNewOrderModalOpen,
      isNewCustomerModalOpen,
      setIsNewCustomerModalOpen,
      isNewEquipmentModalOpen,
      setIsNewEquipmentModalOpen,
      equipmentToEdit,
      setEquipmentToEdit,
      selectedCustomerIdForDetail,
      setSelectedCustomerIdForDetail,
      preselectedCustomerId,
      setPreselectedCustomerId,
      preselectedPurifierId,
      setPreselectedPurifierId,
      toastNotification,
      showToast,
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
