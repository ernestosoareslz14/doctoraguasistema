import React, { useState } from 'react';
import { 
  Users, X, Plus, Trash2, MapPin, Phone, Building2, User, 
  ShieldCheck, AlertCircle, CheckCircle2, FileText, Sparkles 
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { 
  validateDocument, formatDocument, formatPhone, formatCEP,
  SAO_LUIS_DISTRICTS, PURIFIER_CATALOG
} from '../../utils/customerEquipmentUtils';
import { CustomerAddress, CustomerContact, CustomerOrigin } from '../../types';

interface AddressDraft {
  id: string;
  type: 'INSTALACAO' | 'COBRANCA' | 'COMERCIAL' | 'RESIDENCIAL' | 'FILIAL';
  street: string;
  number: string;
  complement?: string;
  district: string;
  city: string;
  state: string;
  zipCode: string;
  referencePoint?: string;
  isPrimary: boolean;
}

interface ContactDraft {
  id: string;
  type: 'WHATSAPP' | 'TELEFONE' | 'FINANCEIRO' | 'TECNICO' | 'RECADO';
  name: string;
  phone: string;
  email?: string;
  role?: string;
  isPrimary: boolean;
}

export const NewCustomerModal: React.FC = () => {
  const { isNewCustomerModalOpen, setIsNewCustomerModalOpen, addCustomer, addPurifier } = useApp();

  // Basic Info State
  const [type, setType] = useState<'PESSOA_FISICA' | 'PESSOA_JURIDICA'>('PESSOA_FISICA');
  const [name, setName] = useState('');
  const [tradeName, setTradeName] = useState('');
  const [document, setDocument] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneSecondary, setPhoneSecondary] = useState('');
  const [email, setEmail] = useState('');
  const [origin, setOrigin] = useState<CustomerOrigin>('WHATSAPP');
  const [consentCommunication, setConsentCommunication] = useState(true);
  const [consentWhatsapp, setConsentWhatsapp] = useState(true);
  const [consentEmail, setConsentEmail] = useState(false);
  const [consentSms, setConsentSms] = useState(false);
  const [consentOrigin, setConsentOrigin] = useState('CADASTRO_LOJA');
  const [notes, setNotes] = useState('');

  // Multiple Addresses State
  const [addresses, setAddresses] = useState<AddressDraft[]>([
    {
      id: 'addr-draft-1',
      type: 'INSTALACAO',
      street: 'Av. Colares Moreira',
      number: '440',
      complement: 'Edifício Monumental, Sala 301',
      district: 'Jardim Renascença',
      city: 'São Luís',
      state: 'MA',
      zipCode: '65075-650',
      referencePoint: 'Em frente ao Tropical Shopping',
      isPrimary: true,
    }
  ]);

  // Multiple Contacts State
  const [contacts, setContacts] = useState<ContactDraft[]>([
    {
      id: 'cont-draft-1',
      type: 'WHATSAPP',
      name: '',
      phone: '',
      email: '',
      role: 'Responsável Direto',
      isPrimary: true,
    }
  ]);

  // Optional Equipment Quick-Attach
  const [attachEquipment, setAttachEquipment] = useState(false);
  const [eqBrand, setEqBrand] = useState('Everest Soft');
  const [eqModel, setEqModel] = useState('Soft Star Refrigerado');
  const [eqSerial, setEqSerial] = useState('');
  const [eqLocation, setEqLocation] = useState('Cozinha');
  const [eqCycleMonths, setEqCycleMonths] = useState(6);
  const [eqLastReplacementDate, setEqLastReplacementDate] = useState(new Date().toISOString().split('T')[0]);
  const [eqRefillModel, setEqRefillModel] = useState('Refil 2 em 1 Original Everest');

  // Validation feedback
  const [docTouched, setDocTouched] = useState(false);
  const [activeTab, setActiveTab] = useState<'dados' | 'enderecos' | 'contatos' | 'equipamento'>('dados');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isNewCustomerModalOpen) return null;

  // Real check-digit validation
  const docValidation = validateDocument(document, type);
  const isDocValid = document.length > 0 && docValidation.valid;

  const handleDocumentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const formatted = formatDocument(raw, type);
    setDocument(formatted);
    setDocTouched(true);
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhone(formatPhone(e.target.value));
  };

  // Address Actions
  const handleAddAddress = () => {
    const newAddr: AddressDraft = {
      id: `addr-draft-${Date.now()}`,
      type: addresses.length === 0 ? 'INSTALACAO' : 'FILIAL',
      street: '',
      number: '',
      complement: '',
      district: 'Jardim Renascença',
      city: 'São Luís',
      state: 'MA',
      zipCode: '',
      referencePoint: '',
      isPrimary: addresses.length === 0,
    };
    setAddresses(prev => [...prev, newAddr]);
  };

  const handleRemoveAddress = (id: string) => {
    if (addresses.length <= 1) return;
    setAddresses(prev => prev.filter(a => a.id !== id));
  };

  const handleUpdateAddress = (id: string, field: keyof AddressDraft, value: any) => {
    setAddresses(prev => prev.map(a => {
      if (a.id === id) {
        if (field === 'zipCode') {
          return { ...a, [field]: formatCEP(value) };
        }
        return { ...a, [field]: value };
      }
      return a;
    }));
  };

  // Contact Actions
  const handleAddContact = () => {
    const newCont: ContactDraft = {
      id: `cont-draft-${Date.now()}`,
      type: 'WHATSAPP',
      name: '',
      phone: '',
      email: '',
      role: '',
      isPrimary: false,
    };
    setContacts(prev => [...prev, newCont]);
  };

  const handleRemoveContact = (id: string) => {
    if (contacts.length <= 1) return;
    setContacts(prev => prev.filter(c => c.id !== id));
  };

  const handleUpdateContact = (id: string, field: keyof ContactDraft, value: any) => {
    setContacts(prev => prev.map(c => {
      if (c.id === id) {
        if (field === 'phone') {
          return { ...c, [field]: formatPhone(value) };
        }
        return { ...c, [field]: value };
      }
      return c;
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim()) {
      setErrorMsg('Informe o nome do cliente ou razão social.');
      setActiveTab('dados');
      return;
    }

    if (!isDocValid) {
      setErrorMsg(docValidation.error || 'Documento (CPF/CNPJ) inválido.');
      setActiveTab('dados');
      return;
    }

    if (!phone.trim() || phone.length < 10) {
      setErrorMsg('Informe o telefone/WhatsApp principal com DDD (98).');
      setActiveTab('dados');
      return;
    }

    if (addresses.some(a => !a.street.trim() || !a.number.trim())) {
      setErrorMsg('Todos os endereços cadastrados devem ter logradouro e número.');
      setActiveTab('enderecos');
      return;
    }

    // Preparar dados do cliente
    const primaryAddress = addresses.find(a => a.isPrimary) || addresses[0];

    const customerAddresses: CustomerAddress[] = addresses.map((a, idx) => ({
      id: `addr-${Date.now()}-${idx + 1}`,
      customerId: '',
      type: a.type,
      street: a.street.trim(),
      number: a.number.trim(),
      complement: a.complement?.trim(),
      district: a.district,
      city: a.city,
      state: a.state,
      zipCode: a.zipCode,
      referencePoint: a.referencePoint?.trim(),
      isPrimary: a.isPrimary,
    }));

    const customerContacts: CustomerContact[] = contacts.map((c, idx) => ({
      id: `cont-${Date.now()}-${idx + 1}`,
      customerId: '',
      type: c.type,
      name: c.name.trim() || name.trim(),
      phone: c.phone.trim() || phone.trim(),
      email: c.email?.trim() || email.trim(),
      role: c.role?.trim(),
      isPrimary: c.isPrimary,
    }));

    const newCustomer = addCustomer({
      type,
      name: name.trim(),
      tradeName: type === 'PESSOA_JURIDICA' ? tradeName.trim() : undefined,
      document: document.trim(),
      phone: phone.trim(),
      phoneSecondary: phoneSecondary.trim() || undefined,
      email: email.trim() || undefined,
      street: primaryAddress.street.trim(),
      number: primaryAddress.number.trim(),
      complement: primaryAddress.complement?.trim(),
      district: primaryAddress.district,
      city: 'São Luís',
      state: 'MA',
      zipCode: primaryAddress.zipCode,
      referencePoint: primaryAddress.referencePoint?.trim(),
      origin,
      consentCommunication: consentWhatsapp || consentEmail || consentSms || consentCommunication,
      consentWhatsapp,
      consentEmail,
      consentSms,
      consentDate: new Date().toISOString(),
      consentOrigin,
      notes: notes.trim() || undefined,
      addresses: customerAddresses,
      contacts: customerContacts,
    });

    // Se optou por vincular purificador de imediato
    if (attachEquipment && newCustomer) {
      addPurifier({
        customerId: newCustomer.id,
        customerName: newCustomer.name,
        addressId: customerAddresses[0]?.id,
        addressDistrict: customerAddresses[0]?.district,
        addressStreet: customerAddresses[0]?.street,
        brand: eqBrand,
        model: eqModel,
        serialNumber: eqSerial.trim() || `SN-${Math.floor(100000 + Math.random() * 900000)}`,
        installationDate: eqLastReplacementDate,
        lastReplacementDate: eqLastReplacementDate,
        cycleMonths: eqCycleMonths,
        locationInProperty: eqLocation,
        refillModel: eqRefillModel,
        voltage: '220V',
      });
    }

    setIsNewCustomerModalOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full shadow-lg border border-[#DDE3EA] overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#006282] text-white flex items-center justify-center shadow-xs">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">Novo Cadastro de Cliente & CRM</h3>
              <p className="text-xs text-slate-500">Validação oficial de CPF/CNPJ • Múltiplos Endereços • São Luís–MA</p>
            </div>
          </div>
          <button 
            onClick={() => setIsNewCustomerModalOpen(false)}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-[#DDE3EA] bg-slate-50 text-xs font-semibold px-6 gap-1 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab('dados')}
            className={`px-4 py-2.5 border-b-2 rounded-t-lg transition-all flex items-center gap-1.5 ${
              activeTab === 'dados'
                ? 'border-cyan-600 text-[#006282] bg-white shadow-xs'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            Dados Principais & Documento
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('enderecos')}
            className={`px-4 py-2.5 border-b-2 rounded-t-lg transition-all flex items-center gap-1.5 ${
              activeTab === 'enderecos'
                ? 'border-cyan-600 text-[#006282] bg-white shadow-xs'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            Endereços ({addresses.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('contatos')}
            className={`px-4 py-2.5 border-b-2 rounded-t-lg transition-all flex items-center gap-1.5 ${
              activeTab === 'contatos'
                ? 'border-cyan-600 text-[#006282] bg-white shadow-xs'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
            }`}
          >
            <Phone className="w-3.5 h-3.5" />
            Contatos ({contacts.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('equipamento')}
            className={`px-4 py-2.5 border-b-2 rounded-t-lg transition-all flex items-center gap-1.5 ${
              activeTab === 'equipamento'
                ? 'border-cyan-600 text-[#006282] bg-white shadow-xs'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Vincular Purificador {attachEquipment ? '✓' : ''}
          </button>
        </div>

        {/* Error Alert if any */}
        {errorMsg && (
          <div className="mx-6 mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-center gap-2 text-rose-700 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          {/* TAB 1: DADOS PRINCIPAIS */}
          {activeTab === 'dados' && (
            <div className="space-y-4">
              {/* Type Switcher */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setType('PESSOA_FISICA');
                    setDocument('');
                  }}
                  className={`p-3 rounded-lg border flex items-center gap-3 text-left transition-all ${
                    type === 'PESSOA_FISICA'
                      ? 'border-[#006282] bg-[#E6F4F8]/50 ring-2 ring-cyan-500/20 shadow-xs'
                      : 'border-[#DDE3EA] bg-slate-50/50 hover:bg-slate-100'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${type === 'PESSOA_FISICA' ? 'bg-[#006282] text-white' : 'bg-slate-200 text-slate-600'}`}>
                    <User className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">Pessoa Física</p>
                    <p className="text-[11px] text-slate-500">Residencial / CPF</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setType('PESSOA_JURIDICA');
                    setDocument('');
                  }}
                  className={`p-3 rounded-lg border flex items-center gap-3 text-left transition-all ${
                    type === 'PESSOA_JURIDICA'
                      ? 'border-[#006282] bg-[#E6F4F8]/50 ring-2 ring-cyan-500/20 shadow-xs'
                      : 'border-[#DDE3EA] bg-slate-50/50 hover:bg-slate-100'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${type === 'PESSOA_JURIDICA' ? 'bg-[#006282] text-white' : 'bg-slate-200 text-slate-600'}`}>
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">Pessoa Jurídica</p>
                    <p className="text-[11px] text-slate-500">Empresas, Clínicas, Escolas / CNPJ</p>
                  </div>
                </button>
              </div>

              {/* Name and Trade Name */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className={type === 'PESSOA_FISICA' ? 'md:col-span-2' : ''}>
                  <label className="font-semibold text-slate-700 block mb-1">
                    {type === 'PESSOA_JURIDICA' ? 'Razão Social *' : 'Nome Completo *'}
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder={type === 'PESSOA_JURIDICA' ? 'Ex: Restaurante Maranhense Ltda' : 'Ex: Camila Vasconcelos Ribeiro'}
                    className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282] text-slate-900 text-xs"
                    required
                  />
                </div>

                {type === 'PESSOA_JURIDICA' && (
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Nome Fantasia</label>
                    <input
                      type="text"
                      value={tradeName}
                      onChange={e => setTradeName(e.target.value)}
                      placeholder="Ex: Clínica São Marcos Renascença"
                      className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282] text-slate-900 text-xs"
                    />
                  </div>
                )}
              </div>

              {/* Document with Check Digits Algorithm Feedback */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-slate-700">
                      {type === 'PESSOA_JURIDICA' ? 'CNPJ com Dígitos Verificadores *' : 'CPF com Dígitos Verificadores *'}
                    </label>
                    {docTouched && document.length > 0 && (
                      <span className={`text-[11px] font-medium flex items-center gap-1 ${isDocValid ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {isDocValid ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {type} Válido
                          </>
                        ) : (
                          <>
                            <AlertCircle className="w-3.5 h-3.5" />
                            {docValidation.error || 'Dígito inválido'}
                          </>
                        )}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={document}
                    onChange={handleDocumentChange}
                    placeholder={type === 'PESSOA_JURIDICA' ? '08.412.981/0001-44' : '654.891.203-40'}
                    className={`w-full p-2.5 bg-slate-50 border rounded-lg font-mono text-xs focus:ring-2 transition-colors ${
                      docTouched && document.length > 0
                        ? isDocValid
                          ? 'border-emerald-400 focus:ring-emerald-500/20 focus:border-emerald-500 bg-emerald-50/20'
                          : 'border-rose-300 focus:ring-rose-500/20 focus:border-rose-500 bg-rose-50/20'
                        : 'border-[#DDE3EA] focus:ring-[#006282]/20 focus:border-[#006282]'
                    }`}
                    required
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Validação matemática estrita de dígitos verificadores (Módulo 11).
                  </p>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">WhatsApp Principal *</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={handlePhoneChange}
                    placeholder="(98) 98841-2090"
                    className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg font-mono text-xs focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282]"
                    required
                  />
                  <p className="text-[10px] text-slate-400 mt-1">Notificações automáticas do DoctorBot e lembretes de refil.</p>
                </div>
              </div>

              {/* Secondary Phone & Email */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Telefone Fixo / Secundário</label>
                  <input
                    type="text"
                    value={phoneSecondary}
                    onChange={e => setPhoneSecondary(formatPhone(e.target.value))}
                    placeholder="(98) 3235-4000"
                    className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg font-mono text-xs focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282]"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">E-mail para Faturamento / Laudos</label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="compras@empresa.com.br"
                    className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282]"
                  />
                </div>
              </div>

              {/* Origin and LGPD Consent */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Origem do Cliente (Canal)</label>
                  <select
                    value={origin}
                    onChange={e => setOrigin(e.target.value as CustomerOrigin)}
                    className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282]"
                  >
                    <option value="WHATSAPP">WhatsApp Direto</option>
                    <option value="INDICACAO">Indicação de Cliente Satisfeito</option>
                    <option value="TRAFEGO_PAGO">Google Ads / Instagram Ads</option>
                    <option value="LOJA_FISICA">Loja Física São Luís</option>
                    <option value="TECNICO_CAMPO">Prospecção Técnico em Campo</option>
                    <option value="PORTAL_WEB">Site / Formulário Web</option>
                    <option value="OUTROS">Outros Canais</option>
                  </select>
                </div>

                <div className="flex flex-col justify-end">
                  <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-[#DDE3EA] bg-slate-50/60 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consentCommunication}
                      onChange={e => setConsentCommunication(e.target.checked)}
                      className="mt-0.5 rounded text-[#006282] focus:ring-[#006282]"
                    />
                    <div>
                      <span className="font-semibold text-slate-800 block text-xs">Consentimento de Comunicação (LGPD)</span>
                      <span className="text-[10px] text-slate-500 block leading-tight">Autoriza lembretes de troca de refil e agendamentos por canal:</span>
                      <div className="flex flex-wrap gap-3 mt-1.5 text-[11px] text-slate-700">
                        <label className="inline-flex items-center gap-1">
                          <input type="checkbox" checked={consentWhatsapp} onChange={(e) => { setConsentWhatsapp(e.target.checked); setConsentCommunication(e.target.checked); }} />
                          WhatsApp
                        </label>
                        <label className="inline-flex items-center gap-1">
                          <input type="checkbox" checked={consentEmail} onChange={(e) => setConsentEmail(e.target.checked)} />
                          E-mail
                        </label>
                        <label className="inline-flex items-center gap-1">
                          <input type="checkbox" checked={consentSms} onChange={(e) => setConsentSms(e.target.checked)} />
                          SMS
                        </label>
                        <select
                          value={consentOrigin}
                          onChange={(e) => setConsentOrigin(e.target.value)}
                          className="border border-[#DDE3EA] rounded px-1.5 py-0.5 text-[10px] bg-white"
                        >
                          <option value="CADASTRO_LOJA">Origem: Loja</option>
                          <option value="WHATSAPP">Origem: WhatsApp</option>
                          <option value="CONTRATO">Origem: Contrato</option>
                          <option value="PORTAL_CLIENTE">Origem: Portal</option>
                        </select>
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Observações Gerais / Perfil de Consumo</label>
                <textarea
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  rows={2}
                  placeholder="Ex: Alta rotatividade de pessoas. Exige troca semestral rigorosa e laudo de água com TDS."
                  className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282]"
                />
              </div>
            </div>
          )}

          {/* TAB 2: MÚLTIPLOS ENDEREÇOS */}
          {activeTab === 'enderecos' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">Endereços Cadastrados</h4>
                  <p className="text-[11px] text-slate-500">
                    O cliente pode ter múltiplos locais: Matriz, Filial, Residência, etc.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddAddress}
                  className="px-3 py-1.5 rounded-lg bg-[#E6F4F8] text-[#006282] hover:bg-cyan-100 font-semibold text-xs flex items-center gap-1.5 transition-colors border border-[#B3DCE8]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  + Adicionar Outro Endereço
                </button>
              </div>

              <div className="space-y-3">
                {addresses.map((addr, idx) => (
                  <div key={addr.id} className="p-4 rounded-lg border border-[#DDE3EA] bg-slate-50/40 space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-[#DDE3EA]">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-[#006282] text-white font-bold text-[10px] flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <select
                          value={addr.type}
                          onChange={e => handleUpdateAddress(addr.id, 'type', e.target.value)}
                          className="bg-white border border-[#DDE3EA] rounded-lg px-2 py-1 text-xs font-semibold text-slate-800"
                        >
                          <option value="INSTALACAO">Endereço de Instalação</option>
                          <option value="COBRANCA">Endereço de Cobrança</option>
                          <option value="COMERCIAL">Comercial / Sede</option>
                          <option value="FILIAL">Filial / Unidade</option>
                          <option value="RESIDENCIAL">Residencial</option>
                        </select>
                        {addr.isPrimary && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            Principal
                          </span>
                        )}
                      </div>

                      {addresses.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveAddress(addr.id)}
                          className="text-slate-400 hover:text-rose-600 p-1 transition-colors"
                          title="Remover este endereço"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="md:col-span-2">
                        <label className="font-semibold text-slate-700 block mb-1">Logradouro / Avenida *</label>
                        <input
                          type="text"
                          value={addr.street}
                          onChange={e => handleUpdateAddress(addr.id, 'street', e.target.value)}
                          placeholder="Ex: Av. Colares Moreira"
                          className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg text-xs"
                          required
                        />
                      </div>

                      <div>
                        <label className="font-semibold text-slate-700 block mb-1">Número *</label>
                        <input
                          type="text"
                          value={addr.number}
                          onChange={e => handleUpdateAddress(addr.id, 'number', e.target.value)}
                          placeholder="Ex: 440 ou S/N"
                          className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg text-xs"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="font-semibold text-slate-700 block mb-1">Bairro em São Luís *</label>
                        <select
                          value={addr.district}
                          onChange={e => handleUpdateAddress(addr.id, 'district', e.target.value)}
                          className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg text-xs"
                        >
                          {SAO_LUIS_DISTRICTS.map(dist => (
                            <option key={dist} value={dist}>{dist}</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="font-semibold text-slate-700 block mb-1">Complemento</label>
                        <input
                          type="text"
                          value={addr.complement || ''}
                          onChange={e => handleUpdateAddress(addr.id, 'complement', e.target.value)}
                          placeholder="Ex: Bloco B, Apto 802 / Sala 301"
                          className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg text-xs"
                        />
                      </div>

                      <div>
                        <label className="font-semibold text-slate-700 block mb-1">CEP</label>
                        <input
                          type="text"
                          value={addr.zipCode}
                          onChange={e => handleUpdateAddress(addr.id, 'zipCode', e.target.value)}
                          placeholder="65075-650"
                          className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg font-mono text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Ponto de Referência / Orientação ao Técnico</label>
                      <input
                        type="text"
                        value={addr.referencePoint || ''}
                        onChange={e => handleUpdateAddress(addr.id, 'referencePoint', e.target.value)}
                        placeholder="Ex: Em frente ao Tropical Shopping, portaria lateral"
                        className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg text-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: MÚLTIPLOS CONTATOS */}
          {activeTab === 'contatos' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">Contatos Vinculados</h4>
                  <p className="text-[11px] text-slate-500">
                    Defina pessoas-chave: Responsável Técnico, Compras/Financeiro, Síndico, etc.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddContact}
                  className="px-3 py-1.5 rounded-lg bg-[#E6F4F8] text-[#006282] hover:bg-cyan-100 font-semibold text-xs flex items-center gap-1.5 transition-colors border border-[#B3DCE8]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  + Adicionar Contato
                </button>
              </div>

              <div className="space-y-3">
                {contacts.map((cont, idx) => (
                  <div key={cont.id} className="p-4 rounded-lg border border-[#DDE3EA] bg-slate-50/40 space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-[#DDE3EA]">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-[#006282] text-white font-bold text-[10px] flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <select
                          value={cont.type}
                          onChange={e => handleUpdateContact(cont.id, 'type', e.target.value)}
                          className="bg-white border border-[#DDE3EA] rounded-lg px-2 py-1 text-xs font-semibold text-slate-800"
                        >
                          <option value="WHATSAPP">WhatsApp</option>
                          <option value="TELEFONE">Telefone Fixo</option>
                          <option value="FINANCEIRO">Financeiro / Faturamento</option>
                          <option value="TECNICO">Responsável Técnico</option>
                          <option value="RECADO">Telefone de Recado</option>
                        </select>
                        {cont.isPrimary && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            Principal
                          </span>
                        )}
                      </div>

                      {contacts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveContact(cont.id)}
                          className="text-slate-400 hover:text-rose-600 p-1 transition-colors"
                          title="Remover contato"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="font-semibold text-slate-700 block mb-1">Nome do Contato</label>
                        <input
                          type="text"
                          value={cont.name}
                          onChange={e => handleUpdateContact(cont.id, 'name', e.target.value)}
                          placeholder="Ex: Adriana Soares"
                          className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg text-xs"
                        />
                      </div>

                      <div>
                        <label className="font-semibold text-slate-700 block mb-1">Telefone / WhatsApp</label>
                        <input
                          type="text"
                          value={cont.phone}
                          onChange={e => handleUpdateContact(cont.id, 'phone', e.target.value)}
                          placeholder="(98) 98841-2090"
                          className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg font-mono text-xs"
                        />
                      </div>

                      <div>
                        <label className="font-semibold text-slate-700 block mb-1">Cargo / Função</label>
                        <input
                          type="text"
                          value={cont.role || ''}
                          onChange={e => handleUpdateContact(cont.id, 'role', e.target.value)}
                          placeholder="Ex: Gerente Administrativa"
                          className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">E-mail Direto</label>
                      <input
                        type="email"
                        value={cont.email || ''}
                        onChange={e => handleUpdateContact(cont.id, 'email', e.target.value)}
                        placeholder="contato.direto@empresa.com.br"
                        className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg text-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: VINCULAR PURIFICADOR INICIAL (OPCIONAL) */}
          {activeTab === 'equipamento' && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg border border-[#B3DCE8] bg-[#E6F4F8]/50 flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">Vincular Purificador Já Instalado?</h4>
                  <p className="text-[11px] text-slate-500">
                    Cadastre o primeiro purificador do cliente agora mesmo com data de troca e periodicidade.
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={attachEquipment}
                    onChange={e => setAttachEquipment(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#006282]"></div>
                </label>
              </div>

              {attachEquipment && (
                <div className="p-4 rounded-lg border border-[#DDE3EA] bg-white space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Marca do Purificador</label>
                      <select
                        value={eqBrand}
                        onChange={e => {
                          const newBrand = e.target.value;
                          setEqBrand(newBrand);
                          const catalog = PURIFIER_CATALOG.find(cat => cat.brand === newBrand);
                          if (catalog) {
                            setEqModel(catalog.model);
                            setEqCycleMonths(catalog.defaultCycleMonths);
                            setEqRefillModel(catalog.compatibleRefills[0]);
                          }
                        }}
                        className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs font-semibold"
                      >
                        <option value="Everest Soft">Everest Soft</option>
                        <option value="IBBL">IBBL</option>
                        <option value="Europa">Europa</option>
                        <option value="Consul">Consul</option>
                        <option value="Lorenzetti">Lorenzetti</option>
                      </select>
                    </div>

                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Modelo</label>
                      <input
                        type="text"
                        value={eqModel}
                        onChange={e => setEqModel(e.target.value)}
                        placeholder="Ex: Soft Star Refrigerado"
                        className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Número de Série</label>
                      <input
                        type="text"
                        value={eqSerial}
                        onChange={e => setEqSerial(e.target.value)}
                        placeholder="Ex: EVR-STAR-9921"
                        className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg font-mono text-xs"
                      />
                    </div>

                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Local no Imóvel</label>
                      <input
                        type="text"
                        value={eqLocation}
                        onChange={e => setEqLocation(e.target.value)}
                        placeholder="Ex: Recepção ou Cozinha"
                        className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs"
                      />
                    </div>

                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Periodicidade da Troca</label>
                      <select
                        value={eqCycleMonths}
                        onChange={e => setEqCycleMonths(Number(e.target.value))}
                        className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs font-semibold"
                      >
                        <option value={6}>6 Meses (Padrão Comercial/Água Pesada)</option>
                        <option value={9}>9 Meses (Everest / Uso Moderado)</option>
                        <option value={12}>12 Meses (Residencial Baixo Consumo)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Data da Última Troca / Instalação</label>
                      <input
                        type="date"
                        value={eqLastReplacementDate}
                        onChange={e => setEqLastReplacementDate(e.target.value)}
                        className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs"
                      />
                    </div>

                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Modelo do Refil Instalado</label>
                      <input
                        type="text"
                        value={eqRefillModel}
                        onChange={e => setEqRefillModel(e.target.value)}
                        placeholder="Ex: Refil Original 2 em 1"
                        className="w-full p-2 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-4 border-t border-[#DDE3EA]">
            <div className="text-[11px] text-slate-500">
              {type === 'PESSOA_JURIDICA' ? 'Pessoa Jurídica' : 'Pessoa Física'} • {addresses.length} Endereço(s) • {contacts.length} Contato(s)
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsNewCustomerModalOpen(false)}
                className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-lg transition-colors font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-bold text-white bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700 rounded-lg transition-all shadow-md shadow-cyan-600/20 flex items-center gap-1.5"
              >
                <ShieldCheck className="w-4 h-4" />
                Salvar Cadastro Completo
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
