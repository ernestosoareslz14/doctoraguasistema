import { StockItem, WorkOrder, User, StockDeletionValidation, WorkOrderMaterialItem } from '../types';

export interface ApiResponse<T = unknown> {
  statusCode: number;
  success: boolean;
  message: string;
  data?: T;
  error?: string;
  pendingWorkOrders?: StockDeletionValidation['pendingWorkOrders'];
}

/**
 * Validação de integridade de exclusão de estoque:
 * Impede a exclusão de itens vinculados a operações pendentes ou ordens de serviço ativas.
 */
export function validateStockDeletion(
  item: StockItem,
  workOrders: WorkOrder[]
): StockDeletionValidation {
  const activeStatuses = ['ABERTA', 'AGENDADA', 'EM_DESLOCAMENTO', 'EM_EXECUCAO', 'PAUSADA'];

  // Busca ordens de serviço ativas que possuam esse item alocado como material
  const pendingWorkOrders: StockDeletionValidation['pendingWorkOrders'] = [];

  for (const order of workOrders) {
    const mats = order.materials || order.materialsUsed || [];
    if (activeStatuses.includes(order.status) && mats.length > 0) {
      const matchMat = mats.find((m: WorkOrderMaterialItem) => m.stockItemId === item.id);
      if (matchMat) {
        pendingWorkOrders.push({
          orderId: order.id,
          orderNumber: order.code || `OS-${order.id}`,
          status: order.status,
          customerName: order.customerName,
          quantity: matchMat.quantity,
        });
      }
    }
  }

  const isBlockedByPending = pendingWorkOrders.length > 0;

  let message = '';
  if (isBlockedByPending) {
    const osCodes = pendingWorkOrders.map(p => `${p.orderNumber} (${p.status})`).join(', ');
    message = `Não é possível excluir o item '${item.name}': existem reservas ativas em ${pendingWorkOrders.length} Ordem(ns) de Serviço em andamento [${osCodes}]. Cancele ou conclua a OS antes de excluir o produto.`;
  }

  return {
    canDelete: !isBlockedByPending,
    isBlockedByPending,
    pendingWorkOrders,
    message,
  };
}

/**
 * Simulação de Endpoint Backend Fastify / Node.js:
 * DELETE /api/v1/estoque/itens/:id
 * 
 * Regras Obrigatórias de Segurança:
 * 1. RBAC Obrigatório: Apenas ADMIN e ESTOQUISTA têm a permissão estoque.excluir.
 * 2. Bloqueio por Integridade: Rejeita se houver OS em aberto com reserva do item.
 * 3. Soft Delete: Não remove fisicamente os dados, grava deletedAt e isDeleted.
 * 4. Auditoria: Retorna payload pronto para gravação em audit_logs.
 */
