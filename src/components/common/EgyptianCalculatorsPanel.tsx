import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Scale,
  Calculator,
  Coins,
  Percent,
  Gavel,
  Copy,
  Send,
  AlertTriangle,
  ArrowRight,
  Calendar,
  Info,
} from 'lucide-react';
import {
  calculateEgyptianDeadlineExact,
  formatLocalDateISO,
  getTodayLocal,
  parseLocalDate,
} from '../../lib/data/egyptianHolidays';
import { useToast } from './Toast';

interface AppealRule {
  id: string;
  name: string;
  days: number;
  courtType: string;
  lawReference: string;
  description: string;
  badge: string;
  legislativeNote?: string;
}

export const EGYPTIAN_APPEAL_RULES: AppealRule[] = [
  {
    id: 'civil_appeal',
    name: 'استئناف الأحكام المدنية والتجارية الابتدائية',
    days: 40,
    courtType: 'محكمة الاستئناف العالي',
    lawReference: 'المادة 227 من قانون المرافعات المدنية والتجارية',
    description: 'ميعاد استئناف الأحكام الصادرة في المواد المدنية والتجارية من المحاكم الابتدائية كدرجة أولى.',
    badge: '٤٠ يوماً',
  },
  {
    id: 'urgent_appeal',
    name: 'استئناف أحكام القضاء المستعجل والأوامر الوقتية',
    days: 15,
    courtType: 'دائرة مستأنف مستعجل',
    lawReference: 'المادة 227 (فقرة 2) من قانون المرافعات المدنية والتجارية',
    description: 'ميعاد خاص وموجز للطعن بالاستئناف في الأحكام المستعجلة لسرعة الفصل وحماية المراكز الوقتية.',
    badge: '١٥ يوماً',
  },
  {
    id: 'civil_cassation',
    name: 'طعن بالنقض في الأحكام المدنية والتجارية',
    days: 60,
    courtType: 'محكمة النقض (دار القضاء العالي)',
    lawReference: 'المادة 252 من قانون المرافعات المدنية والتجارية',
    description: 'ميعاد الطعن بطريق النقض للأحكام الصادرة من محاكم الاستئناف العالي كدرجة نهائية.',
    badge: '٦٠ يوماً',
  },
  {
    id: 'misdemeanor_appeal',
    name: 'استئناف أحكام الجنح والمخالفات الجنائية',
    days: 10,
    courtType: 'محكمة الجنح المستأنفة',
    lawReference: 'المادة 406 من قانون الإجراءات الجنائية',
    description: 'ميعاد استئناف الحكم الصادر في جنحة حضورياً أو من تاريخ انقضاء ميعاد المعارضة.',
    badge: '١٠ أيام',
    legislativeNote:
      'تنبيه تشريعي: يبدأ العمل بقانون الإجراءات الجنائية الجديد رقم ١٧٤ لسنة ٢٠٢٥ اعتباراً من ١ أكتوبر ٢٠٢٧ بموجب القانون رقم ١٦٠ لسنة ٢٠٢٦.',
  },
  {
    id: 'misdemeanor_opposition',
    name: 'معارضة في حكم جنحة غيابي',
    days: 10,
    courtType: 'محكمة الجنح الجزئية',
    lawReference: 'المادة 398 من قانون الإجراءات الجنائية',
    description: 'ميعاد المعارضة في الحكم الغيابي الصادر ضد المتهم من تاريخ إعلانه رسمياً بالحكم.',
    badge: '١٠ أيام',
  },
  {
    id: 'criminal_cassation',
    name: 'طعن بالنقض الجنائي (جنح مستأنف / جنايات)',
    days: 60,
    courtType: 'محكمة النقض (الدائرة الجنائية)',
    lawReference: 'المادة 34 من القانون 57 لسنة 1959 بشأن إجراءات الطعن أمام محكمة النقض',
    description: 'ميعاد التقرير بالطعن بالنقض وإيداع مذكرة الأسباب موقعة من محامٍ مقبول أمام النقض.',
    badge: '٦٠ يوماً',
  },
  {
    id: 'state_council_annulment',
    name: 'دعوى إلغاء قرار إداري (مجلس الدولة)',
    days: 60,
    courtType: 'محكمة القضاء الإداري',
    lawReference: 'المادة 24 من قانون مجلس الدولة رقم 47 لسنة 1972',
    description: 'ميعاد رفع دعوى الإلغاء ضد القرارات الإدارية من تاريخ النشر أو الإعلان أو البت في التظلم.',
    badge: '٦٠ يوماً',
  },
];

