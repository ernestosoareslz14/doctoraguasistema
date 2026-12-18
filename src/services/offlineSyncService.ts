export type OfflineQueueActionType =
  | 'WORK_ORDER_CHECK_IN'
  | 'WORK_ORDER_START'
  | 'WORK_ORDER_EVIDENCE'
  | 'WORK_ORDER_COMPLETE';

export interface OfflineQueuedEvent {
  id: string;
  idempotencyKey: string;
  actionType: OfflineQueueActionType;
  workOrderId: string;
  workOrderCode?: string;
  payload: Record<string, unknown>;
  createdAt: string;
  synced: boolean;
  syncedAt?: string;
}

export const OFFLINE_QUEUE_STORAGE_KEY = 'da360_offline_field_queue';

export function enqueueOfflineEvent(
  queue: OfflineQueuedEvent[],
  input: {
    idempotencyKey: string;
    actionType: OfflineQueueActionType;
    workOrderId: string;
    workOrderCode?: string;
    payload: Record<string, unknown>;
  }
): { queue: OfflineQueuedEvent[]; added: boolean; event: OfflineQueuedEvent } {
  // Previne operações duplicadas na fila offline pela chave de idempotência
  const existing = queue.find((item) => item.idempotencyKey === input.idempotencyKey);
  if (existing) {
    return { queue, added: false, event: existing };
  }

  const event: OfflineQueuedEvent = {
    id: `off-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    idempotencyKey: input.idempotencyKey,
    actionType: input.actionType,
    workOrderId: input.workOrderId,
    workOrderCode: input.workOrderCode,
    payload: input.payload,
    createdAt: new Date().toISOString(),
    synced: false,
  };

  return {
    queue: [...queue, event],
    added: true,
    event,
  };
}

export function flushOfflineQueue(
  queue: OfflineQueuedEvent[],
  executor: (event: OfflineQueuedEvent) => boolean
): {
  remainingQueue: OfflineQueuedEvent[];
  syncedCount: number;
  syncedKeys: string[];
} {
  const syncedKeys: string[] = [];
  const remainingQueue: OfflineQueuedEvent[] = [];

  for (const item of queue) {
    if (item.synced) continue;
    const ok = executor(item);
    if (ok) {
      syncedKeys.push(item.idempotencyKey);
    } else {
      remainingQueue.push(item);
    }
  }

  return {
    remainingQueue,
    syncedCount: syncedKeys.length,
    syncedKeys,
  };
}
