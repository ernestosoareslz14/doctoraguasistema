import React, { useMemo, useState } from 'react';
import {
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Save,
  FileSpreadsheet,
  ShieldAlert,
  Play,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  DuplicateHandlingMode,
  IMPORT_ENTITY_SPECS,
  IMPORT_TEMPLATES_STORAGE_KEY,
  ImportEntityType,
  ImportMappingTemplate,
  buildErrorSpreadsheetCsv,
  buildImportTemplateWorkbook,
  parseSpreadsheetData,
  suggestInitialMapping,
  validateImportRows,
} from '../../services/dataImportService';

export const DataImportPanel: React.FC = () => {
  const {
    currentUser,
    customers,
    purifiers,
    stock,
    workOrders,
    financialTransactions,
    canUndoLastImport,
    lastImportInfo,
    executeDataImportAction,
    undoLastDataImportAction,
    showToast,
  } = useApp();

  const [entityType, setEntityType] = useState<ImportEntityType>('CLIENTES');
  const [duplicateMode, setDuplicateMode] = useState<DuplicateHandlingMode>('ONLY_NEW');
  const [fileName, setFileName] = useState<string>('');
  const [fileHeaders, setFileHeaders] = useState<string[]>([]);
  const [fileRows, setFileRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [templateName, setTemplateName] = useState<string>('');
  const [savedTemplates, setSavedTemplates] = useState<ImportMappingTemplate[]>(() => {
    try {
      const raw = localStorage.getItem(IMPORT_TEMPLATES_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [lastResult, setLastResult] = useState<{
    imported: number;
    updated: number;
    ignored: number;
    errors: number;
  } | null>(null);

  if (currentUser?.role !== 'ADMIN') {
    return (
      <div className="bg-white rounded-lg border border-rose-200 p-8 text-center space-y-2 text-xs">
        <ShieldAlert className="w-8 h-8 text-rose-600 mx-auto" />
        <div className="font-bold text-slate-900">Acesso Restrito ao Administrador</div>
        <p className="text-slate-600">
          A importação de dados legados (Field Control e QuantoSobra) é permitida somente ao Administrador.
        </p>
      </div>
    );
  }

  const spec = IMPORT_ENTITY_SPECS[entityType];
  const entityTemplates = savedTemplates.filter((t) => t.entityType === entityType);

  const validation = useMemo(() => {
    if (fileRows.length === 0) return null;
    return validateImportRows({
      entityType,
      rows: fileRows,
      mapping,
      duplicateMode,
      existingData: {
        customers,
        purifiers,
        stock,
        workOrders,
        financialTransactions,
      },
    });
  }, [entityType, fileRows, mapping, duplicateMode, customers, purifiers, stock, workOrders, financialTransactions]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setLastResult(null);

    try {
      const buf = await file.arrayBuffer();
      const parsed = parseSpreadsheetData(buf);
      setFileHeaders(parsed.headers);
      setFileRows(parsed.rows);
      setMapping(suggestInitialMapping(entityType, parsed.headers));
      showToast(`${parsed.rows.length} linha(s) carregadas de '${file.name}'.`, 'info');
    } catch {
      showToast('Não foi possível ler o arquivo. Envie CSV ou Excel (.xlsx) válido.', 'error');
    }
  };

  const handleDownloadModel = () => {
    const bytes = buildImportTemplateWorkbook(entityType);
    const blob = new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `modelo-importacao-${entityType.toLowerCase()}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadErrors = () => {
    if (!validation || validation.errorCount === 0) return;
    const csv = buildErrorSpreadsheetCsv(validation);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `erros-importacao-${entityType.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveTemplate = () => {
    if (!templateName.trim()) {
      showToast('Informe um nome para salvar o modelo de mapeamento.', 'alert');
      return;
    }
    const next: ImportMappingTemplate[] = [
      {
        id: `tpl-${Date.now()}`,
        name: templateName.trim(),
        entityType,
        mapping,
        savedAt: new Date().toISOString(),
      },
      ...savedTemplates,
    ];
    setSavedTemplates(next);
    localStorage.setItem(IMPORT_TEMPLATES_STORAGE_KEY, JSON.stringify(next));
    setTemplateName('');
    showToast('Modelo de mapeamento salvo para reutilização.', 'success');
  };

  const handleCommitImport = () => {
    if (!validation) return;
    const res = executeDataImportAction(entityType, validation);
    setLastResult(res);
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Cabeçalho e Desfazer */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#006282] flex items-center gap-1.5">
            <FileSpreadsheet className="w-4 h-4" />
            Migração Field Control & QuantoSobra
          </div>
          <h2 className="text-base font-bold text-slate-900 mt-0.5">
            Importação em Lote (CSV / Excel .xlsx)
          </h2>
          <p className="text-slate-500">
            Mapeie colunas, valide CPF/CNPJ, datas, valores e duplicidades antes de gravar e recalcule automaticamente a troca de refil dos equipamentos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadModel}
            className="px-3.5 py-2 bg-[#E6F4F8] text-[#006282] border border-[#B3DCE8] rounded-lg font-semibold hover:bg-cyan-100 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Baixar Planilha Modelo (.xlsx)
          </button>

          {canUndoLastImport && (
            <button
              type="button"
              onClick={() => {
                undoLastDataImportAction();
                setLastResult(null);
              }}
              className="px-3.5 py-2 bg-rose-50 text-rose-700 border border-rose-200 rounded-lg font-semibold hover:bg-rose-100 flex items-center gap-1.5"
              title={`Desfazer última importação (${lastImportInfo?.entityType})`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Desfazer Última Importação
            </button>
          )}
        </div>
      </div>

      {/* Passo 1: Tipo + Arquivo + Modo Duplicados */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] p-5 shadow-xs grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block font-bold text-slate-700 mb-1">1. Entidade de Importação</label>
          <select
            value={entityType}
            onChange={(e) => {
              const nextType = e.target.value as ImportEntityType;
              setEntityType(nextType);
              setFileRows([]);
              setFileHeaders([]);
              setMapping({});
              setLastResult(null);
            }}
            className="w-full p-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
          >
            {Object.entries(IMPORT_ENTITY_SPECS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label} ({v.legacyHint})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">2. Arquivo CSV ou Excel (.xlsx)</label>
          <label className="w-full p-2.5 border border-dashed border-[#006282] rounded-lg bg-[#E6F4F8]/40 hover:bg-[#E6F4F8] cursor-pointer flex items-center justify-center gap-2 font-semibold text-[#006282]">
            <Upload className="w-4 h-4" />
            <span className="truncate">{fileName || 'Selecionar arquivo .csv ou .xlsx'}</span>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">3. Tratamento de Existentes</label>
          <select
            value={duplicateMode}
            onChange={(e) => setDuplicateMode(e.target.value as DuplicateHandlingMode)}
            className="w-full p-2.5 border border-slate-300 rounded-lg bg-white"
          >
            <option value="ONLY_NEW">Só inserir novos (ignorar existentes)</option>
            <option value="UPDATE_EXISTING">Atualizar registros existentes</option>
          </select>
        </div>
      </div>

      {/* Passo 2: Mapeamento de Colunas + Modelos Salvos */}
      {fileHeaders.length > 0 && (
        <div className="bg-white rounded-lg border border-[#DDE3EA] p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Mapeamento de Colunas ({spec.label})</h3>
              <p className="text-slate-500">Associe cada campo do sistema a uma coluna do arquivo enviado.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {entityTemplates.length > 0 && (
                <select
                  onChange={(e) => {
                    const tpl = entityTemplates.find((t) => t.id === e.target.value);
                    if (tpl) setMapping(tpl.mapping);
                  }}
                  className="p-2 border border-slate-300 rounded-lg bg-white text-[11px]"
                  defaultValue=""
                >
                  <option value="" disabled>Carregar modelo salvo...</option>
                  {entityTemplates.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              )}
              <input
                type="text"
                placeholder="Nome do modelo..."
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                className="p-2 border border-slate-300 rounded-lg text-[11px]"
              />
              <button
                type="button"
                onClick={handleSaveTemplate}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-lg flex items-center gap-1"
              >
                <Save className="w-3.5 h-3.5" />
                Salvar Modelo
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {spec.fields.map((field) => (
              <div key={field.key} className="p-2.5 rounded-lg bg-slate-50 border border-[#DDE3EA]">
                <label className="block font-semibold text-slate-800 mb-1">
                  {field.label} {field.required && <span className="text-rose-600">*</span>}
                </label>
                <select
                  value={mapping[field.key] || ''}
                  onChange={(e) => setMapping((prev) => ({ ...prev, [field.key]: e.target.value }))}
                  className="w-full p-1.5 border border-slate-300 rounded-lg bg-white text-[11px]"
                >
                  <option value="">-- Não mapeado --</option>
                  {fileHeaders.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Passo 3: Pré-visualização e Validação */}
      {validation && (
        <div className="bg-white rounded-lg border border-[#DDE3EA] p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 da-tabular">
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                Novos: {validation.newCount}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-cyan-100 text-[#006282] font-bold">
                Atualizar: {validation.updateCount}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">
                Ignorados: {validation.ignoredCount}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-bold">
                Com Erro: {validation.errorCount}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {validation.errorCount > 0 && (
                <button
                  type="button"
                  onClick={handleDownloadErrors}
                  className="px-3 py-2 bg-rose-50 text-rose-700 border border-rose-200 rounded-lg font-semibold hover:bg-rose-100 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar Planilha de Erros ({validation.errorCount})
                </button>
              )}
              <button
                type="button"
                disabled={validation.newCount + validation.updateCount === 0}
                onClick={handleCommitImport}
                className="px-4 py-2 bg-[#006282] hover:bg-[#004d66] disabled:bg-slate-300 text-white font-bold rounded-lg flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5" />
                Confirmar Importação em Lote
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-[#DDE3EA] rounded-lg max-h-72 overflow-y-auto">
            <table className="w-full text-left text-[11px] border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-[#DDE3EA] text-slate-500 uppercase text-[10px]">
                  <th className="py-2 px-3">Linha</th>
                  <th className="py-2 px-3">Ação</th>
                  <th className="py-2 px-3">Dados Mapeados</th>
                  <th className="py-2 px-3">Validação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {validation.rows.slice(0, 50).map((r) => (
                  <tr key={r.rowNumber} className={r.action === 'ERROR' ? 'bg-rose-50/50' : ''}>
                    <td className="py-2 px-3 da-tabular font-bold">{r.rowNumber}</td>
                    <td className="py-2 px-3 font-bold">{r.action}</td>
                    <td className="py-2 px-3 da-tabular text-slate-600 max-w-md truncate">
                      {JSON.stringify(r.mappedData)}
                    </td>
                    <td className="py-2 px-3">
                      {r.errors.length > 0 ? (
                        <span className="text-rose-700 font-semibold flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          {r.errors.join(' | ')}
                        </span>
                      ) : (
                        <span className="text-emerald-700 font-semibold flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Válido
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Relatório Final da Importação */}
      {lastResult && (
        <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950 flex flex-wrap items-center justify-between gap-2">
          <div className="font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Relatório Final: {lastResult.imported} importado(s), {lastResult.updated} atualizado(s), {lastResult.ignored} ignorado(s), {lastResult.errors} com erro.
          </div>
        </div>
      )}
    </div>
  );
};