const EXECUTION_RULES = [
  {
    id: 'seizure_validity',
    name: 'دعوى ثبوت الحق وصحة الحجز التحفظي',
    days: 8,
    lawReference: 'المادة 320 من قانون المرافعات المدنية والتجارية',
    description: 'يجب رفع دعوى ثبوت الحق وصحة الحجز خلال 8 أيام من تاريخ توقيع الحجز وإلا اعتبر الحجز كأن لم يكن.',
  },
  {
    id: 'payment_order',
    name: 'التظلم من أمر الأداء',
    days: 10,
    lawReference: 'المادة 206 من قانون المرافعات المدنية والتجارية',
    description: 'يرفع التظلم من أمر الأداء خلال 10 أيام من تاريخ إعلانه للمدين بالأوضاع المعتادة لصحيفة الدعوى.',
  },
  {
    id: 'order_service_expiry',
    name: 'مدة سقوط أمر الأداء غير المعلن',
    days: 90,
    lawReference: 'المادة 205 من قانون المرافعات المدنية والتجارية',
    description: 'يعتبر أمر الأداء كأن لم يكن إذا لم يتم إعلانه للمدين خلال ثلاثة أشهر (90 يوماً) من تاريخ صدوره.',
  },
  {
    id: 'execution_appeal',
    name: 'استئناف حكم قاضي التنفيذ (إشكال)',
    days: 15,
    lawReference: 'المادة 277 مكرر من قانون المرافعات المدنية والتجارية',
    description: 'استئناف أحكام قاضي التنفيذ في المنازعات الوقتية والموضوعية خلال 15 يوماً من صدور الحكم أو إعلانه.',
  },
];

interface EgyptianCalculatorsPanelProps {
  variant?: 'dark' | 'light';
  systemName?: string;
}

