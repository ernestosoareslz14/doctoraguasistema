/**
 * Doctor Água 360 — Design System Tokens (ERP Corporativo)
 * Fonte única de verdade para cores institucionais, semânticas, tipografia, raios e densidade.
 */

export const DESIGN_TOKENS = {
  brand: {
    petrolDeep: '#003B4F',
    petrolPrimary: '#006282',
    petrolHover: '#004E68',
    petrolTint: '#E6F4F8',
    petrolBorder: '#B3DCE8',
    accentCyan: '#0891B2',
  },
  neutral: {
    bgCanvas: '#F4F6F8',
    bgSubtle: '#F8FAFC',
    surface: '#FFFFFF',
    border: '#DDE3EA',
    borderStrong: '#CBD5E1',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#64748B',
    placeholder: '#94A3B8',
  },
  semantic: {
    success: { text: '#047857', bg: '#ECFDF5', border: '#A7F3D0', dot: '#059669' },
    warning: { text: '#B45309', bg: '#FFFBEB', border: '#FDE68A', dot: '#D97706' },
    danger: { text: '#B91C1C', bg: '#FEF2F2', border: '#FECACA', dot: '#DC2626' },
    info: { text: '#006282', bg: '#E6F4F8', border: '#B3DCE8', dot: '#006282' },
    neutral: { text: '#475569', bg: '#F1F5F9', border: '#DDE3EA', dot: '#64748B' },
  },
  typography: {
    fontFamily: "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    scale: {
      pageTitle: '1.25rem', // 20px
      sectionTitle: '0.9375rem', // 15px
      cardTitle: '0.875rem', // 14px
      body: '0.8125rem', // 13px
      caption: '0.75rem', // 12px
      micro: '0.6875rem', // 11px
      kpiValue: '1.5rem', // 24px
    },
  },
  radii: {
    badge: '0.25rem', // 4px
    control: '0.375rem', // 6px (botões, inputs, selects, tabs)
    surface: '0.5rem', // 8px (cards, tabelas, modais)
  },
  shadows: {
    none: 'none',
    subtle: '0 1px 2px 0 rgba(15, 23, 42, 0.04)',
    popover: '0 4px 12px -2px rgba(15, 23, 42, 0.08), 0 2px 4px -2px rgba(15, 23, 42, 0.04)',
    modal: '0 12px 28px -6px rgba(15, 23, 42, 0.16)',
  },
} as const;