export function fastifyDeleteStockItem(params: {
  itemId: string;
  user: User | null;
  stock: StockItem[];
  workOrders: WorkOrder[];
  reason?: string;
}): ApiResponse<{ updatedItem: StockItem; auditEntry: Record<string, unknown> }> {
  const { itemId, user, stock, workOrders, reason } = params;

  // 1. Verificação de Autenticação
  if (!user || !user.active) {
    return {
      statusCode: 401,
      success: false,
      error: 'UNAUTHORIZED',
      message: 'Sessão inválida ou usuário inativo. Faça login novamente.',
    };
  }

  // 2. Validação RBAC estrita de Backend (estoque.excluir)
  // Somente Administrador e Estoquista são autorizados
  const isAuthorized = user.role === 'ADMIN' || user.role === 'ESTOQUISTA';
  if (!isAuthorized) {
    return {
      statusCode: 403,
      success: false,
      error: 'FORBIDDEN_ACTION',
      message: `Acesso Negado (HTTP 403): O perfil '${user.role}' não possui a permissão 'estoque.excluir'. Esta ação é restrita a Administrador e Estoquista.`,
    };
  }

  // 3. Localização do Item no Banco
  const item = stock.find(s => s.id === itemId);
  if (!item) {
    return {
      statusCode: 404,
      success: false,
      error: 'ITEM_NOT_FOUND',
      message: 'Item de estoque não encontrado no depósito.',
    };
  }

  if (item.isDeleted) {
    return {
      statusCode: 400,
      success: false,
      error: 'ALREADY_DELETED',
      message: `O item '${item.name}' já se encontra desativado no catálogo.`,
    };
  }

  // 4. Verificação de Integridade Referencial e Operações Pendentes
  const validation = validateStockDeletion(item, workOrders);
  if (validation.isBlockedByPending) {
    return {
      statusCode: 409, // Conflict
      success: false,
      error: 'INTEGRITY_VIOLATION_PENDING_RESERVATIONS',
      message: validation.message || 'Item bloqueado para exclusão devido a pendências ativas.',
      pendingWorkOrders: validation.pendingWorkOrders,
    };
  }

  // 5. Execução do Soft Delete (Exclusão Lógica)
  const now = new Date().toISOString();
  const updatedItem: StockItem = {
    ...item,
    isDeleted: true,
    deletedAt: now,
    deletedByUserId: user.id,
    deletedByUserName: user.name,
    deleteReason: reason?.trim() || 'Desativação manual de catálogo',
    status: 'DESATIVADO',
  };

  // 6. Preparação do registro de auditoria
  const auditEntry = {
    userId: user.id,
    actorName: user.name,
    actorRole: user.role,
    action: 'DELETE',
    entity: 'StockItem',
    entityId: item.id,
    oldValuesJson: JSON.stringify({
      id: item.id,
      sku: item.sku,
      name: item.name,
      currentStock: item.currentStock,
      category: item.category,
      salePrice: item.salePrice,
    }),
    newValuesJson: JSON.stringify({
      isDeleted: true,
      status: 'DESATIVADO',
      deletedAt: now,
      deletedBy: user.name,
      reason: updatedItem.deleteReason,
    }),
  };

  return {
    statusCode: 200,
    success: true,
    message: `Produto '${item.name}' excluído com sucesso (exclusão lógica). Registrado na auditoria.`,
    data: {
      updatedItem,
      auditEntry,
    },
  };
}

/**
 * Simulação de Endpoint Backend Fastify / Node.js:
 * POST /api/v1/estoque/itens/:id/restore
 */
export function fastifyRestoreStockItem(params: {
  itemId: string;
  user: User | null;
  stock: StockItem[];
}): ApiResponse<{ updatedItem: StockItem; auditEntry: Record<string, unknown> }> {
  const { itemId, user, stock } = params;

  if (!user || !user.active) {
    return {
      statusCode: 401,
      success: false,
      error: 'UNAUTHORIZED',
      message: 'Sessão inválida ou usuário inativo.',
    };
  }

  const isAuthorized = user.role === 'ADMIN' || user.role === 'ESTOQUISTA';
  if (!isAuthorized) {
    return {
      statusCode: 403,
      success: false,
      error: 'FORBIDDEN_ACTION',
      message: `Acesso Negado (HTTP 403): O perfil '${user.role}' não pode restaurar itens do estoque.`,
    };
  }

  const item = stock.find(s => s.id === itemId);
  if (!item) {
    return {
      statusCode: 404,
      success: false,
      error: 'ITEM_NOT_FOUND',
      message: 'Item não encontrado.',
    };
  }

  const updatedItem: StockItem = {
    ...item,
    isDeleted: false,
    deletedAt: undefined,
    deletedByUserId: undefined,
    deletedByUserName: undefined,
    deleteReason: undefined,
    status: 'ATIVO',
  };

  const auditEntry = {
    userId: user.id,
    actorName: user.name,
    actorRole: user.role,
    action: 'UPDATE',
    entity: 'StockItem',
    entityId: item.id,
    newValuesJson: JSON.stringify({
      isDeleted: false,
      status: 'ATIVO',
      restoredAt: new Date().toISOString(),
      restoredBy: user.name,
    }),
  };

  return {
    statusCode: 200,
    success: true,
    message: `Produto '${item.name}' restaurado ao estoque ativo com sucesso.`,
    data: {
      updatedItem,
      auditEntry,
    },
  };
}
