import { appStore } from './store';
import { logAuditEvent } from './audit';
import { formatCurrency, formatDate } from '../utils';

const PORTAL_CODES_KEY = 'baseera_client_portal_codes_v1';
const CLIENT_INVOICES_KEY = 'baseera_client_e_invoices_v1';

export interface ClientElectronicInvoice {
  id: string;
  invoice_number: string;
  client_id: string;
  case_id: string;
  case_title: string;
  amount: number;
  method: 'instapay' | 'wallet' | 'card' | 'cash';
  reference: string;
  paid_at: string;
  status: 'paid';
}

export function normalizeEgyptianPhoneForWhatsApp(phone?: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('20') && digits.length >= 12) return digits;
  if (digits.startsWith('01') && digits.length === 11) return `2${digits}`;
  if (digits.startsWith('1') && digits.length === 10) return `20${digits}`;
  return digits;
}

export function getPortalCodesMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(PORTAL_CODES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function getOrCreateClientPortalCode(clientId: string): string {
  const map = getPortalCodesMap();
  if (map[clientId]) return map[clientId];

  const numericPart = Math.floor(1000 + Math.random() * 9000);
  const code = `BSR-${numericPart}`;
  map[clientId] = code;
  try {
    localStorage.setItem(PORTAL_CODES_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
  return code;
}

export function findClientByPortalCode(code: string) {
  const normalized = code.trim().toUpperCase();
  const map = getPortalCodesMap();
  const clients = appStore.getClients();

  for (const client of clients) {
    const assignedCode = map[client.id] || getOrCreateClientPortalCode(client.id);
    if (assignedCode.toUpperCase() === normalized) {
      return client;
    }
  }
  return null;
}

export function getClientElectronicInvoices(clientId: string): ClientElectronicInvoice[] {
  try {
    const raw = localStorage.getItem(CLIENT_INVOICES_KEY);
    const list: ClientElectronicInvoice[] = raw ? JSON.parse(raw) : [];
    return list.filter((inv) => inv.client_id === clientId);
  } catch {
    return [];
  }
}

export function recordClientOnlinePayment(params: {
  clientId: string;
  caseId: string;
  caseTitle: string;
  amount: number;
  method: 'instapay' | 'wallet' | 'card';
  reference: string;
}): ClientElectronicInvoice {
  const invoice: ClientElectronicInvoice = {
    id: `einv-${Date.now()}`,
    invoice_number: `EINV-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`,
    client_id: params.clientId,
    case_id: params.caseId,
    case_title: params.caseTitle,
    amount: params.amount,
    method: params.method,
    reference: params.reference || `TX-${Date.now().toString().slice(-6)}`,
    paid_at: new Date().toISOString(),
    status: 'paid',
  };

  try {
    const raw = localStorage.getItem(CLIENT_INVOICES_KEY);
    const list: ClientElectronicInvoice[] = raw ? JSON.parse(raw) : [];
    localStorage.setItem(CLIENT_INVOICES_KEY, JSON.stringify([invoice, ...list]));
  } catch {
    // ignore
  }

  // Reflect payment in case balance inside appStore
  const existingCase = appStore.getCaseById(params.caseId);
  if (existingCase) {
    appStore.updateCase(params.caseId, {
      total_paid: (existingCase.total_paid || 0) + params.amount,
    });
  }

  logAuditEvent({
    action_type: 'سداد إلكتروني من بوابة الموكل',
    description: `استلام دفعة أتعاب بقيمة ${formatCurrency(params.amount)} عبر (${params.method.toUpperCase()}) للقضية "${params.caseTitle}" — مرجع: ${invoice.reference}`,
    status: 'success',
  });

  return invoice;
}

export interface WhatsAppSessionAlertParams {
  clientName: string;
  clientPhone?: string;
  caseTitle: string;
  caseNumber?: string;
  courtName?: string;
  sessionDate: string;
  decision?: string;
  nextSessionDate?: string | null;
  firmName?: string;
  portalCode?: string;
}

export function buildSessionWhatsAppMessage(p: WhatsAppSessionAlertParams): string {
  const firm = p.firmName || appStore.getFirm()?.name || 'مكتب المحاماة';
  const lines = [
    `⚖️ *تحديث قضائي فوري — ${firm}*`,
    ``,
    `السيد الأستاذ / *${p.clientName}* تحية طيبة وبعد،`,
    `نحيط سيادتكم علماً بمستجدات قضيتكم:`,
    `• *الدعوى:* ${p.caseTitle}${p.caseNumber ? ` (رقم ${p.caseNumber})` : ''}`,
    p.courtName ? `• *المحكمة:* ${p.courtName}` : '',
    `• *تاريخ الجلسة:* ${formatDate(p.sessionDate)}`,
    p.decision ? `• *قرار المحكمة:* ${p.decision}` : '',
    p.nextSessionDate ? `• *الجلسة القادمة المحددة:* ${formatDate(p.nextSessionDate)}` : '',
    p.portalCode ? `\nيمكنك متابعة ملف قضيتك والمستندات في أي وقت عبر بوابة الموكلين بكود: *${p.portalCode}*` : '',
    `\nمع خالص التقدير،\nفريق العمل القانوني`,
  ].filter(Boolean);

  return lines.join('\n');
}

export function sendWhatsAppSessionNotification(params: WhatsAppSessionAlertParams) {
  const message = buildSessionWhatsAppMessage(params);
  const waPhone = normalizeEgyptianPhoneForWhatsApp(params.clientPhone);
  const url = waPhone
    ? `https://api.whatsapp.com/send?phone=${waPhone}&text=${encodeURIComponent(message)}`
    : `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;

  window.open(url, '_blank', 'noopener,noreferrer');

  logAuditEvent({
    action_type: 'إشعار واتساب للموكل',
    description: `إرسال تحديث جلسة للموكل "${params.clientName}" في قضية "${params.caseTitle}" عبر واتساب.`,
    status: 'success',
  });
}
