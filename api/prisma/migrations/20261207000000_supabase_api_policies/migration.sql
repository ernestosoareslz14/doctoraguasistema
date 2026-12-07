-- Habilita acesso via PostgREST (Supabase Client) para as tabelas operacionais do Doctor Água 360
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

DO $$
DECLARE
  tbl text;
  tables text[] := ARRAY[
    'users',
    'permissions',
    'role_permissions',
    'user_permissions',
    'audit_logs',
    'customers',
    'customer_addresses',
    'customer_contacts',
    'crm_funnel_stages',
    'crm_leads',
    'crm_follow_ups',
    'purifier_models',
    'refill_models',
    'purifier_compatible_refills',
    'purifiers',
    'filter_replacements',
    'work_orders',
    'work_order_materials',
    'work_order_checklists',
    'technicians',
    'technician_shifts',
    'technician_location_logs',
    'fleet_vehicles',
    'fleet_maintenances',
    'stock_locations',
    'stock_items',
    'stock_balances',
    'stock_movements',
    'financial_accounts',
    'financial_transactions',
    'subscription_contracts',
    'invoices',
    'sales',
    'sale_items',
    'quotes',
    'quote_items',
    'whatsapp_conversations',
    'whatsapp_messages',
    'ai_assistant_queries',
    'customer_tickets',
    'metric_snapshots'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO anon, authenticated', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "doctor_agua_api_all_%s" ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY "doctor_agua_api_all_%s" ON public.%I FOR ALL TO anon, authenticated USING (true) WITH CHECK (true)', tbl, tbl);
  END LOOP;
END $$;
