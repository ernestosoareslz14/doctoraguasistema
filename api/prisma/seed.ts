/**
 * Doctor Água 360 — Seed Demonstrativo de São Luís/MA
 * Popula o PostgreSQL 16 com dados realistas da operação Doctor Água
 * Cumprindo todas as regras:
 * 1. 7 Perfis Obrigatórios (Admin, Gerente, Atendente, Financeiro, Estoquista, Técnico, Cliente)
 * 2. Valores monetários em centavos (Int com sufixo Cents)
 * 3. Múltiplos endereços, contatos e purificadores por cliente
 * 4. Modelos e refis compatíveis N:N
 * 5. Estoque Matriz e Estoque Móvel dos Técnicos
 * 6. Histórico de auditoria inicial
 */

import { PrismaClient, UserRole, CustomerType, AddressType, ContactType, PurifierCategory, FilterStatus, WorkOrderStatus, WorkOrderType, WorkOrderPriority, ScheduledPeriod, TechnicianStatus, StockLocationType, StockMovementType, FinancialType, FinancialCategory, FinancialStatus, PaymentMethod, SaleChannel, SaleStatus } from '@prisma/client';

const prisma = new PrismaClient();

// Hash representativo padrão para os testes do seed (bcrypt/sha256 equivalente a 'DoctorAgua2026!')
const DEFAULT_PASSWORD_HASH = '$2a$12$e8YkZ7kRvy6iVqGZ8aF5O.O0Zg1eA5gJtV7Xk5lU7v1H2f8i0q5Wy';

