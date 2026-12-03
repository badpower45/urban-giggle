import React, { useState, useRef } from 'react';
import {
  FileSpreadsheet,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  X,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { appStore } from '../../lib/api/store';
import { canPerformAction } from '../../lib/api/quotas';
import { logAuditEvent } from '../../lib/api/audit';
import { useToast } from './Toast';

interface ExcelImportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entity: 'cases' | 'clients';
  onImported?: () => void;
}

function parseCsvLines(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  const lines = clean.split(/\r?\n/).filter((l) => l.trim().length > 0);

  for (const line of lines) {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if ((ch === ',' || ch === ';' || ch === '\t') && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    rows.push(cells);
  }
  return rows;
}

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({
  open,
  onOpenChange,
  entity,
  onImported,
}) => {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [parsedRows, setParsedRows] = useState<string[][]>([]);
  const [fileName, setFileName] = useState('');
  const [importing, setImporting] = useState(false);

  const isCases = entity === 'cases';

  const handleDownloadTemplate = () => {
    const csvContent = isCases
      ? '\uFEFFعنوان الدعوى,رقم الدعوى,السنة,اسم الموكل,اسم الخصم,المحكمة,الدائرة,نوع القضية,إجمالي الأتعاب,المسدد\n' +
        'دعوى تعويض عقد توريد,4512,2026,شركة النيل التجارية,شركة الأمل للمقاولات,محكمة شمال القاهرة الابتدائية,الدائرة 7 مدني,مدني كلي,25000,10000\n' +
        'جنحة شيك بدون رصيد,1824,2026,أحمد محمود السيد,طارق حسنين,محكمة جنح الدقي,دائرة الجنح,جنح وتعديات,12000,5000'
      : '\uFEFFالاسم الكامل,نوع الموكل (individual/company),رقم الهاتف,البريد الإلكتروني,الرقم القومي أو السجل,العنوان\n' +
        'أحمد محمود السعيد,individual,01099887766,ahmed@example.com,29001010123456,مدينة نصر - القاهرة\n' +
        'شركة الفتح للتجارة,company,01122334455,info@alfath.eg,543210,التجمع الخامس - القاهرة الجديدة';

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = isCases ? 'قالب_استيراد_القضايا_Excel.csv' : 'قالب_استيراد_الموكلين_Excel.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('تم تحميل قالب Excel/CSV الجاهز بنجاح!', 'success');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    try {
      const text = await file.text();
      const rows = parseCsvLines(text);
      if (rows.length < 2) {
        showToast('الملف فارغ أو لا يحتوي على صفوف بيانات صالحة.', 'error');
        setParsedRows([]);
        return;
      }
      // Skip header row
      setParsedRows(rows.slice(1));
      showToast(`تمت قراءة ${rows.length - 1} صف من الملف للمعاينة.`, 'info');
    } catch {
      showToast('تعذر قراءة الملف. يرجى حفظ الجدول بصيغة CSV UTF-8 من Excel.', 'error');
    }
  };

  const handleConfirmImport = () => {
    if (parsedRows.length === 0) return;

    if (isCases) {
      const quotaCheck = canPerformAction('create_case');
      if (!quotaCheck.allowed) {
        showToast(quotaCheck.reason || 'تم الوصول للحد الأقصى للقضايا في باقتك.', 'error');
        return;
      }
    }

    setImporting(true);
    let importedCount = 0;

    try {
      const firmId = appStore.getFirm()?.id || 'firm-1';
      const userId = appStore.getUser()?.id || 'user-1';

      if (isCases) {
        for (const row of parsedRows) {
          const title = row[0]?.trim();
          if (!title) continue;
          const clientName = row[3]?.trim() || 'موكل مستورد';
          let client = appStore.getClients().find((c) => c.full_name === clientName);
          if (!client) {
            client = appStore.addClient({
              full_name: clientName,
              client_type: 'individual',
              phone: '',
            });
          }

          appStore.addCase({
            firm_id: firmId,
            client_id: client.id,
            court_id: 'c2',
            case_type_id: 'ct2',
            case_type_name: row[7]?.trim() || 'مدني كلي',
            title,
            case_number: row[1]?.trim() || String(Math.floor(1000 + Math.random() * 9000)),
            case_year: Number(row[2]) || new Date().getFullYear(),
            client_name: clientName,
            opponent_name: row[4]?.trim() || 'غير محدد',
            court_name: row[5]?.trim() || 'محكمة شمال القاهرة الابتدائية',
            court_governorate: 'القاهرة',
            circuit: row[6]?.trim() || 'الدائرة الأولى',
            client_role: 'plaintiff',
            status: 'active',
            filing_date: new Date().toISOString().split('T')[0],
            total_fees: Number(row[8]) || 0,
            total_paid: Number(row[9]) || 0,
            created_by: userId,
          });
          importedCount++;
        }
      } else {
        for (const row of parsedRows) {
          const fullName = row[0]?.trim();
          if (!fullName) continue;
          const cType = row[1]?.trim() === 'company' ? 'company' : 'individual';
          appStore.addClient({
            full_name: fullName,
            client_type: cType,
            phone: row[2]?.trim() || '',
            email: row[3]?.trim() || undefined,
            national_id: cType === 'individual' ? row[4]?.trim() || undefined : undefined,
            company_reg: cType === 'company' ? row[4]?.trim() || undefined : undefined,
            address: row[5]?.trim() || undefined,
          });
          importedCount++;
        }
      }

      logAuditEvent({
        action_type: isCases ? 'إنشاء قضية' : 'إضافة موكل',
        description: `استيراد جماعي من ملف Excel/CSV (${fileName}): تم إدراج ${importedCount} ${
          isCases ? 'قضية' : 'موكل'
        } بنجاح.`,
        status: 'success',
      });

      showToast(`تم استيراد ${importedCount} ${isCases ? 'قضية' : 'موكل'} بنجاح إلى النظام!`, 'success');
      setParsedRows([]);
      setFileName('');
      onImported?.();
      onOpenChange(false);
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-primary">
            <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
            <span>
              استيراد {isCases ? 'القضايا' : 'الموكلين'} جماعياً من Excel / CSV
            </span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2 text-xs">
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 text-emerald-900">
              <strong className="block">الخطوة ١: حمّل قالب Excel القياسي</strong>
              <span className="text-[11px]">
                احفظ ملف Excel لديك بصيغة CSV UTF-8 أو استخدم القالب الجاهز لتطابق الأعمدة آلياً.
              </span>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleDownloadTemplate}
              className="h-8 bg-white border-emerald-300 text-emerald-900 gap-1.5 shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تحميل قالب CSV</span>
            </Button>
          </div>

          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-border hover:border-primary rounded-xl p-6 text-center cursor-pointer bg-slate-50/70 hover:bg-slate-100/70 transition-colors"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt"
              onChange={handleFileChange}
              className="hidden"
            />
            <Upload className="w-7 h-7 text-primary mx-auto mb-2" />
            <p className="font-bold text-primary">
              {fileName ? `الملف المختار: ${fileName}` : 'اضغط لاختيار ملف CSV المحفوظ من Excel'}
            </p>
            <p className="text-[11px] text-muted-foreground mt-1">
              يدعم اللغة العربية الكاملة (UTF-8) ومعاينة الصفوف قبل الاعتماد
            </p>
          </div>

          {parsedRows.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between font-bold text-primary">
                <span className="flex items-center gap-1.5 text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تمت قراءة {parsedRows.length} سجل جاهز للاستيراد</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setParsedRows([]);
                    setFileName('');
                  }}
                  className="text-rose-600 hover:underline flex items-center gap-1"
                >
                  <X className="w-3 h-3" /> مسح
                </button>
              </div>

              <div className="max-h-44 overflow-auto border border-border rounded-lg bg-white">
                <table className="w-full text-[11px] text-start border-collapse">
                  <thead className="bg-slate-100 font-bold sticky top-0">
                    <tr>
                      <th className="p-2 border-b">#</th>
                      <th className="p-2 border-b">{isCases ? 'عنوان الدعوى' : 'الاسم'}</th>
                      <th className="p-2 border-b">{isCases ? 'الرقم' : 'النوع'}</th>
                      <th className="p-2 border-b">{isCases ? 'الموكل' : 'الهاتف'}</th>
                      <th className="p-2 border-b">{isCases ? 'المحكمة' : 'البريد'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {parsedRows.slice(0, 10).map((r, i) => (
                      <tr key={i}>
                        <td className="p-2 font-mono">{i + 1}</td>
                        <td className="p-2 font-semibold">{r[0] || '—'}</td>
                        <td className="p-2">{r[1] || '—'}</td>
                        <td className="p-2">{isCases ? r[3] || '—' : r[2] || '—'}</td>
                        <td className="p-2">{isCases ? r[5] || '—' : r[3] || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            إلغاء
          </Button>
          <Button
            type="button"
            disabled={parsedRows.length === 0 || importing}
            onClick={handleConfirmImport}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            {importing ? 'جارٍ الاستيراد...' : `استيراد ${parsedRows.length} سجل الآن`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
