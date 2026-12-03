import React, { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ShieldCheck,
  Briefcase,
  Gavel,
  Clock,
  Receipt,
  FileText,
  Send,
  Sparkles,
  CheckCircle2,
  CreditCard,
  Smartphone,
  Building2,
  ArrowRight,
  KeyRound,
  MessageSquare,
  Download,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import { appStore } from '../../lib/api/store';
import { Case, Client, CourtSession, LegalDeadline } from '../../types';
import {
  findClientByPortalCode,
  getOrCreateClientPortalCode,
  getClientElectronicInvoices,
  recordClientOnlinePayment,
  ClientElectronicInvoice,
} from '../../lib/api/whatsapp';
import { formatCurrency, formatDate, getDaysRemaining } from '../../lib/utils';
import { useToast } from '../../components/common/Toast';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Badge } from '../../components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../../components/ui/dialog';

interface ChatMessage {
  id: string;
  sender: 'client' | 'ai';
  text: string;
  time: string;
}

export const ClientPortalPage: React.FC = () => {
  const { code: routeCode } = useParams<{ code?: string }>();
  const { showToast } = useToast();

  const [accessCodeInput, setAccessCodeInput] = useState(routeCode || '');
  const [activeClient, setActiveClient] = useState<Client | null>(null);
  const [isSandboxDemo, setIsSandboxDemo] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Client Data
  const [cases, setCases] = useState<Case[]>([]);
  const [sessions, setSessions] = useState<CourtSession[]>([]);
  const [deadlines, setDeadlines] = useState<LegalDeadline[]>([]);
  const [invoices, setInvoices] = useState<ClientElectronicInvoice[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'sessions' | 'billing' | 'assistant'>('overview');

  // Online Payment Modal
  const [payingCase, setPayingCase] = useState<Case | null>(null);
  const [payAmount, setPayAmount] = useState<number>(2500);
  const [payMethod, setPayMethod] = useState<'instapay' | 'wallet' | 'card'>('instapay');
  const [payRef, setPayRef] = useState('');
  const [latestReceipt, setLatestReceipt] = useState<ClientElectronicInvoice | null>(null);

  // Client AI Q&A Chat
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const firm = appStore.getFirm();

  const loadClientData = (client: Client, sandbox: boolean) => {
    if (sandbox) {
      const demoCase: Case = {
        id: 'demo-portal-case-1',
        firm_id: firm.id,
        client_id: client.id,
        court_id: 'c2',
        case_type_id: 'ct2',
        case_type_name: 'مدني كلي',
        title: 'دعوى مطالبة بتعويض ومستحقات عقد توريد',
        case_number: '2415 لسنة 2026 مدني كلي',
        client_name: client.full_name,
        opponent_name: 'شركة التوريدات المتحدة',
        case_year: 2026,
        filing_date: '2026-04-10',
        next_session_date: new Date(Date.now() + 9 * 86400000).toISOString().split('T')[0],
        description: 'دعوى مطالبة بالتعويض عن التأخير في تسليم البضائع المتفق عليها.',
        status: 'active',
        court_name: 'محكمة شمال القاهرة الابتدائية',
        court_governorate: 'القاهرة',
        circuit: 'الدائرة ٧ مدني كلي',
        client_role: 'plaintiff',
        total_fees: 25000,
        total_paid: 15000,
        sessions_count: 2,
        pending_deadlines_count: 1,
        created_by: 'owner',
        created_at: '2026-04-10T10:00:00Z',
        updated_at: '2026-11-20T12:00:00Z',
      };
      const demoSessions: CourtSession[] = [
        {
          id: 'demo-s1',
          case_id: demoCase.id,
          case_title: demoCase.title,
          case_court: demoCase.court_name,
          case_client: client.full_name,
          session_date: new Date(Date.now() - 14 * 86400000).toISOString().split('T')[0],
          outcome_type: 'adjourned',
          adjournment_reason: 'تأجلت للاطلاع وتقديم حافظة مستندات الإخلال بالعقد',
          next_session_date: demoCase.next_session_date,
          created_at: new Date().toISOString(),
        },
      ];
      setCases([demoCase]);
      setSessions(demoSessions);
      setDeadlines([]);
      setInvoices(getClientElectronicInvoices(client.id));
    } else {
      const clientCases = appStore.getCases().filter((c) => c.client_id === client.id);
      const caseIds = new Set(clientCases.map((c) => c.id));
      const clientSessions = appStore.getSessions().filter((s) => caseIds.has(s.case_id));
      const clientDeadlines = appStore.getDeadlines().filter((d) => caseIds.has(d.case_id));
      setCases(clientCases);
      setSessions(clientSessions);
      setDeadlines(clientDeadlines);
      setInvoices(getClientElectronicInvoices(client.id));
    }

    setMessages([
      {
        id: 'welcome-ai',
        sender: 'ai',
        text: `أهلاً بك أستاذ ${client.full_name} في بوابة متابعة القضايا الذكية لمكتب "${firm.name}". يمكنك سؤالي عن موقف قضاياك، موعد الجلسة القادمة، قرارات المحكمة، أو الأتعاب المستحقة وسأجيبك فوراً من ملفك الفعلي.`,
        time: 'الآن',
      },
    ]);
  };

  useEffect(() => {
    if (routeCode) {
      const matched = findClientByPortalCode(routeCode);
      if (matched) {
        setActiveClient(matched);
        setIsSandboxDemo(false);
        loadClientData(matched, false);
      }
    }
  }, [routeCode]);

  const handlePortalSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const code = accessCodeInput.trim().toUpperCase();
    if (!code) {
      setLoginError('يرجى إدخال كود متابعة الموكل المرسل لك من المكتب.');
      return;
    }

    const matched = findClientByPortalCode(code);
    if (!matched) {
      setLoginError(
        'كود المتابعة غير مطابق لأي ملف موكل مسجل حالياً. تأكد من الكود (مثال: BSR-4829) أو اطلبه من مكتب المحاماة.'
      );
      return;
    }

    setActiveClient(matched);
    setIsSandboxDemo(false);
    loadClientData(matched, false);
    showToast(`مرحباً بك ${matched.full_name}! تم فتح ملفاتك بنجاح.`, 'success');
  };

  const handleLaunchSandboxPortal = () => {
    const firstRealClient = appStore.getClients()[0];
    if (firstRealClient) {
      const code = getOrCreateClientPortalCode(firstRealClient.id);
      setAccessCodeInput(code);
      setActiveClient(firstRealClient);
      setIsSandboxDemo(false);
      loadClientData(firstRealClient, false);
      return;
    }

    const demoClient: Client = {
      id: 'demo-portal-client',
      firm_id: firm.id,
      full_name: 'كريم عبد الله المنشاوي (معاينة موكل)',
      client_type: 'individual',
      phone: '',
      active_cases: 1,
      case_count: 1,
      report_count: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    setActiveClient(demoClient);
    setIsSandboxDemo(true);
    loadClientData(demoClient, true);
  };

  const billingTotals = useMemo(() => {
    const totalFees = cases.reduce((sum, c) => sum + (c.total_fees || 0), 0);
    const totalPaid = cases.reduce((sum, c) => sum + (c.total_paid || 0), 0);
    const remaining = Math.max(0, totalFees - totalPaid);
    return { totalFees, totalPaid, remaining };
  }, [cases]);

  const handlePaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClient || !payingCase || payAmount <= 0) return;

    const inv = recordClientOnlinePayment({
      clientId: activeClient.id,
      caseId: payingCase.id,
      caseTitle: payingCase.title,
      amount: payAmount,
      method: payMethod,
      reference: payRef.trim() || `${payMethod.toUpperCase()}-${Date.now().toString().slice(-6)}`,
    });

    if (isSandboxDemo) {
      setCases((prev) =>
        prev.map((c) => (c.id === payingCase.id ? { ...c, total_paid: (c.total_paid || 0) + payAmount } : c))
      );
    } else {
      loadClientData(activeClient, false);
    }

    setInvoices((prev) => [inv, ...prev]);
    setLatestReceipt(inv);
    setPayingCase(null);
    setPayRef('');
    showToast(`تم تأكيد السداد وإصدار الفاتورة الإلكترونية رقم ${inv.invoice_number}!`, 'success');
  };

  // Smart Client AI Q&A Engine grounded strictly in client's actual cases, sessions, deadlines & billing
  const answerClientQuestion = (question: string): string => {
    const q = question.toLowerCase();

    if (q.includes('جلس') || q.includes('ميعاد') || q.includes('امتى') || q.includes('متى') || q.includes('قادم')) {
      const nextSessions = sessions
        .filter((s) => s.next_session_date || s.session_date >= new Date().toISOString().split('T')[0])
        .sort((a, b) => a.session_date.localeCompare(b.session_date));

      const nextCaseWithDate = cases.find((c) => c.next_session_date);
      if (nextCaseWithDate?.next_session_date) {
        const days = getDaysRemaining(nextCaseWithDate.next_session_date);
        return `أقرب جلسة قادمة مسجلة في ملفك هي في دعوى "${nextCaseWithDate.title}" (${nextCaseWithDate.court_name}) بتاريخ ${formatDate(
          nextCaseWithDate.next_session_date
        )} (${days >= 0 ? `بعد ${days} يوماً` : 'منقضية'}).`;
      }
      if (nextSessions.length > 0) {
        const s = nextSessions[0];
        return `أقرب جلسة مسجلة بتاريخ ${formatDate(s.next_session_date || s.session_date)} في "${s.case_title}". آخر قرار: ${s.adjournment_reason || 'جلسة متداولة'}.`;
      }
      return 'لا توجد جلسات مستقبلية مجدولة حالياً في ملفاتك؛ يمكنك مراجعة سجل القرارات السابقة أو مراسلة المكتب للتأكيد.';
    }

    if (q.includes('فلوس') || q.includes('اتعاب') || q.includes('أتعاب') || q.includes('سداد') || q.includes('دفع') || q.includes('فواتير') || q.includes('باقي')) {
      return `ملخص موقف الأتعاب الخاص بك: إجمالي الأتعاب التعاقدية ${formatCurrency(
        billingTotals.totalFees
      )}، المسدد منها ${formatCurrency(billingTotals.totalPaid)}، والمبلغ المتبقي للسداد هو ${formatCurrency(
        billingTotals.remaining
      )}. يمكنك السداد فوراً عبر إنستاباي أو المحفظة الإلكترونية من تبويب "الأتعاب والفواتير".`;
    }

    if (q.includes('اخر') || q.includes('آخر') || q.includes('قرار') || q.includes('اخبار') || q.includes('حصل')) {
      if (sessions.length > 0) {
        const latest = sessions[0];
        return `آخر قرار مسجل بتاريخ ${formatDate(latest.session_date)} في "${latest.case_title}": "${
          latest.adjournment_reason || 'تم الحضور والمرافعة'
        }"${latest.next_session_date ? ` — وتأجلت إلى ${formatDate(latest.next_session_date)}` : ''}.`;
      }
      if (cases.length > 0) {
        return `لديك ${cases.length} دعوى مقيدة، أحدثها "${cases[0].title}" بمحكمة ${cases[0].court_name} وحالتها الحالية (${
          cases[0].status === 'active' ? 'متداولة ونشطة' : cases[0].status
        }).`;
      }
      return 'ملفك قيد المتابعة ولم يتم تدوين قرارات جلسات بعد.';
    }

    if (q.includes('قض') || q.includes('دعو') || q.includes('رقم') || q.includes('محكم')) {
      if (cases.length === 0) return 'لا توجد قضايا مسجلة برقم هذا الكود حالياً.';
      return cases
        .map(
          (c, i) =>
            `${i + 1}) ${c.title} — رقم (${c.case_number}) بمحكمة ${c.court_name} (${c.circuit}) — المتبقي: ${formatCurrency(
              Math.max(0, c.total_fees - c.total_paid)
            )}`
        )
        .join('\n');
    }

    return `ملخص ملفك الحالي: لديك ${cases.length} قضية، وإجمالي الأتعاب المتبقية ${formatCurrency(
      billingTotals.remaining
    )}. اسألني مثلاً: "ما هو موعد الجلسة القادمة؟" أو "كم المتبقي من الأتعاب؟" أو "ما آخر قرار في القضية؟".`;
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const question = chatInput.trim();
    const userMsg: ChatMessage = {
      id: `m-${Date.now()}`,
      sender: 'client',
      text: question,
      time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
    };
    const aiReply: ChatMessage = {
      id: `a-${Date.now() + 1}`,
      sender: 'ai',
      text: answerClientQuestion(question),
      time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, userMsg, aiReply]);
    setChatInput('');
  };

  // =========================================================================
  // VIEW 1: CLIENT CODE LOGIN GATE
  // =========================================================================
  if (!activeClient) {
    return (
      <div
        className="min-h-screen bg-gradient-to-br from-slate-950 via-[#0f1c2e] to-slate-900 flex flex-col justify-between p-4 sm:p-8 text-slate-100"
        dir="rtl"
      >
        <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 font-black flex items-center justify-center shadow-lg">
              ⚖️
            </div>
            <div>
              <span className="font-bold text-white block leading-tight">بوابة الموكلين — بصيرة</span>
              <span className="text-[11px] text-slate-400">متابعة القضايا والجلسات والفواتير الإلكترونية</span>
            </div>
          </Link>

          <Link
            to="/login"
            className="text-xs px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition-colors"
          >
            دخول المحامين والمكتب
          </Link>
        </header>

        <main className="max-w-md w-full mx-auto my-10">
          <Card className="bg-white text-primary rounded-3xl shadow-2xl border-white/20 overflow-hidden">
            <div className="p-6 sm:p-8 space-y-5">
              <div className="text-center space-y-2">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-500/20">
                  <KeyRound className="w-7 h-7" />
                </div>
                <h1 className="text-xl font-black font-headline text-primary">
                  بوابة متابعة قضايا الموكلين
                </h1>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  أدخل كود المتابعة الخاص بك (مثال: BSR-4829) للاطلاع على موقف قضاياك، قرارات الجلسات، الفواتير، والمساعد الذكي.
                </p>
              </div>

              {loginError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{loginError}</span>
                </div>
              )}

              <form onSubmit={handlePortalSignIn} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-primary mb-1.5">
                    كود متابعة الموكل (Client Access Code)
                  </label>
                  <Input
                    value={accessCodeInput}
                    onChange={(e) => setAccessCodeInput(e.target.value)}
                    placeholder="BSR-XXXX"
                    dir="ltr"
                    className="h-11 text-center font-mono text-base tracking-widest uppercase"
                    required
                  />
                </div>

                <Button type="submit" className="w-full h-11 font-bold bg-primary hover:bg-primary/90 text-white rounded-xl">
                  عرض ملف القضية والفواتير
                </Button>
              </form>

              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleLaunchSandboxPortal}
                  className="w-full h-10 text-xs font-bold border-emerald-200 bg-emerald-50/50 text-emerald-800 hover:bg-emerald-100 rounded-xl gap-2"
                >
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                  <span>معاينة بوابة الموكل التفاعلية الآن (ديمو)</span>
                </Button>
              </div>
            </div>
          </Card>
        </main>

        <footer className="max-w-5xl w-full mx-auto text-center text-xs text-slate-500">
          تواصل آمن ومشفر لملفات الموكلين • منظومة بصيرة لإدارة مكاتب المحاماة
        </footer>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: AUTHENTICATED CLIENT PORTAL WORKSPACE
  // =========================================================================
  return (
    <div className="min-h-screen bg-slate-50 text-primary" dir="rtl">
      {/* Top Bar */}
      <header className="bg-white border-b border-border sticky top-0 z-30 shadow-2xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-primary text-white flex items-center justify-center font-bold shrink-0">
              ⚖️
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-primary truncate">{firm.name}</h2>
              <p className="text-[11px] text-tertiary truncate">
                بوابة الموكل: <strong className="text-primary">{activeClient.full_name}</strong>
                {isSandboxDemo && ' (نسخة معاينة)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveClient(null);
                setLatestReceipt(null);
              }}
              className="px-3 py-1.5 rounded-lg border border-border text-xs font-semibold hover:bg-slate-100"
            >
              تبديل الكود
            </button>
            <Link
              to="/"
              className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary/90"
            >
              الرئيسية
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Top Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-4 border-border shadow-2xs">
            <span className="text-xs text-tertiary block">القضايا النشطة المسجلة</span>
            <span className="text-2xl font-black font-mono text-primary mt-1 block">{cases.length}</span>
          </Card>
          <Card className="p-4 border-border shadow-2xs">
            <span className="text-xs text-tertiary block">إجمالي المسدد من الأتعاب</span>
            <span className="text-2xl font-black font-mono text-emerald-700 mt-1 block">
              {formatCurrency(billingTotals.totalPaid)}
            </span>
          </Card>
          <Card className="p-4 border-border shadow-2xs">
            <span className="text-xs text-tertiary block">الرصيد المتبقي للسداد</span>
            <span className="text-2xl font-black font-mono text-blue-700 mt-1 block">
              {formatCurrency(billingTotals.remaining)}
            </span>
          </Card>
        </div>

        {/* Portal Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-border pb-3">
          {[
            { id: 'overview' as const, label: `ملفات القضايا (${cases.length})`, icon: Briefcase },
            { id: 'sessions' as const, label: `رول الجلسات والقرارات (${sessions.length})`, icon: Gavel },
            { id: 'billing' as const, label: 'الأتعاب والدفع الإلكتروني (InstaPay)', icon: CreditCard },
            { id: 'assistant' as const, label: 'المساعد الذكي للموكل (اسأل عن قضيتك)', icon: Sparkles },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                  activeTab === tab.id
                    ? 'bg-primary text-white shadow-sm'
                    : 'bg-white border border-border text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: CASES OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-4">
            {cases.map((c) => {
              const remaining = Math.max(0, c.total_fees - c.total_paid);
              return (
                <Card key={c.id} className="p-5 border-border shadow-2xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="default" className="text-[11px]">{c.case_type_name}</Badge>
                        <Badge variant="success" className="text-[11px]">
                          {c.status === 'active' ? 'متداولة بالمحكمة' : c.status}
                        </Badge>
                        <span className="text-xs font-mono text-tertiary">رقم: {c.case_number}</span>
                      </div>
                      <h3 className="text-base font-bold text-primary font-headline">{c.title}</h3>
                      <p className="text-xs text-tertiary">
                        {c.court_name} • {c.circuit} • الخصم: {c.opponent_name}
                      </p>
                    </div>

                    {c.next_session_date && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs shrink-0">
                        <span className="text-[10px] font-bold text-amber-800 block">الجلسة القادمة</span>
                        <span className="font-mono font-black text-amber-950">{formatDate(c.next_session_date)}</span>
                      </div>
                    )}
                  </div>

                  {c.description && (
                    <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
                      {c.description}
                    </p>
                  )}

                  <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-4">
                      <span>الأتعاب: <strong className="font-mono">{formatCurrency(c.total_fees)}</strong></span>
                      <span>المسدد: <strong className="font-mono text-emerald-700">{formatCurrency(c.total_paid)}</strong></span>
                      <span>المتبقي: <strong className="font-mono text-blue-700">{formatCurrency(remaining)}</strong></span>
                    </div>

                    {remaining > 0 && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setPayingCase(c);
                          setPayAmount(Math.min(remaining, 5000));
                        }}
                        className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>سداد دفعة أونلاين</span>
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {/* TAB 2: SESSIONS & DEADLINES */}
        {activeTab === 'sessions' && (
          <div className="space-y-3">
            {sessions.length === 0 ? (
              <Card className="p-8 text-center text-xs text-tertiary">لا توجد جلسات مسجلة حتى الآن.</Card>
            ) : (
              sessions.map((s) => (
                <Card key={s.id} className="p-4 border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <span className="text-xs font-bold text-primary block">{s.case_title}</span>
                    <span className="text-xs text-tertiary block">
                      تاريخ الجلسة: <strong className="font-mono">{formatDate(s.session_date)}</strong> • {s.case_court}
                    </span>
                    {s.adjournment_reason && (
                      <p className="text-xs bg-amber-50 text-amber-900 p-2 rounded border border-amber-200 mt-1">
                        <strong>قرار المحكمة:</strong> {s.adjournment_reason}
                      </p>
                    )}
                  </div>
                  {s.next_session_date && (
                    <Badge variant="outline" className="font-mono text-xs shrink-0">
                      الجلسة القادمة: {formatDate(s.next_session_date)}
                    </Badge>
                  )}
                </Card>
              ))
            )}
          </div>
        )}

        {/* TAB 3: BILLING & ONLINE PAYMENTS + E-INVOICING */}
        {activeTab === 'billing' && (
          <div className="space-y-5">
            {latestReceipt && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                  <div className="text-xs space-y-0.5">
                    <span className="font-bold text-emerald-950 block">
                      تم إصدار الفاتورة الإلكترونية وإثبات السداد بنجاح ({latestReceipt.invoice_number})
                    </span>
                    <span className="text-emerald-800 block">
                      المبلغ: {formatCurrency(latestReceipt.amount)} • وسيلة الدفع: {latestReceipt.method.toUpperCase()} • مرجع: {latestReceipt.reference}
                    </span>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.print()}
                  className="text-xs h-8 bg-white border-emerald-300 text-emerald-900"
                >
                  طباعة الإيصال الإلكتروني
                </Button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {cases.map((c) => {
                const remaining = Math.max(0, c.total_fees - c.total_paid);
                return (
                  <Card key={c.id} className="p-4 border-border space-y-3">
                    <h4 className="font-bold text-sm text-primary">{c.title}</h4>
                    <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 p-3 rounded-xl">
                      <div>
                        <span className="text-tertiary block text-[10px]">الإجمالي</span>
                        <span className="font-bold font-mono">{formatCurrency(c.total_fees)}</span>
                      </div>
                      <div>
                        <span className="text-tertiary block text-[10px]">المسدد</span>
                        <span className="font-bold font-mono text-emerald-700">{formatCurrency(c.total_paid)}</span>
                      </div>
                      <div>
                        <span className="text-tertiary block text-[10px]">المتبقي</span>
                        <span className="font-bold font-mono text-blue-700">{formatCurrency(remaining)}</span>
                      </div>
                    </div>
                    {remaining > 0 ? (
                      <Button
                        size="sm"
                        onClick={() => {
                          setPayingCase(c);
                          setPayAmount(remaining);
                        }}
                        className="w-full h-9 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>سداد عبر InstaPay / المحفظة / البطاقة</span>
                      </Button>
                    ) : (
                      <div className="text-center text-xs font-bold text-emerald-700 py-1.5 bg-emerald-50 rounded-lg">
                        ✓ مسدد بالكامل
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>

            {invoices.length > 0 && (
              <Card className="p-5 border-border space-y-3">
                <h4 className="font-bold text-sm text-primary">سجل الفواتير الإلكترونية المسددة</h4>
                <div className="divide-y divide-border text-xs">
                  {invoices.map((inv) => (
                    <div key={inv.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-bold font-mono text-primary block">{inv.invoice_number}</span>
                        <span className="text-tertiary">{inv.case_title} • مرجع: {inv.reference}</span>
                      </div>
                      <div className="text-end">
                        <span className="font-bold font-mono text-emerald-700 block">{formatCurrency(inv.amount)}</span>
                        <span className="text-[10px] text-tertiary">{formatDate(inv.paid_at)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </div>
        )}

        {/* TAB 4: SMART CLIENT AI Q&A ASSISTANT */}
        {activeTab === 'assistant' && (
          <Card className="border-border overflow-hidden shadow-sm">
            <CardHeader className="bg-primary text-white p-4">
              <CardTitle className="text-sm flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>المساعد الذكي للموكل (إجابات فورية من بيانات ملف قضيتك)</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <div className="flex flex-wrap gap-2">
                {[
                  'ما هو موعد الجلسة القادمة؟',
                  'ما آخر قرار في قضيتي؟',
                  'كم المبلغ المتبقي من الأتعاب؟',
                  'اعرض أرقام قضاياي المسجلة',
                ].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => {
                      const userMsg: ChatMessage = {
                        id: `m-${Date.now()}`,
                        sender: 'client',
                        text: q,
                        time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
                      };
                      const aiMsg: ChatMessage = {
                        id: `a-${Date.now() + 1}`,
                        sender: 'ai',
                        text: answerClientQuestion(q),
                        time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
                      };
                      setMessages((prev) => [...prev, userMsg, aiMsg]);
                    }}
                    className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-primary hover:text-white text-xs font-semibold transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <div className="space-y-3 max-h-80 overflow-y-auto p-3 bg-slate-50 rounded-xl border border-border">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex ${m.sender === 'client' ? 'justify-start' : 'justify-end'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl p-3 text-xs leading-relaxed whitespace-pre-line ${
                        m.sender === 'client'
                          ? 'bg-primary text-white'
                          : 'bg-white border border-border text-primary shadow-2xs'
                      }`}
                    >
                      <p>{m.text}</p>
                      <span className="text-[9px] opacity-65 block mt-1">{m.time}</span>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSendChat} className="flex items-center gap-2">
                <Input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="اكتب سؤالك عن الجلسة القادمة، آخر قرار، أو الأتعاب..."
                  className="h-10 text-xs"
                />
                <Button type="submit" className="h-10 px-4 text-xs font-bold gap-1.5">
                  <Send className="w-3.5 h-3.5" />
                  <span>اسأل</span>
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </main>

      {/* Online Payment Modal */}
      <Dialog open={!!payingCase} onOpenChange={(open) => !open && setPayingCase(null)}>
        <DialogContent className="max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-primary">
              <CreditCard className="w-5 h-5 text-emerald-600" />
              <span>سداد أتعاب أونلاين وإصدار فاتورة إلكترونية</span>
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handlePaySubmit} className="space-y-4 py-2">
            <div className="p-3 rounded-xl bg-slate-50 border border-border text-xs">
              <span className="text-tertiary block">القضية:</span>
              <strong className="text-primary">{payingCase?.title}</strong>
            </div>

            <div>
              <label className="block text-xs font-semibold text-primary mb-1">وسيلة الدفع الإلكتروني</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'instapay' as const, label: 'InstaPay' },
                  { id: 'wallet' as const, label: 'محفظة إلكترونية' },
                  { id: 'card' as const, label: 'فيزا / ميزة' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPayMethod(m.id)}
                    className={`py-2 px-2 rounded-lg text-xs font-bold border transition-all ${
                      payMethod === m.id
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-primary border-border'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-primary mb-1">مبلغ السداد (ج.م.)</label>
              <Input
                type="number"
                min={1}
                value={payAmount}
                onChange={(e) => setPayAmount(Number(e.target.value))}
                dir="ltr"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-primary mb-1">
                رقم المرجع / التحويل (اختياري)
              </label>
              <Input
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="مثال: IPA-982341 أو آخر 4 أرقام للعملية"
                dir="ltr"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPayingCase(null)}>
                إلغاء
              </Button>
              <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white">
                تأكيد السداد وإصدار الفاتورة
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ClientPortalPage;