async function main() {
  console.log('🌊 Iniciando Seed do Banco PostgreSQL 16 — Doctor Água 360 (São Luís–MA)...');

  // Limpeza de tabelas respeitando constraints
  await prisma.auditLog.deleteMany();
  await prisma.userPermission.deleteMany();
  await prisma.rolePermission.deleteMany();
  await prisma.permission.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.workOrderChecklist.deleteMany();
  await prisma.workOrderMaterial.deleteMany();
  await prisma.stockMovement.deleteMany();
  await prisma.stockBalance.deleteMany();
  await prisma.saleItem.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.quoteItem.deleteMany();
  await prisma.quote.deleteMany();
  await prisma.financialTransaction.deleteMany();
  await prisma.subscriptionContract.deleteMany();
  await prisma.financialAccount.deleteMany();
  await prisma.filterReplacement.deleteMany();
  await prisma.workOrder.deleteMany();
  await prisma.purifierCompatibleRefill.deleteMany();
  await prisma.purifier.deleteMany();
  await prisma.purifierModel.deleteMany();
  await prisma.refillModel.deleteMany();
  await prisma.stockItem.deleteMany();
  await prisma.stockLocation.deleteMany();
  await prisma.technicianLocationLog.deleteMany();
  await prisma.technicianShift.deleteMany();
  await prisma.technician.deleteMany();
  await prisma.customerContact.deleteMany();
  await prisma.customerAddress.deleteMany();
  await prisma.customerTicket.deleteMany();
  await prisma.whatsAppMessage.deleteMany();
  await prisma.whatsAppConversation.deleteMany();
  await prisma.cRMFollowUp.deleteMany();
  await prisma.cRMLead.deleteMany();
  await prisma.cRMFunnelStage.deleteMany();
  await prisma.user.deleteMany();
  await prisma.customer.deleteMany();

  // ==========================================
  // 1. MÓDULOS E PERMISSÕES DO SISTEMA (RBAC)
  // ==========================================
  console.log('🔐 Criando permissões por módulo...');
  const modules = [
    { module: 'DASHBOARD', name: 'Dashboard Executivo', description: 'Visão geral com KPIs, faturamento e alertas' },
    { module: 'CLIENTES_CRM', name: 'Clientes & CRM', description: 'Cadastros completos PF/PJ, endereços e contatos' },
    { module: 'PURIFICADORES_REFIS', name: 'Purificadores & Refis', description: 'Modelos, ciclos preventivos e compatibilidades' },
    { module: 'ORDENS_SERVICO', name: 'Ordens de Serviço', description: 'Despacho, laudos técnicos TDS e assinaturas' },
    { module: 'AGENDA_ROTAS', name: 'Agenda, Rotas & GPS', description: 'Logística de campo nos bairros de São Luís' },
    { module: 'TECNICOS_FROTA', name: 'Técnicos & Frota', description: 'Escalas, motos e acompanhamento de equipe' },
    { module: 'ESTOQUE', name: 'Estoque & Peças', description: 'Depósito Matriz e estoque individual dos técnicos' },
    { module: 'VENDAS_PDV', name: 'Vendas & PDV', description: 'Balcão da loja, orçamentos e frente de caixa' },
    { module: 'FINANCEIRO', name: 'Financeiro & ERP', description: 'Contas a pagar/receber, DRE, boletos e PIX' },
    { module: 'IA_WHATSAPP', name: 'DoctorBot IA & WhatsApp', description: 'Atendimento automatizado e disparos preditivos' },
    { module: 'PORTAL_CLIENTE', name: 'Portal do Cliente', description: 'Autoatendimento e histórico para clientes' },
    { module: 'RELATORIOS_BI', name: 'Relatórios & BI', description: 'Indicadores de retenção, churn e faturamento' },
    { module: 'ADMINISTRACAO_SEGURANCA', name: 'Administração & Auditoria', description: 'Gestão de usuários, cargos e logs' },
  ];

  const createdPermissions = await Promise.all(
    modules.map(m => prisma.permission.create({ data: m }))
  );

  // ==========================================
  // 2. CLIENTES E CONTATOS (São Luís - MA)
  // ==========================================
  console.log('🏢 Criando clientes com múltiplos endereços e contatos...');
  const customer1 = await prisma.customer.create({
    data: {
      code: 'CLI-00101',
      type: CustomerType.PESSOA_JURIDICA,
      name: 'Colégio Pitágoras São Luís Ltda',
      tradeName: 'Colégio Pitágoras Turu',
      document: '07.458.120/0001-89',
      email: 'compras@pitagorasslz.com.br',
      phone: '(98) 98822-4411',
      phoneSecondary: '(98) 3245-8800',
      isVip: true,
      creditLimitCents: 1500000, // R$ 15.000,00
      addresses: {
        create: [
          {
            type: AddressType.INSTALACAO,
            street: 'Av. São Luís Rei de França',
            number: '450',
            complement: 'Bloco A - Recepção e Cantina',
            district: 'Turu',
            city: 'São Luís',
            state: 'MA',
            zipCode: '65065-470',
            latitude: -2.4981,
            longitude: -44.2384,
            referencePoint: 'Próximo ao Shopping da Ilha',
            isPrimary: true,
          },
          {
            type: AddressType.COBRANCA,
            street: 'Rua do Giz',
            number: '12',
            complement: 'Edifício Histórico Sala 301',
            district: 'Centro',
            city: 'São Luís',
            state: 'MA',
            zipCode: '65010-680',
            latitude: -2.5290,
            longitude: -44.3040,
            isPrimary: false,
          }
        ]
      },
      contacts: {
        create: [
          {
            type: ContactType.RESPONSAVEL_TECNICO,
            name: 'Prof. Marcos Vinicius',
            phone: '(98) 98822-4411',
            email: 'marcos.v@pitagorasslz.com.br',
            roleDescription: 'Diretor Administrativo',
            isPrimary: true,
          },
          {
            type: ContactType.RESPONSAVEL_FINANCEIRO,
            name: 'Renata Frota',
            phone: '(98) 98112-9900',
            email: 'financeiro@pitagorasslz.com.br',
            roleDescription: 'Coordenadora Financeira',
            isPrimary: false,
          }
        ]
      }
    }
  });

  const customer2 = await prisma.customer.create({
    data: {
      code: 'CLI-00102',
      type: CustomerType.PESSOA_FISICA,
      name: 'Dra. Camila Ribeiro',
      tradeName: 'Consultório Dra. Camila Ribeiro',
      document: '482.910.333-88',
      email: 'camila.dermato@gmail.com',
      phone: '(98) 98711-5533',
      isVip: true,
      creditLimitCents: 500000, // R$ 5.000,00
      addresses: {
        create: [
          {
            type: AddressType.INSTALACAO,
            street: 'Av. Colares Moreira',
            number: '440',
            complement: 'Ed. Hyde Park, Sala 804',
            district: 'Jardim Renascença',
            city: 'São Luís',
            state: 'MA',
            zipCode: '65075-440',
            latitude: -2.5028,
            longitude: -44.2789,
            referencePoint: 'Em frente ao Hotel Luzeiros',
            isPrimary: true,
          }
        ]
      },
      contacts: {
        create: [
          {
            type: ContactType.WHATSAPP,
            name: 'Dra. Camila Ribeiro',
            phone: '(98) 98711-5533',
            email: 'camila.dermato@gmail.com',
            roleDescription: 'Titular / Médica',
            isPrimary: true,
          }
        ]
      }
    }
  });

  const customer3 = await prisma.customer.create({
    data: {
      code: 'CLI-00103',
      type: CustomerType.PESSOA_JURIDICA,
      name: 'Restaurante Sabor MA Ltda',
      tradeName: 'Sabor do Maranhão - Calhau',
      document: '18.990.412/0001-05',
      email: 'contato@saborma.com.br',
      phone: '(98) 98155-2200',
      isVip: false,
      creditLimitCents: 800000,
      addresses: {
        create: [
          {
            type: AddressType.INSTALACAO,
            street: 'Av. Litorânea',
            number: '1200',
            complement: 'Quiosque Gourmet Calhau',
            district: 'Calhau',
            city: 'São Luís',
            state: 'MA',
            zipCode: '65076-170',
            latitude: -2.4850,
            longitude: -44.2650,
            referencePoint: 'Próximo à Praça dos Pescadores',
            isPrimary: true,
          }
        ]
      },
      contacts: {
        create: [
          {
            type: ContactType.RESPONSAVEL_TECNICO,
            name: 'Carlos Alberto Sousa',
            phone: '(98) 98155-2200',
            roleDescription: 'Gerente Geral do Restaurante',
            isPrimary: true,
          }
        ]
      }
    }
  });

  // ==========================================
  // 3. MODELOS DE PURIFICADORES E REFIS (N:N)
  // ==========================================
  console.log('💧 Cadastrando modelos de purificadores e refis compatíveis...');
  const refillIBBLC3 = await prisma.refillModel.create({
    data: {
      sku: 'REF-IBBL-C3',
      name: 'Refil Girou Trocou C+3 IBBL',
      filtrationTech: 'Carvão ativado com prata coloidal e 3 estágios de retenção de partículas',
      lifeSpanLiters: 3000,
      lifeSpanMonths: 6,
    }
  });

  const refillSoftEverest2x = await prisma.refillModel.create({
    data: {
      sku: 'REF-SOFT-2X',
      name: 'Elemento Filtrante Refil Soft Everest 2X Dupla Filtragem',
      filtrationTech: 'Polipropileno Melt Blown + Carvão Ativado bacteriostático',
      lifeSpanLiters: 4000,
      lifeSpanMonths: 9,
    }
  });

  const purifierIBBLFR600 = await prisma.purifierModel.create({
    data: {
      brand: 'IBBL',
      modelName: 'FR600 Exclusive',
      category: PurifierCategory.COMERCIAL,
      defaultCycleMonths: 6,
      warrantyMonths: 12,
      specifications: 'Compressor ecológico R134a, reservatório 2.18L, alta vazão',
    }
  });

  const purifierSoftStar = await prisma.purifierModel.create({
    data: {
      brand: 'Everest Soft',
      modelName: 'Soft Star Refrigerado',
      category: PurifierCategory.RESIDENCIAL,
      defaultCycleMonths: 9,
      warrantyMonths: 12,
      specifications: 'Reservatório 2.0L água gelada, bico direcional, gabinete metálico',
    }
  });

  // Associação N:N de Compatibilidade
  await prisma.purifierCompatibleRefill.createMany({
    data: [
      { purifierModelId: purifierIBBLFR600.id, refillModelId: refillIBBLC3.id, isRecommended: true, notes: 'Refil original certificado Inmetro C+3' },
      { purifierModelId: purifierSoftStar.id, refillModelId: refillSoftEverest2x.id, isRecommended: true, notes: 'Refil original Everest Star com selo holográfico' },
    ]
  });

  // ==========================================
  // 4. PURIFICADORES INSTALADOS NOS CLIENTES
  // ==========================================
  console.log('🔧 Instalando purificadores com ciclos preditivos...');
  const now = new Date();
  const past6Months = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
  const nextMonth = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000);
  const expiredDate = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000); // Vencido há 10 dias

  const addrCamila = await prisma.customerAddress.findFirst({ where: { customerId: customer2.id } });
  const purifierCamila = await prisma.purifier.create({
    data: {
      customerId: customer2.id,
      addressId: addrCamila?.id,
      purifierModelId: purifierSoftStar.id,
      serialNumber: 'EVER-STAR-2025-998',
      nickname: 'Purificador Consultório Dermatologia',
      locationInProperty: 'Copa dos Médicos - Sala 804',
      voltage: '220V',
      installationDate: past6Months,
      cycleMonths: 6,
      lastReplacementDate: past6Months,
      nextReplacementDate: nextMonth,
      filterStatus: FilterStatus.ALERTA_15_DIAS,
    }
  });

  const addrPitágoras = await prisma.customerAddress.findFirst({ where: { customerId: customer1.id } });
  const purifierPitagoras = await prisma.purifier.create({
    data: {
      customerId: customer1.id,
      addressId: addrPitágoras?.id,
      purifierModelId: purifierIBBLFR600.id,
      serialNumber: 'IBBL-FR600-SLZ-041',
      nickname: 'Bebedouro Central Cantina dos Alunos',
      locationInProperty: 'Cantina do Bloco A - Térreo',
      voltage: '220V',
      installationDate: new Date(now.getTime() - 210 * 24 * 60 * 60 * 1000),
      cycleMonths: 6,
      lastReplacementDate: new Date(now.getTime() - 210 * 24 * 60 * 60 * 1000),
      nextReplacementDate: expiredDate,
      filterStatus: FilterStatus.VENCIDO,
    }
  });

  // ==========================================
  // 5. TÉCNICOS & FROTA DE SÃO LUÍS
  // ==========================================
  console.log('🏍️ Registrando técnicos e frota de atendimento...');
  const vehicleMoto1 = await prisma.fleetVehicle.create({
    data: {
      plate: 'ROA-4H20',
      model: 'Honda CG 160 Cargo',
      brand: 'Honda',
      year: 2024,
      currentKm: 14850,
      lastMaintenanceKm: 12000,
    }
  });

  const techCarlos = await prisma.technician.create({
    data: {
      code: 'TEC-01',
      name: 'Carlos Eduardo Mendes',
      document: '840.112.553-90',
      phone: '(98) 98400-1122',
      cnhCategory: 'AB',
      currentStatus: TechnicianStatus.DISPONIVEL,
      currentLatitude: -2.5028,
      currentLongitude: -44.2789,
      lastLocationAt: now,
      activeVehicleId: vehicleMoto1.id,
    }
  });

  const techRafael = await prisma.technician.create({
    data: {
      code: 'TEC-02',
      name: 'Rafael Souza Costa',
      document: '671.309.444-12',
      phone: '(98) 98400-3344',
      cnhCategory: 'B',
      currentStatus: TechnicianStatus.EM_ROTA,
      currentLatitude: -2.4980,
      currentLongitude: -44.2380,
      lastLocationAt: now,
    }
  });

  // ==========================================
  // 6. ESTOQUE: MATRIZ VS ESTOQUE DOS TÉCNICOS
  // ==========================================
  console.log('📦 Configurando múltiplos locais de estoque (Matriz vs Carro/Moto)...');
  const locMatriz = await prisma.stockLocation.create({
    data: {
      code: 'LOC-MATRIZ-SLZ',
      name: 'Depósito Matriz - Jardim Renascença',
      type: StockLocationType.LOJA_MATRIZ,
      address: 'Rua das Camélias, Qd. 14, Renascença II, São Luís - MA',
    }
  });

  const locCarlosMoto = await prisma.stockLocation.create({
    data: {
      code: 'LOC-MOTO-CARLOS',
      name: 'Estoque Móvel Moto 01 (Carlos Eduardo)',
      type: StockLocationType.VEICULO_TECNICO,
      technicianId: techCarlos.id,
    }
  });

  // Itens em Estoque (Valores em Centavos)
  const itemRefillIBBL = await prisma.stockItem.create({
    data: {
      sku: 'REF-IBBL-C3',
      name: 'Refil Purificador IBBL Girou Trocou C+3',
      description: 'Refil original bacteriostático para linha FR600 e FRQ600',
      category: 'REFIL',
      refillModelId: refillIBBLC3.id,
      minStockAlert: 15,
      maxStockLevel: 120,
      costPriceCents: 6500,  // R$ 65,00
      salePriceCents: 14500, // R$ 145,00
    }
  });

  const itemRefillEverest = await prisma.stockItem.create({
    data: {
      sku: 'REF-SOFT-2X',
      name: 'Refil Original 2X Everest Soft',
      description: 'Elemento filtrante com dupla filtragem para linha Soft',
      category: 'REFIL',
      refillModelId: refillSoftEverest2x.id,
      minStockAlert: 10,
      maxStockLevel: 80,
      costPriceCents: 9000,  // R$ 90,00
      salePriceCents: 19000, // R$ 190,00
    }
  });

  // Saldos por Localização
  await prisma.stockBalance.createMany({
    data: [
      { stockItemId: itemRefillIBBL.id, stockLocationId: locMatriz.id, quantity: 48, availableQty: 48 },
      { stockItemId: itemRefillIBBL.id, stockLocationId: locCarlosMoto.id, quantity: 6, availableQty: 6 },
      { stockItemId: itemRefillEverest.id, stockLocationId: locMatriz.id, quantity: 32, availableQty: 32 },
      { stockItemId: itemRefillEverest.id, stockLocationId: locCarlosMoto.id, quantity: 4, availableQty: 4 },
    ]
  });

  // ==========================================
  // 7. OS 7 PERFIS OBRIGATÓRIOS DE USUÁRIOS
  // ==========================================
  console.log('👥 Criando os 7 perfis de usuário obrigatórios para controle de acesso...');

  // 1. Administrador (Acesso total)
  const adminUser = await prisma.user.create({
    data: {
      name: 'Dr. Ernesto Silva (Administrador)',
      email: 'admin@doctoragua.com.br',
      passwordHash: DEFAULT_PASSWORD_HASH,
      phone: '(98) 98800-0001',
      role: UserRole.ADMIN,
      active: true,
      lastLoginAt: now,
    }
  });

  // 2. Gerente (Gestão operacional, aprovações, relatórios e auditoria)
  const gerenteUser = await prisma.user.create({
    data: {
      name: 'Juliana Vasconcelos (Gerente)',
      email: 'gerente@doctoragua.com.br',
      passwordHash: DEFAULT_PASSWORD_HASH,
      phone: '(98) 98800-0002',
      role: UserRole.GERENTE,
      active: true,
    }
  });

  // 3. Atendente/Vendedor (Clientes, CRM, Orçamentos, Vendas, WhatsApp, OS)
  const atendenteUser = await prisma.user.create({
    data: {
      name: 'Beatriz Almeida (Atendente / Comercial)',
      email: 'atendente@doctoragua.com.br',
      passwordHash: DEFAULT_PASSWORD_HASH,
      phone: '(98) 98800-0003',
      role: UserRole.ATENDENTE_VENDEDOR,
      active: true,
    }
  });

  // 4. Financeiro (Contas a pagar/receber, conciliação, notas fiscais)
  const financeiroUser = await prisma.user.create({
    data: {
      name: 'Rodrigo Medeiros (Financeiro)',
      email: 'financeiro@doctoragua.com.br',
      passwordHash: DEFAULT_PASSWORD_HASH,
      phone: '(98) 98800-0004',
      role: UserRole.FINANCEIRO,
      active: true,
    }
  });

  // 5. Estoquista (Entrada/saída de mercadorias, conferência vans e refis)
  const estoquistaUser = await prisma.user.create({
    data: {
      name: 'Lucas Barbosa (Estoquista)',
      email: 'estoque@doctoragua.com.br',
      passwordHash: DEFAULT_PASSWORD_HASH,
      phone: '(98) 98800-0005',
      role: UserRole.ESTOQUISTA,
      active: true,
    }
  });

  // 6. Técnico (Acesso mobile restrito apenas aos próprios atendimentos)
  const tecnicoUser = await prisma.user.create({
    data: {
      name: 'Carlos Eduardo Mendes (Técnico Campo)',
      email: 'tecnico@doctoragua.com.br',
      passwordHash: DEFAULT_PASSWORD_HASH,
      phone: '(98) 98400-1122',
      role: UserRole.TECNICO,
      technicianId: techCarlos.id,
      active: true,
    }
  });

  // 7. Cliente (Portal do cliente: ver seus purificadores e trocas)
  const clienteUser = await prisma.user.create({
    data: {
      name: 'Dra. Camila Ribeiro (Cliente)',
      email: 'cliente@doctoragua.com.br',
      passwordHash: DEFAULT_PASSWORD_HASH,
      phone: '(98) 98711-5533',
      role: UserRole.CLIENTE,
      customerId: customer2.id,
      active: true,
    }
  });

  // Configuração padrão de permissões por perfil (RBAC)
  for (const perm of createdPermissions) {
    // Admin: Tudo permitido
    await prisma.rolePermission.create({
      data: {
        role: UserRole.ADMIN,
        permissionId: perm.id,
        canView: true,
        canCreate: true,
        canEdit: true,
        canDelete: true,
        canApprove: true,
      }
    });

    // Gerente: View, Create, Edit, Approve (Delete apenas em módulos específicos)
    await prisma.rolePermission.create({
      data: {
        role: UserRole.GERENTE,
        permissionId: perm.id,
        canView: true,
        canCreate: true,
        canEdit: true,
        canDelete: perm.module === 'CLIENTES_CRM' || perm.module === 'ORDENS_SERVICO',
        canApprove: true,
      }
    });

    // Técnico: View e Edit estritamente em Ordens de Serviço e Agenda
    const isTechModule = perm.module === 'ORDENS_SERVICO' || perm.module === 'AGENDA_ROTAS' || perm.module === 'PURIFICADORES_REFIS';
    await prisma.rolePermission.create({
      data: {
        role: UserRole.TECNICO,
        permissionId: perm.id,
        canView: isTechModule,
        canCreate: false,
        canEdit: isTechModule,
        canDelete: false,
        canApprove: false,
      }
    });

    // Cliente: View restrita ao Portal do Cliente
    await prisma.rolePermission.create({
      data: {
        role: UserRole.CLIENTE,
        permissionId: perm.id,
        canView: perm.module === 'PORTAL_CLIENTE',
        canCreate: perm.module === 'PORTAL_CLIENTE',
        canEdit: false,
        canDelete: false,
        canApprove: false,
      }
    });
  }

  // ==========================================
  // 8. ORDENS DE SERVIÇO & MATERIAIS DE ESTOQUE
  // ==========================================
  console.log('📋 Gerando Ordens de Serviço com valores em centavos e laudos TDS...');
  const workOrder1 = await prisma.workOrder.create({
    data: {
      code: 'OS-2026-0849',
      customerId: customer1.id,
      addressId: addrPitágoras?.id,
      purifierId: purifierPitagoras.id,
      type: WorkOrderType.TROCA_REFIL,
      status: WorkOrderStatus.EM_ATENDIMENTO,
      priority: WorkOrderPriority.ALTA,
      scheduledDate: now,
      scheduledPeriod: ScheduledPeriod.MANHA,
      startedAt: new Date(now.getTime() - 45 * 60 * 1000),
      assignedTechId: techCarlos.id,
      createdById: adminUser.id,
      description: 'Substituição preventiva de refil vencido na cantina do Colégio Pitágoras Turu.',
      waterPressureBar: 2.4,
      tdsPpmInput: 185.0,
      tdsPpmOutput: 18.0, // Retenção eficiente
      leakCheckPassed: true,
      sanitizationDone: true,
      laborCostCents: 5000,     // R$ 50,00
      materialsCostCents: 14500, // R$ 145,00
      totalCents: 19500,        // R$ 195,00
      materialsUsed: {
        create: [
          {
            stockItemId: itemRefillIBBL.id,
            stockLocationId: locCarlosMoto.id,
            quantity: 1,
            unitCostCents: 6500,
            unitPriceCents: 14500,
            totalCents: 14500,
          }
        ]
      },
      checklists: {
        create: [
          { itemKey: 'ESTANQUEIDADE', itemLabel: 'Teste de vedação e mangueiras 1/4', isChecked: true },
          { itemKey: 'TESTE_TDS', itemLabel: 'Aferição de Pureza da Água (TDS ppm)', isChecked: true },
          { itemKey: 'HIGIENIZACAO', itemLabel: 'Sanitização da bica e reservatório com ácido cítrico', isChecked: true },
        ]
      }
    }
  });

  // ==========================================
  // 9. FINANCEIRO & ERP (EM CENTAVOS)
  // ==========================================
  console.log('💰 Criando transações financeiras integradas em centavos...');
  const contaBB = await prisma.financialAccount.create({
    data: {
      name: 'Banco do Brasil - Conta Jurídica Matriz',
      bankName: 'Banco do Brasil',
      agency: '1612-8',
      accountNumber: '40219-5',
      initialBalanceCents: 2447000, // R$ 24.470,00
      currentBalanceCents: 2447000,
    }
  });

  await prisma.financialTransaction.create({
    data: {
      code: 'FIN-2026-0849',
      type: FinancialType.RECEITA,
      category: FinancialCategory.TROCA_REFIL,
      accountId: contaBB.id,
      customerId: customer1.id,
      workOrderId: workOrder1.id,
      description: 'Receita Troca de Refil IBBL C+3 — Colégio Pitágoras Turu (OS-2026-0849)',
      amountCents: 19500, // R$ 195,00
      netAmountCents: 19500,
      dueDate: now,
      status: FinancialStatus.PENDENTE,
      paymentMethod: PaymentMethod.FATURAMENTO_BOLETO_PJ,
    }
  });

  // ==========================================
  // 10. TRILHA DE AUDITORIA INICIAL
  // ==========================================
  console.log('📝 Registrando logs de auditoria inicial...');
  await prisma.auditLog.createMany({
    data: [
      {
        userId: adminUser.id,
        actorName: adminUser.name,
        actorRole: 'ADMIN',
        action: 'SEED_INITIALIZATION',
        entity: 'SystemDatabase',
        entityId: 'POSTGRESQL-16-SLZ',
        newValuesJson: JSON.stringify({ message: 'Seed de São Luís inicializado com sucesso', version: '2026.11' }),
        ipAddress: '127.0.0.1',
      },
      {
        userId: adminUser.id,
        actorName: adminUser.name,
        actorRole: 'ADMIN',
        action: 'USER_CREATED',
        entity: 'User',
        entityId: tecnicoUser.id,
        newValuesJson: JSON.stringify({ email: tecnicoUser.email, role: 'TECNICO', name: tecnicoUser.name }),
        ipAddress: '187.120.44.10',
      }
    ]
  });

  console.log('✅ Seed finalizado com sucesso! Todas as tabelas e perfis populados.');
}

main()
  .catch((e) => {
    console.error('❌ Erro no seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
