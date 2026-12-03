import React, { useState } from 'react';
import {
  Globe,
  ExternalLink,
  Copy,
  Sparkles,
  CheckCircle2,
  Calendar,
  Gavel,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Textarea } from '../ui/textarea';
import { useToast } from './Toast';

interface CourtPortalHelperProps {
  caseNumber: string;
  caseYear?: number;
  courtName: string;
  circuit?: string;
  onParsedRollDecision?: (parsed: {
    sessionDate: string;
    decision: string;
    nextSessionDate: string;
  }) => void;
}

export const CourtPortalHelper: React.FC<CourtPortalHelperProps> = ({
  caseNumber,
  caseYear,
  courtName,
  circuit,
  onParsedRollDecision,
}) => {
  const { showToast } = useToast();
  const [pastedRollText, setPastedRollText] = useState('');
  const [parsedResult, setParsedResult] = useState<{
    sessionDate: string;
    decision: string;
    nextSessionDate: string;
  } | null>(null);

  const querySummary = `المحكمة: ${courtName} | رقم الدعوى: ${caseNumber}${caseYear ? ` لسنة ${caseYear}` : ''}${
    circuit ? ` | الدائرة: ${circuit}` : ''
  }`;

  const handleCopyQuery = () => {
    navigator.clipboard.writeText(`${caseNumber}`);
    showToast(`تم نسخ رقم الدعوى (${caseNumber}) للاستعلام المباشر في بوابة العدالة!`, 'success');
  };

  const handleParseRoll = () => {
    const raw = pastedRollText.trim();
    if (!raw) {
      showToast('يرجى لصق نص القرار المنسوخ من بوابة مصر الرقمية أو وزارة العدل أولاً.', 'error');
      return;
    }

    // Extract dates in YYYY-MM-DD or DD/MM/YYYY or DD-MM-YYYY
    const dateMatches = Array.from(raw.matchAll(/(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})/g)).map(
      (m) => {
        const val = m[1].replace(/\//g, '-');
        const parts = val.split('-');
        if (parts[0].length === 4) {
          return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
        }
        return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
      }
    );

    const todayIso = new Date().toISOString().split('T')[0];
    const sessionDate = dateMatches[0] || todayIso;
    const nextSessionDate = dateMatches[1] || '';

    // Extract decision text
    const decisionLine =
      raw
        .split('\n')
        .find((l) => l.includes('القرار') || l.includes('تأجلت') || l.includes('حجزت') || l.includes('الحكم')) ||
      raw.slice(0, 140);

    const result = {
      sessionDate,
      decision: decisionLine.replace(/^(القرار\s*:?\s*)/, '').trim(),
      nextSessionDate,
    };

    setParsedResult(result);
    showToast('تم تفريغ بيانات الرول واستخراج القرار والتواريخ بنجاح!', 'success');
  };

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h4 className="text-sm font-bold text-primary flex items-center gap-2">
            <Globe className="w-4 h-4 text-indigo-600" />
            <span>الاستعلام من بوابة محاكم مصر الرقمية ووزارة العدل</span>
          </h4>
          <p className="text-xs text-muted-foreground">
            {querySummary}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <Button size="sm" variant="outline" onClick={handleCopyQuery} className="h-8 text-xs bg-white gap-1">
            <Copy className="w-3.5 h-3.5 text-indigo-600" />
            <span>نسخ رقم الدعوى</span>
          </Button>
          <a
            href="https://digital.gov.eg/categories/5ce6953967c1032426206478"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors"
          >
            <span>فتح بوابة مصر الرقمية</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href="https://moj.gov.eg/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white border border-indigo-200 hover:bg-indigo-50 text-indigo-900 text-xs font-semibold transition-colors"
          >
            <span>موقع وزارة العدل</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Smart Roll Decision Paste */}
      <div className="pt-3 border-t border-indigo-200/70 space-y-2.5">
        <label className="block text-xs font-bold text-indigo-950">
          المحلل التلقائي لرول الجلسات (الصق نص نتيجة الاستعلام من البوابة لتحويله فوراً لجلسة مسجلة):
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <Textarea
            rows={2}
            value={pastedRollText}
            onChange={(e) => setPastedRollText(e.target.value)}
            placeholder="مثال: جلسة 15/12/2026 — القرار: تأجلت لجلسة 20/01/2027 للاطلاع وتقديم المستندات..."
            className="text-xs bg-white flex-1"
          />
          <Button
            type="button"
            onClick={handleParseRoll}
            className="h-auto py-2 px-4 bg-primary text-white text-xs font-bold gap-1.5 shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>تفريغ القرار تلقائياً</span>
          </Button>
        </div>

        {parsedResult && (
          <div className="p-3 rounded-xl bg-white border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-bold text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>البيانات المستخرجة من نص الرول:</span>
              </div>
              <p className="text-slate-700">
                <strong>تاريخ الجلسة:</strong> {parsedResult.sessionDate} •{' '}
                <strong>القرار:</strong> {parsedResult.decision}
                {parsedResult.nextSessionDate && (
                  <> • <strong>القادمة:</strong> {parsedResult.nextSessionDate}</>
                )}
              </p>
            </div>
            {onParsedRollDecision && (
              <Button
                size="sm"
                onClick={() => onParsedRollDecision(parsedResult)}
                className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shrink-0"
              >
                <Gavel className="w-3.5 h-3.5" />
                <span>اعتماد وإدراج بالرول والأجندة</span>
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