export const EgyptianCalculatorsPanel: React.FC<EgyptianCalculatorsPanelProps> = ({
  variant = 'dark',
  systemName = 'بصيرة',
}) => {
  const { showToast } = useToast();
  const [activeCalcTab, setActiveCalcTab] = useState<'appeals' | 'fees' | 'interest' | 'execution'>('appeals');

  // 1. Appeals Deadline Calculator (Preserves rulingDate even when switching rules!)
  const [selectedRuleId, setSelectedRuleId] = useState<string>(EGYPTIAN_APPEAL_RULES[0].id);
  const [rulingDate, setRulingDate] = useState<string>(() => formatLocalDateISO(getTodayLocal()));
  const [copiedMemo, setCopiedMemo] = useState(false);

  // 2. Judicial Fees Calculator (Law 90/1944)
  const [claimAmount, setClaimAmount] = useState<number>(100000);
  const [claimType, setClaimType] = useState<'known' | 'unknown'>('known');

  // 3. Legal Interest Calculator (Civil 4% / Commercial 5% - Art. 226 Civil Code)
  const [principalAmount, setPrincipalAmount] = useState<number>(250000);
  const [interestNature, setInterestNature] = useState<'civil' | 'commercial'>('commercial');
  const [interestStartDate, setInterestStartDate] = useState<string>(() => {
    const d = getTodayLocal();
    d.setFullYear(d.getFullYear() - 1);
    return formatLocalDateISO(d);
  });
  const [interestEndDate, setInterestEndDate] = useState<string>(() => formatLocalDateISO(getTodayLocal()));

  // 4. Execution & Seizure Calculator
  const [execRuleId, setExecRuleId] = useState<string>(EXECUTION_RULES[0].id);
  const [execStartDate, setExecStartDate] = useState<string>(() => formatLocalDateISO(getTodayLocal()));

  const isDark = variant === 'dark';

  const currentRule = useMemo(
    () => EGYPTIAN_APPEAL_RULES.find((r) => r.id === selectedRuleId) || EGYPTIAN_APPEAL_RULES[0],
    [selectedRuleId]
  );

  // Exact Appeals Deadline with Official Egyptian Holidays
  const deadlineInfo = useMemo(() => {
    if (!rulingDate) return null;
    return calculateEgyptianDeadlineExact(rulingDate, currentRule.days);
  }, [rulingDate, currentRule]);

  // Judicial Fees Calculation (Egyptian Law No. 90 of 1944 & amendments)
  const feesInfo = useMemo(() => {
    if (claimType === 'unknown') {
      return {
        proportionalFee: 100,
        servicesFundFee: 50,
        stampAndNotice: 150,
        totalEstimated: 300,
        notes: 'الدعاوى غير مقدرة القيمة تخضع لرسم ثابت وفقاً لقانون الرسوم القضائية رقم 90 لسنة 1944 (مع مراعاة رسوم الدمغة والإعلانات).',
      };
    }

    const amt = Math.max(0, claimAmount || 0);
    let proportional = 0;

    // Bracket calculation per Law 90/1944:
    // Up to 4,000: 2% | 4,000..10,000: 3% | 10,000..100,000: 4% | >100,000: 5%
    if (amt <= 4000) {
      proportional = amt * 0.02;
    } else if (amt <= 10000) {
      proportional = 4000 * 0.02 + (amt - 4000) * 0.03;
    } else if (amt <= 100000) {
      proportional = 4000 * 0.02 + 6000 * 0.03 + (amt - 10000) * 0.04;
    } else {
      proportional = 4000 * 0.02 + 6000 * 0.03 + 90000 * 0.04 + (amt - 100000) * 0.05;
    }

    // Services fund (صندوق الخدمات الصحية والاجتماعية) = 50% of proportional fee
    const servicesFundFee = Math.round(proportional * 0.5);
    const stampAndNotice = 180;
    const totalEstimated = Math.round(proportional + servicesFundFee + stampAndNotice);

    return {
      proportionalFee: Math.round(proportional),
      servicesFundFee,
      stampAndNotice,
      totalEstimated,
      notes: 'تقدير استرشادي طبقاً لشرائح الرسم النسبي بقانون ٩٠ لسنة ١٩٤٤ وتعديلاته (٢٪ حتى ٤ آلاف، ٣٪ حتى ١٠ آلاف، ٤٪ حتى ١٠٠ ألف، ٥٪ لما زاد) مضافاً إليه رسم الصندوق.',
    };
  }, [claimAmount, claimType]);

  // Legal Interest Calculation (Article 226 Egyptian Civil Code)
  const interestInfo = useMemo(() => {
    const start = parseLocalDate(interestStartDate);
    const end = parseLocalDate(interestEndDate);
    const diffDays = Math.max(0, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
    const rate = interestNature === 'civil' ? 0.04 : 0.05;
    const years = diffDays / 365;
    const accruedInterest = Math.round((principalAmount || 0) * rate * years);
    const totalWithPrincipal = Math.round((principalAmount || 0) + accruedInterest);

    return {
      diffDays,
      years: years.toFixed(2),
      ratePercent: interestNature === 'civil' ? 4 : 5,
      accruedInterest,
      totalWithPrincipal,
    };
  }, [principalAmount, interestNature, interestStartDate, interestEndDate]);

  // Execution & Seizure Deadline Calculation
  const currentExecRule = useMemo(
    () => EXECUTION_RULES.find((r) => r.id === execRuleId) || EXECUTION_RULES[0],
    [execRuleId]
  );

  const execDeadlineInfo = useMemo(() => {
    if (!execStartDate) return null;
    return calculateEgyptianDeadlineExact(execStartDate, currentExecRule.days);
  }, [execStartDate, currentExecRule]);

  const handleCopyLegalReport = () => {
    if (!deadlineInfo) return;
    const reasonsText =
      deadlineInfo.holidayReasons.length > 0
        ? `⚠️ تنبيه إجرائي: امتد الميعاد ${deadlineInfo.extendedDays} يوم/أيام لمصادفة: ${deadlineInfo.holidayReasons
            .map((h) => h.name)
            .join(' ثم ')} طبقاً للمادة 18 مرافعات.\n`
        : '';

    const reportText = `📌 [مذكرة إجرائية بميعاد الطعن القضائي - منصة ${systemName}]
⚖️ نوع الطعن: ${currentRule.name}
🏛️ الاختصاص القضائي: ${currentRule.courtType}
📜 السند القانوني: ${currentRule.lawReference}
📅 تاريخ صدور الحكم / الإعلان: ${rulingDate}
⏳ مدة الطعن القانونية: ${currentRule.days} يوماً
🎯 آخر موعد قانوني لرفع الطعن: ${deadlineInfo.formattedTargetDate} (${deadlineInfo.targetDate})
${reasonsText}⚡ الأيام المتبقية من اليوم لاتخاذ الإجراء: ${
      deadlineInfo.remainingFromToday > 0
        ? `${deadlineInfo.remainingFromToday} يوماً`
        : deadlineInfo.remainingFromToday === 0
        ? 'ينتهي اليوم!'
        : 'انقضى الميعاد'
    }`;

    navigator.clipboard.writeText(reportText);
    setCopiedMemo(true);
    showToast('تم نسخ المذكرة الإجرائية بنجاح إلى الحافظة!', 'success');
    setTimeout(() => setCopiedMemo(false), 2500);
  };

  const handleShareWhatsApp = () => {
    if (!deadlineInfo) return;
    const msg = encodeURIComponent(
      `⚖️ *إخطار رسمي بميعاد طعن قضائي - مكتب المحاماة*\n\n` +
        `*نوع الإجراء:* ${currentRule.name}\n` +
        `*المحكمة المختصة:* ${currentRule.courtType}\n` +
        `*تاريخ الحكم/الإعلان:* ${rulingDate}\n` +
        `*آخر موعد لرفع الطعن:* ${deadlineInfo.formattedTargetDate}\n` +
        `*المدة المتبقية:* ${
          deadlineInfo.remainingFromToday >= 0 ? `${deadlineInfo.remainingFromToday} يوماً` : 'منتهٍ'
        }\n` +
        `*السند:* ${currentRule.lawReference}`
    );
    window.open(`https://api.whatsapp.com/send?text=${msg}`, '_blank');
  };

  const containerBg = isDark
    ? 'rounded-3xl border border-amber-500/30 bg-[#0c1322] p-6 sm:p-10 shadow-2xl relative overflow-hidden text-slate-100'
    : 'rounded-2xl border border-border bg-white p-5 sm:p-7 shadow-xs relative overflow-hidden text-primary';

  const cardBg = isDark
    ? 'rounded-2xl bg-slate-950 border border-slate-800 p-5 sm:p-6'
    : 'rounded-xl bg-slate-50 border border-border p-4 sm:p-5';

  const outputCardBg = isDark
    ? 'rounded-2xl bg-slate-950 border border-amber-500/20 p-6 sm:p-8'
    : 'rounded-xl bg-primary/5 border border-primary/20 p-5 sm:p-6';

  const inputStyle = isDark
    ? 'w-full h-11 px-4 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs sm:text-sm focus:border-amber-500 focus:outline-none'
    : 'w-full h-10 px-3 rounded-lg bg-white border border-border text-primary text-xs sm:text-sm focus:border-primary focus:outline-none';

  const calcTabs = [
    { id: 'appeals' as const, label: 'حاسبة مواعيد الطعون', icon: Scale },
    { id: 'fees' as const, label: 'حاسبة الرسوم القضائية', icon: Coins },
    { id: 'interest' as const, label: 'حاسبة الفوائد القانونية (4%-5%)', icon: Percent },
    { id: 'execution' as const, label: 'مواعيد التنفيذ والحجز', icon: Gavel },
  ];

  return (
    <div id="calculator" className={containerBg} dir="rtl">
      {/* Header */}
      <div className="max-w-3xl mx-auto text-center mb-7 space-y-2.5">
        <div
          className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold ${
            isDark
              ? 'bg-amber-500/10 border border-amber-500/30 text-amber-400'
              : 'bg-secondary/15 border border-secondary/30 text-secondary'
          }`}
        >
          <Calculator className="w-3.5 h-3.5" />
          <span>مجموعة الحاسبات القضائية والإجرائية المصرية (4 أدوات متكاملة)</span>
        </div>
        <h2 className={`text-xl sm:text-3xl font-black font-headline tracking-tight ${isDark ? 'text-white' : 'text-primary'}`}>
          الحاسبات القانونية الدقيقة طبقاً للقانون المصري
        </h2>
        <p className={`text-xs sm:text-sm leading-relaxed ${isDark ? 'text-slate-400' : 'text-tertiary'}`}>
          حساب حتمي لمدد الطعون مع احتساب كافة الأعياد والعطلات الرسمية المصرية والجمعة والسبت (المادة ١٨ مرافعات)، بالإضافة إلى الرسوم القضائية والفوائد ومواعيد التنفيذ.
        </p>
      </div>

      {/* 4 Calculators Tabs */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-7">
        {calcTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeCalcTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveCalcTab(tab.id)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 border ${
                active
                  ? isDark
                    ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md'
                    : 'bg-primary text-white border-primary shadow-sm'
                  : isDark
                  ? 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                  : 'bg-white text-slate-600 border-border hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* =====================================================================
          TAB 1: APPEALS DEADLINE CALCULATOR (FIXED HOLIDAYS + ZERO DATE RESET)
         ===================================================================== */}
      {activeCalcTab === 'appeals' && (
        <div className="space-y-6">
          {/* Rule Selector Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2">
            {EGYPTIAN_APPEAL_RULES.map((rule) => {
              const isSelected = rule.id === selectedRuleId;
              return (
                <button
                  key={rule.id}
                  type="button"
                  onClick={() => setSelectedRuleId(rule.id)}
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-2 border ${
                    isSelected
                      ? isDark
                        ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-500/20'
                        : 'bg-secondary text-white border-secondary shadow-sm'
                      : isDark
                      ? 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700 hover:text-white'
                      : 'bg-white text-slate-700 border-border hover:bg-slate-50'
                  }`}
                >
                  <span>{rule.name}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-md font-mono ${
                      isSelected
                        ? isDark
                          ? 'bg-slate-950/20 text-slate-950 font-black'
                          : 'bg-white/20 text-white font-black'
                        : isDark
                        ? 'bg-slate-800 text-slate-400'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {rule.badge}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Calculator Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Inputs */}
            <div className={`lg:col-span-5 ${cardBg} space-y-5 flex flex-col justify-between`}>
              <div className="space-y-4">
                <div>
                  <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-primary'}`}>
                    تاريخ صدور الحكم أو الإعلان الرسمي (محفوظ عند تبديل نوع الطعن):
                  </label>
                  <input
                    type="date"
                    value={rulingDate}
                    onChange={(e) => {
                      if (e.target.value) setRulingDate(e.target.value);
                    }}
                    className={inputStyle}
                  />
                </div>

                <div
                  className={`p-4 rounded-xl border space-y-2 text-xs ${
                    isDark ? 'bg-slate-900 border-slate-800/80' : 'bg-white border-border'
                  }`}
                >
                  <div className="flex justify-between items-center">
                    <span className={isDark ? 'text-slate-400' : 'text-tertiary'}>المحكمة المختصة بنظر الطعن:</span>
                    <span className={`font-bold ${isDark ? 'text-white' : 'text-primary'}`}>{currentRule.courtType}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className={isDark ? 'text-slate-400' : 'text-tertiary'}>المدة القانونية الصافية:</span>
                    <span className="font-mono font-bold text-amber-500">{currentRule.days} يوماً</span>
                  </div>
                  <div className={`pt-2 border-t text-[11px] leading-relaxed ${isDark ? 'border-slate-800 text-slate-400' : 'border-border text-tertiary'}`}>
                    <span className="text-amber-500 font-semibold block mb-0.5">السند في القانون المصري:</span>
                    {currentRule.lawReference}
                  </div>
                </div>

                {currentRule.legislativeNote && (
                  <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 text-[11px] text-blue-400 flex items-start gap-2 leading-relaxed">
                    <Info className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{currentRule.legislativeNote}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleCopyLegalReport}
                  className={`flex-1 h-10 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border ${
                    isDark
                      ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                      : 'bg-white hover:bg-slate-100 text-primary border-border'
                  }`}
                >
                  <Copy className="w-3.5 h-3.5 text-amber-500" />
                  <span>{copiedMemo ? 'تم النسخ بنجاح ✓' : 'نسخ المذكرة الإجرائية'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleShareWhatsApp}
                  className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all flex items-center gap-1.5"
                  title="مشاركة الميعاد عبر واتساب"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>واتساب</span>
                </button>
              </div>
            </div>

            {/* Output Card */}
            <div className={`lg:col-span-7 ${outputCardBg} flex flex-col justify-between space-y-6`}>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <span className={`text-xs font-bold ${isDark ? 'text-slate-400' : 'text-tertiary'}`}>
                    نتيجة الفحص الإجرائي الآلي (شامل العطلات الرسمية):
                  </span>
                  {deadlineInfo && (
                    <span
                      className={`text-xs font-black px-3 py-1 rounded-full ${
                        deadlineInfo.isExpired
                          ? 'bg-rose-950 text-rose-300 border border-rose-800'
                          : deadlineInfo.remainingFromToday <= 5
                          ? 'bg-amber-500/20 text-amber-500 border border-amber-500/40'
                          : 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                      }`}
                    >
                      {deadlineInfo.isExpired
                        ? `انقضى الميعاد منذ ${Math.abs(deadlineInfo.remainingFromToday)} يوماً`
                        : deadlineInfo.remainingFromToday === 0
                        ? 'ينتهي الميعاد اليوم!'
                        : `متبقي ${deadlineInfo.remainingFromToday} يوماً من اليوم`}
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  <span className={`text-xs block ${isDark ? 'text-slate-400' : 'text-tertiary'}`}>
                    آخر موعد حتمي لإيداع وتقرير الطعن:
                  </span>
                  <div className={`text-2xl sm:text-3xl font-black font-headline ${isDark ? 'text-amber-400' : 'text-primary'}`}>
                    {deadlineInfo ? deadlineInfo.formattedTargetDate : '—'}
                  </div>
                  {deadlineInfo && (
                    <div className={`text-xs font-mono ${isDark ? 'text-slate-400' : 'text-tertiary'}`}>
                      التاريخ الميلادي الدقيق: {deadlineInfo.targetDate} • إجمالي المدة الفعلية من الحكم: {deadlineInfo.remainingFromStart} يوماً
                    </div>
                  )}
                </div>

                {deadlineInfo?.wasExtended && (
                  <div
                    className={`mt-4 p-3.5 rounded-xl border text-xs flex items-start gap-2.5 leading-relaxed ${
                      isDark
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                        : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                    <div>
                      <span className="font-bold block">
                        امتداد الميعاد للعطلة الرسمية/الأسبوعية (+{deadlineInfo.extendedDays} {deadlineInfo.extendedDays === 1 ? 'يوم' : 'أيام'} — المادة ١٨ مرافعات):
                      </span>
                      صادف اليوم الأخير ({deadlineInfo.rawDate}):{' '}
                      <strong>{deadlineInfo.holidayReasons.map((h) => `${h.name} (${h.date})`).join(' ثم ')}</strong>،
                      فامتد الميعاد تلقائياً إلى أول يوم عمل تالٍ.
                    </div>
                  </div>
                )}

                <p className={`mt-4 text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-tertiary'}`}>
                  {currentRule.description}
                </p>
              </div>

              <div className={`pt-4 border-t flex items-center justify-between text-xs ${isDark ? 'border-slate-800 text-slate-400' : 'border-border text-tertiary'}`}>
                <span>تقويم الأعياد والعطلات الرسمية المصرية محدث (٢٠٢٥–٢٠٢٨)</span>
                {isDark && (
                  <Link to="/register" className="text-amber-400 hover:underline font-bold flex items-center gap-1">
                    <span>تفعيل التنبيهات التلقائية لمكتبك</span>
                    <ArrowRight className="w-3 h-3 rotate-180" />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: JUDICIAL FEES CALCULATOR (LAW 90/1944)
         ===================================================================== */}
      {activeCalcTab === 'fees' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className={`lg:col-span-5 ${cardBg} space-y-4`}>
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-primary'}`}>
                طبيعة المطالبة في صحيفة الدعوى:
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setClaimType('known')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                    claimType === 'known'
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : isDark
                      ? 'bg-slate-900 text-slate-300 border-slate-700'
                      : 'bg-white text-primary border-border'
                  }`}
                >
                  دعوى معلومة القيمة
                </button>
                <button
                  type="button"
                  onClick={() => setClaimType('unknown')}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                    claimType === 'unknown'
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : isDark
                      ? 'bg-slate-900 text-slate-300 border-slate-700'
                      : 'bg-white text-primary border-border'
                  }`}
                >
                  دعوى مجهولة القيمة
                </button>
              </div>
            </div>

            {claimType === 'known' && (
              <div>
                <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-primary'}`}>
                  قيمة المطالبة المالية (بالجنيه المصري):
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={claimAmount}
                  onChange={(e) => setClaimAmount(Number(e.target.value))}
                  className={inputStyle}
                  dir="ltr"
                />
              </div>
            )}

            <p className={`text-[11px] leading-relaxed ${isDark ? 'text-slate-400' : 'text-tertiary'}`}>
              {feesInfo.notes}
            </p>
          </div>

          <div className={`lg:col-span-7 ${outputCardBg} space-y-5`}>
            <div>
              <span className={`text-xs block mb-1 ${isDark ? 'text-slate-400' : 'text-tertiary'}`}>
                إجمالي الرسوم القضائية التقديرية لقيد الدعوى:
              </span>
              <div className={`text-3xl font-black font-mono ${isDark ? 'text-amber-400' : 'text-primary'}`}>
                {feesInfo.totalEstimated.toLocaleString('ar-EG')} ج.م.
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-border'}`}>
                <span className={`block text-[11px] ${isDark ? 'text-slate-400' : 'text-tertiary'}`}>الرسم النسبي الأساسي</span>
                <span className="font-bold font-mono text-base mt-1 block">{feesInfo.proportionalFee.toLocaleString('ar-EG')} ج.م</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-border'}`}>
                <span className={`block text-[11px] ${isDark ? 'text-slate-400' : 'text-tertiary'}`}>صندوق الخدمات القضائية</span>
                <span className="font-bold font-mono text-base mt-1 block">{feesInfo.servicesFundFee.toLocaleString('ar-EG')} ج.م</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-border'}`}>
                <span className={`block text-[11px] ${isDark ? 'text-slate-400' : 'text-tertiary'}`}>دمغة محاماة وإعلانات</span>
                <span className="font-bold font-mono text-base mt-1 block">{feesInfo.stampAndNotice.toLocaleString('ar-EG')} ج.م</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: LEGAL INTEREST CALCULATOR (ART. 226 CIVIL CODE)
         ===================================================================== */}
      {activeCalcTab === 'interest' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className={`lg:col-span-5 ${cardBg} space-y-4`}>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setInterestNature('civil')}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                  interestNature === 'civil'
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : isDark
                    ? 'bg-slate-900 text-slate-300 border-slate-700'
                    : 'bg-white text-primary border-border'
                }`}
              >
                مسألة مدنية (٤٪ سنوياً)
              </button>
              <button
                type="button"
                onClick={() => setInterestNature('commercial')}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                  interestNature === 'commercial'
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : isDark
                    ? 'bg-slate-900 text-slate-300 border-slate-700'
                    : 'bg-white text-primary border-border'
                }`}
              >
                مسألة تجارية (٥٪ سنوياً)
              </button>
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-primary'}`}>
                أصل مبلغ الدين المقضي به (ج.م.):
              </label>
              <input
                type="number"
                min={0}
                value={principalAmount}
                onChange={(e) => setPrincipalAmount(Number(e.target.value))}
                className={inputStyle}
                dir="ltr"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-primary'}`}>
                  من تاريخ المطالبة القضائية:
                </label>
                <input
                  type="date"
                  value={interestStartDate}
                  onChange={(e) => setInterestStartDate(e.target.value)}
                  className={inputStyle}
                />
              </div>
              <div>
                <label className={`block text-xs font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-primary'}`}>
                  حتى تاريخ تمام السداد:
                </label>
                <input
                  type="date"
                  value={interestEndDate}
                  onChange={(e) => setInterestEndDate(e.target.value)}
                  className={inputStyle}
                />
              </div>
            </div>
          </div>

          <div className={`lg:col-span-7 ${outputCardBg} flex flex-col justify-between space-y-5`}>
            <div className="space-y-2">
              <span className={`text-xs block ${isDark ? 'text-slate-400' : 'text-tertiary'}`}>
                الفوائد القانونية المستحقة (المادة ٢٢٦ من القانون المدني المصري — {interestInfo.ratePercent}٪):
              </span>
              <div className={`text-3xl font-black font-mono ${isDark ? 'text-amber-400' : 'text-primary'}`}>
                {interestInfo.accruedInterest.toLocaleString('ar-EG')} ج.م.
              </div>
              <p className={`text-xs font-mono ${isDark ? 'text-slate-400' : 'text-tertiary'}`}>
                مدة التأخير: {interestInfo.diffDays} يوماً ({interestInfo.years} سنة)
              </p>
            </div>

            <div className={`p-4 rounded-xl border flex items-center justify-between ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-border'}`}>
              <span className="text-xs font-bold">إجمالي المبلغ الواجب تحصيله (الأصل + الفائدة):</span>
              <span className="text-lg font-black font-mono text-emerald-500">
                {interestInfo.totalWithPrincipal.toLocaleString('ar-EG')} ج.م.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 4: EXECUTION & SEIZURE DEADLINES CALCULATOR
         ===================================================================== */}
      {activeCalcTab === 'execution' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className={`lg:col-span-5 ${cardBg} space-y-4`}>
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-primary'}`}>
                نوع إجراء التنفيذ أو الحجز:
              </label>
              <select
                value={execRuleId}
                onChange={(e) => setExecRuleId(e.target.value)}
                className={inputStyle}
              >
                {EXECUTION_RULES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.days} يوماً)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-primary'}`}>
                تاريخ توقيع الحجز / صدور الأمر / الإعلان:
              </label>
              <input
                type="date"
                value={execStartDate}
                onChange={(e) => {
                  if (e.target.value) setExecStartDate(e.target.value);
                }}
                className={inputStyle}
              />
            </div>

            <div className={`p-3 rounded-xl border text-[11px] leading-relaxed ${isDark ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-white border-border text-tertiary'}`}>
              <strong className="text-amber-500 block mb-0.5">{currentExecRule.lawReference}</strong>
              {currentExecRule.description}
            </div>
          </div>

          <div className={`lg:col-span-7 ${outputCardBg} flex flex-col justify-between space-y-5`}>
            <div className="space-y-2">
              <span className={`text-xs block ${isDark ? 'text-slate-400' : 'text-tertiary'}`}>
                الميعاد الحتمي لرفع الدعوى أو الإجراء قبل السقوط:
              </span>
              <div className={`text-2xl sm:text-3xl font-black font-headline ${isDark ? 'text-amber-400' : 'text-primary'}`}>
                {execDeadlineInfo ? execDeadlineInfo.formattedTargetDate : '—'}
              </div>
              {execDeadlineInfo && (
                <div className={`text-xs font-mono ${isDark ? 'text-slate-400' : 'text-tertiary'}`}>
                  الموعد الميلادي: {execDeadlineInfo.targetDate} • المتبقي من اليوم: {execDeadlineInfo.remainingFromToday} يوماً
                </div>
              )}
            </div>

            {execDeadlineInfo?.wasExtended && (
              <div
                className={`p-3.5 rounded-xl border text-xs flex items-start gap-2 ${
                  isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <Calendar className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                <span>
                  امتد الميعاد تلقائياً لمصادفة: {execDeadlineInfo.holidayReasons.map((h) => h.name).join(' ثم ')} (المادة ١٨ مرافعات).
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
