import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import { PrismaClient } from '@prisma/client';
import { PredictiveMaintenanceService } from './services/predictiveMaintenance.service.js';
import { registerPredictiveMaintenanceRoutes } from './routes/predictiveMaintenance.routes.js';
import { InventoryForecastService } from './services/inventoryForecastService.js';
import { registerInventoryForecastRoutes } from './routes/inventoryForecast.routes.js';
import { CommercialGoalsService } from './services/commercialGoals.service.js';
import { registerCommercialGoalsRoutes } from './routes/commercialGoals.routes.js';
import { StockControlService } from './services/stockControl.service.js';
import { registerStockControlRoutes } from './routes/stockControl.routes.js';
import { ServiceProfitabilityService } from './services/serviceProfitabilityService.js';
import { registerServiceProfitabilityRoutes } from './routes/serviceProfitability.routes.js';
import { ManagerialAssistantService } from './services/managerialAssistant.service.js';
import { registerManagerialAssistantRoutes } from './routes/managerialAssistant.routes.js';
import { AuditBackupLgpdService } from './services/auditBackupLgpd.service.js';
import { registerAuditBackupLgpdRoutes } from './routes/auditBackupLgpd.routes.js';
import { startPredictiveScheduler } from './jobs/predictiveScheduler.js';

const app = Fastify({ logger: true });
const prisma = new PrismaClient();
const predictiveService = new PredictiveMaintenanceService(prisma);
const inventoryForecastService = new InventoryForecastService(prisma);
const commercialGoalsService = new CommercialGoalsService(prisma);
const stockControlService = new StockControlService(prisma);
const profitabilityService = new ServiceProfitabilityService(prisma);
const managerialAssistantService = new ManagerialAssistantService(prisma);
const auditBackupLgpdService = new AuditBackupLgpdService(prisma);

await app.register(cors, { origin: true });

app.get('/api/health', async () => ({
  status: 'ok',
  service: 'doctor-agua-api',
  timestamp: new Date().toISOString(),
}));

await registerPredictiveMaintenanceRoutes(app, predictiveService);
await registerInventoryForecastRoutes(app, inventoryForecastService);
await registerCommercialGoalsRoutes(app, commercialGoalsService);
await registerStockControlRoutes(app, stockControlService);
await registerServiceProfitabilityRoutes(app, profitabilityService);
await registerManagerialAssistantRoutes(app, managerialAssistantService);
await registerAuditBackupLgpdRoutes(app, auditBackupLgpdService);

const scheduler = startPredictiveScheduler(predictiveService, inventoryForecastService);

const port = Number(process.env.PORT || 3333);
const host = process.env.HOST || '0.0.0.0';

try {
  await app.listen({ port, host });
} catch (err) {
  app.log.error(err);
  scheduler.stop();
  await prisma.$disconnect();
  process.exit(1);
}
