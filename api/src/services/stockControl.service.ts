import { PrismaClient, StockLocationType, StockMovementType } from '@prisma/client';

export class StockControlError extends Error {
  statusCode: number;
  code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class StockControlService {
  constructor(private readonly prisma: PrismaClient) {}

  async getOverview() {
    const [locations, items, balances, movements] = await Promise.all([
      this.prisma.stockLocation.findMany({
        where: { isDeleted: false },
        include: { technician: { select: { id: true, name: true } } },
        orderBy: [{ type: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.stockItem.findMany({
        where: { isDeleted: false },
        include: { refillModel: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.stockBalance.findMany(),
      this.prisma.stockMovement.findMany({
        include: {
          stockItem: { select: { id: true, sku: true, name: true } },
          fromLocation: { select: { id: true, code: true, name: true } },
          toLocation: { select: { id: true, code: true, name: true } },
          performedByUser: { select: { id: true, name: true, role: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 150,
      }),
    ]);

    const alerts = items
      .map((item) => {
        const itemBalances = balances.filter((b) => b.stockItemId === item.id);
        const totalQty = itemBalances.reduce((acc, b) => acc + b.quantity, 0);
        const reservedQty = itemBalances.reduce((acc, b) => acc + b.reservedQty, 0);
        return {
          stockItemId: item.id,
          sku: item.sku,
          name: item.name,
          category: item.category,
          totalQty,
          reservedQty,
          availableQty: totalQty - reservedQty,
          minStockAlert: item.minStockAlert,
          isLow: totalQty <= item.minStockAlert,
        };
      })
      .filter((x) => x.isLow);

    return { locations, items, balances, movements, alerts };
  }

  async registerEntry(input: {
    stockItemId: string;
    toLocationId: string;
    quantity: number;
    reason?: string;
    documentRef?: string;
    performedByUserId?: string;
  }) {
    if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
      throw new StockControlError(400, 'INVALID_QUANTITY', 'Quantidade de entrada deve ser inteira e maior que zero.');
    }

    return this.prisma.$transaction(async (tx) => {
      const item = await tx.stockItem.findFirst({ where: { id: input.stockItemId, isDeleted: false } });
      if (!item) throw new StockControlError(404, 'ITEM_NOT_FOUND', 'Produto não encontrado.');

      const toLoc = await tx.stockLocation.findFirst({ where: { id: input.toLocationId, isDeleted: false } });
      if (!toLoc) throw new StockControlError(404, 'LOCATION_NOT_FOUND', 'Local de destino não encontrado.');

      const existing = await tx.stockBalance.findUnique({
        where: {
          stockItemId_stockLocationId: {
            stockItemId: item.id,
            stockLocationId: toLoc.id,
          },
        },
      });

      const nextQty = (existing?.quantity ?? 0) + input.quantity;
      const reservedQty = existing?.reservedQty ?? 0;

      const balance = await tx.stockBalance.upsert({
        where: {
          stockItemId_stockLocationId: {
            stockItemId: item.id,
            stockLocationId: toLoc.id,
          },
        },
        update: {
          quantity: nextQty,
          availableQty: nextQty - reservedQty,
        },
        create: {
          stockItemId: item.id,
          stockLocationId: toLoc.id,
          quantity: nextQty,
          reservedQty: 0,
          availableQty: nextQty,
        },
      });

      const movement = await tx.stockMovement.create({
        data: {
          stockItemId: item.id,
          toLocationId: toLoc.id,
          type: StockMovementType.ENTRADA_COMPRA,
          quantity: input.quantity,
          unitCostCents: item.costPriceCents,
          totalCostCents: item.costPriceCents * input.quantity,
          reason: input.reason?.trim() || `Entrada em ${toLoc.name}`,
          documentRef: input.documentRef,
          performedByUserId: input.performedByUserId,
        },
      });

      return { balance, movement };
    });
  }

  async transferStock(input: {
    stockItemId: string;
    fromLocationId: string;
    toLocationId: string;
    quantity: number;
    reason?: string;
    documentRef?: string;
    performedByUserId?: string;
    allowNegativeStock?: boolean;
  }) {
    if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
      throw new StockControlError(400, 'INVALID_QUANTITY', 'Quantidade de transferência deve ser maior que zero.');
    }
    if (input.fromLocationId === input.toLocationId) {
      throw new StockControlError(400, 'SAME_LOCATION', 'Origem e destino não podem ser iguais.');
    }

    return this.prisma.$transaction(async (tx) => {
      const item = await tx.stockItem.findFirst({ where: { id: input.stockItemId, isDeleted: false } });
      if (!item) throw new StockControlError(404, 'ITEM_NOT_FOUND', 'Produto não encontrado.');

      const [fromLoc, toLoc] = await Promise.all([
        tx.stockLocation.findFirst({ where: { id: input.fromLocationId, isDeleted: false } }),
        tx.stockLocation.findFirst({ where: { id: input.toLocationId, isDeleted: false } }),
      ]);
      if (!fromLoc || !toLoc) {
        throw new StockControlError(404, 'LOCATION_NOT_FOUND', 'Local de origem ou destino não encontrado.');
      }

      const fromBal = await tx.stockBalance.findUnique({
        where: {
          stockItemId_stockLocationId: {
            stockItemId: item.id,
            stockLocationId: fromLoc.id,
          },
        },
      });

      const available = fromBal?.availableQty ?? 0;
      if (!input.allowNegativeStock && available < input.quantity) {
        throw new StockControlError(
          409,
          'INSUFFICIENT_STOCK',
          `Saldo disponível insuficiente em '${fromLoc.name}'. Disponível: ${available}, Solicitado: ${input.quantity}.`
        );
      }

      const nextFromQty = (fromBal?.quantity ?? 0) - input.quantity;
      const fromReserved = fromBal?.reservedQty ?? 0;

      const updatedFrom = await tx.stockBalance.upsert({
        where: {
          stockItemId_stockLocationId: {
            stockItemId: item.id,
            stockLocationId: fromLoc.id,
          },
        },
        update: {
          quantity: nextFromQty,
          availableQty: nextFromQty - fromReserved,
        },
        create: {
          stockItemId: item.id,
          stockLocationId: fromLoc.id,
          quantity: nextFromQty,
          reservedQty: 0,
          availableQty: nextFromQty,
        },
      });

      const toBal = await tx.stockBalance.findUnique({
        where: {
          stockItemId_stockLocationId: {
            stockItemId: item.id,
            stockLocationId: toLoc.id,
          },
        },
      });
      const nextToQty = (toBal?.quantity ?? 0) + input.quantity;
      const toReserved = toBal?.reservedQty ?? 0;

      const updatedTo = await tx.stockBalance.upsert({
        where: {
          stockItemId_stockLocationId: {
            stockItemId: item.id,
            stockLocationId: toLoc.id,
          },
        },
        update: {
          quantity: nextToQty,
          availableQty: nextToQty - toReserved,
        },
        create: {
          stockItemId: item.id,
          stockLocationId: toLoc.id,
          quantity: nextToQty,
          reservedQty: 0,
          availableQty: nextToQty,
        },
      });

      const movement = await tx.stockMovement.create({
        data: {
          stockItemId: item.id,
          fromLocationId: fromLoc.id,
          toLocationId: toLoc.id,
          type: StockMovementType.TRANSFERENCIA_ENVIO,
          quantity: input.quantity,
          unitCostCents: item.costPriceCents,
          totalCostCents: item.costPriceCents * input.quantity,
          reason: input.reason?.trim() || `Transferência: ${fromLoc.name} → ${toLoc.name}`,
          documentRef: input.documentRef,
          performedByUserId: input.performedByUserId,
        },
      });

      return { fromBalance: updatedFrom, toBalance: updatedTo, movement };
    });
  }

  async adjustInventory(input: {
    stockItemId: string;
    stockLocationId: string;
    newQuantity: number;
    reason: string;
    performedByUserId?: string;
    allowNegativeStock?: boolean;
  }) {
    if (!input.reason || input.reason.trim().length < 5) {
      throw new StockControlError(400, 'JUSTIFICATION_REQUIRED', 'Justificativa obrigatória para ajuste de inventário.');
    }
    if (!Number.isInteger(input.newQuantity) || (!input.allowNegativeStock && input.newQuantity < 0)) {
      throw new StockControlError(400, 'NEGATIVE_STOCK_FORBIDDEN', 'Estoque negativo não permitido sem regra administrativa explícita.');
    }

    return this.prisma.$transaction(async (tx) => {
      const item = await tx.stockItem.findFirst({ where: { id: input.stockItemId, isDeleted: false } });
      if (!item) throw new StockControlError(404, 'ITEM_NOT_FOUND', 'Produto não encontrado.');

      const loc = await tx.stockLocation.findFirst({ where: { id: input.stockLocationId, isDeleted: false } });
      if (!loc) throw new StockControlError(404, 'LOCATION_NOT_FOUND', 'Local não encontrado.');

      const current = await tx.stockBalance.findUnique({
        where: {
          stockItemId_stockLocationId: {
            stockItemId: item.id,
            stockLocationId: loc.id,
          },
        },
      });

      const reservedQty = current?.reservedQty ?? 0;
      if (!input.allowNegativeStock && input.newQuantity < reservedQty) {
        throw new StockControlError(
          409,
          'RESERVED_EXCEEDS_NEW_QTY',
          `Novo saldo (${input.newQuantity}) menor que a quantidade reservada (${reservedQty}).`
        );
      }

      const prevQty = current?.quantity ?? 0;
      const delta = input.newQuantity - prevQty;

      const balance = await tx.stockBalance.upsert({
        where: {
          stockItemId_stockLocationId: {
            stockItemId: item.id,
            stockLocationId: loc.id,
          },
        },
        update: {
          quantity: input.newQuantity,
          availableQty: input.newQuantity - reservedQty,
        },
        create: {
          stockItemId: item.id,
          stockLocationId: loc.id,
          quantity: input.newQuantity,
          reservedQty: 0,
          availableQty: input.newQuantity,
        },
      });

      const movement = await tx.stockMovement.create({
        data: {
          stockItemId: item.id,
          fromLocationId: delta < 0 ? loc.id : undefined,
          toLocationId: delta >= 0 ? loc.id : undefined,
          type: StockMovementType.AJUSTE_INVENTARIO,
          quantity: Math.abs(delta),
          unitCostCents: item.costPriceCents,
          totalCostCents: item.costPriceCents * Math.abs(delta),
          reason: `Ajuste (${prevQty} → ${input.newQuantity}): ${input.reason.trim()}`,
          performedByUserId: input.performedByUserId,
        },
      });

      return { balance, movement };
    });
  }

  async consumeWorkOrderMaterials(input: {
    workOrderId: string;
    performedByUserId?: string;
    allowNegativeStock?: boolean;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const workOrder = await tx.workOrder.findUnique({
        where: { id: input.workOrderId },
        include: { materialsUsed: true },
      });
      if (!workOrder) {
        throw new StockControlError(404, 'WORK_ORDER_NOT_FOUND', 'Ordem de Serviço não encontrada.');
      }

      // Impede baixa duplicada verificando movimentações já gravadas para a OS
      const existingDeduction = await tx.stockMovement.findFirst({
        where: {
          type: StockMovementType.SAIDA_ORDEM_SERVICO,
          documentRef: workOrder.code,
        },
      });
      if (existingDeduction) {
        throw new StockControlError(
          409,
          'DUPLICATE_DEDUCTION',
          `Baixa de materiais da OS ${workOrder.code} já foi executada anteriormente.`
        );
      }

      const techLocation = workOrder.assignedTechId
        ? await tx.stockLocation.findFirst({
            where: { technicianId: workOrder.assignedTechId, isDeleted: false },
          })
        : null;
      const storeLocation = await tx.stockLocation.findFirst({
        where: { type: StockLocationType.LOJA_MATRIZ, isDeleted: false },
      });

      const movements = [];
      for (const mat of workOrder.materialsUsed) {
        const targetLocId = mat.stockLocationId || techLocation?.id || storeLocation?.id;
        if (!targetLocId) {
          throw new StockControlError(400, 'LOCATION_NOT_FOUND', 'Nenhum local de estoque disponível para baixa.');
        }

        const bal = await tx.stockBalance.findUnique({
          where: {
            stockItemId_stockLocationId: {
              stockItemId: mat.stockItemId,
              stockLocationId: targetLocId,
            },
          },
        });

        const available = bal?.availableQty ?? 0;
        const releaseRes = Math.min(bal?.reservedQty ?? 0, mat.quantity);
        if (!input.allowNegativeStock && available + releaseRes < mat.quantity) {
          throw new StockControlError(
            409,
            'INSUFFICIENT_STOCK',
            `Saldo insuficiente para baixa do material na OS ${workOrder.code}.`
          );
        }

        const nextQty = (bal?.quantity ?? 0) - mat.quantity;
        const nextReserved = (bal?.reservedQty ?? 0) - releaseRes;

        await tx.stockBalance.upsert({
          where: {
            stockItemId_stockLocationId: {
              stockItemId: mat.stockItemId,
              stockLocationId: targetLocId,
            },
          },
          update: {
            quantity: nextQty,
            reservedQty: nextReserved,
            availableQty: nextQty - nextReserved,
          },
          create: {
            stockItemId: mat.stockItemId,
            stockLocationId: targetLocId,
            quantity: nextQty,
            reservedQty: 0,
            availableQty: nextQty,
          },
        });

        const mov = await tx.stockMovement.create({
          data: {
            stockItemId: mat.stockItemId,
            fromLocationId: targetLocId,
            type: StockMovementType.SAIDA_ORDEM_SERVICO,
            quantity: mat.quantity,
            unitCostCents: mat.unitCostCents,
            totalCostCents: mat.unitCostCents * mat.quantity,
            reason: `Consumo automático na conclusão da OS ${workOrder.code}`,
            documentRef: workOrder.code,
            performedByUserId: input.performedByUserId,
          },
        });
        movements.push(mov);
      }

      return { workOrderCode: workOrder.code, movements };
    });
  }
}
