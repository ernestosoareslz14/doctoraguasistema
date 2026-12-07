import { PredictiveMaintenanceService } from '../services/predictiveMaintenance.service.js';
import { InventoryForecastService } from '../services/inventoryForecastService.js';

/**
 * Tarefa agendada para processamento automático periódico das previsões de manutenção e estoque.
 * Por padrão executa a cada 6 horas (configurável via PREDICTIVE_INTERVAL_MS).
 */
export function startPredictiveScheduler(
  service: PredictiveMaintenanceService,
  inventoryService?: InventoryForecastService,
  intervalMs = Number(process.env.PREDICTIVE_INTERVAL_MS || 6 * 60 * 60 * 1000)
) {
  const runJob = async () => {
    try {
      const result = await service.recalculateAll();
      console.info(
        `[PredictiveScheduler] Manutenção: ${result.analyzed} equipamentos analisados, ${result.updated} atualizados.`
      );
      if (inventoryService) {
        const inv = await inventoryService.computeForecast();
        console.info(
          `[PredictiveScheduler] Estoque: ${inv.summary.totalItemsAnalyzed} itens analisados, ${inv.summary.criticalRiskCount} em risco crítico.`
        );
      }
    } catch (err) {
      console.error('[PredictiveScheduler] Erro ao processar previsões:', err);
    }
  };

  const timer = setInterval(runJob, intervalMs);
  return {
    runNow: runJob,
    stop: () => clearInterval(timer),
  };
}
