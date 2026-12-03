import React, { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  Briefcase,
  Gavel,
  Calendar,
  Clock,
  DollarSign,
  FileText,
  User,
  ArrowRight,
  ArrowLeft,
  Plus,
  Edit,
  CheckCircle2,
  AlertTriangle,
  Building,
  ShieldAlert,
  Printer,
  Sparkles,
  Receipt,
  FileCheck,
  Scale,
  FolderOpen,
  Send,
  ExternalLink,
  Info,
  Check,
  Image as ImageIcon,
  Upload,
  Trash2,
  Eye,
  Search,
  ChevronRight,
  ChevronLeft,
  Download,
  ZoomIn,
  X,
  Copy,
  BookOpen,
} from "lucide-react";
import { logAuditEvent } from "../../lib/api/audit";
import { canPerformAction } from "../../lib/api/quotas";
import { useToast } from "../../components/common/Toast";
import { CASSATION_PRINCIPLES } from "../../lib/data/cassationPrinciples";
import { CourtPortalHelper } from "../../components/common/CourtPortalHelper";
import { VoiceDictationButton } from "../../components/common/VoiceDictationButton";
import { sendWhatsAppSessionNotification, getOrCreateClientPortalCode } from "../../lib/api/whatsapp";
import { apiClient } from "../../lib/api/client";
import { appStore } from "../../lib/api/store";
import { Case, CourtSession, LegalDeadline, Task, PoliceReport } from "../../types";
import { ContractInstance } from "../../types/contract";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../../components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "../../components/ui/dialog";
import { Input } from "../../components/ui/input";
import {
  formatCurrency,
  formatDate,
  getDaysRemaining,
  getDeadlineUrgencyLabel,
} from "../../lib/utils";
import {
  EGYPTIAN_LEGAL_PROCEDURE_RULES,
  calculateStatutoryDeadline,
} from "../../lib/data/egyptianLegalWorkflows";

// Common contract choices when generating from a case
const CASE_CONTRACT_OPTIONS = [
  {
    id: "tmpl-retainer-lawyer",
    title: "عقد اتفاق وتحديد أتعاب محاماة ووكالة قضائية",
    badge: "الأكثر طلباً",
    description: "عقد رسمي لتحديد الأتعاب والمصروفات ومراحل السير في الدعوى طبقاً لقانون المحاماة رقم 17 لسنة 1983.",
    category: "أتعاب ومحاماة",
  },
  {
    id: "tmpl-settlement-court",
    title: "إقرار تصالح وتنازل نهائي عن جنحة / دعوى قضائية",
    badge: "تصالح قضائي",
    description: "صيغة تصالح رسمي وتنازل بات لا رجعة فيه يُقدم للنيابة العامة وهيئة المحكمة لإنهاء النزاع.",
    category: "إقرارات ومصالحات",
  },
  {
    id: "tmpl-financial-release",
    title: "إقرار ومخالصة مالية نهائية وإبراء ذمة شامل",
    badge: "مخالصة",
    description: "مخالصة باستلام كامل المستحقات والمبالغ المقضي بها وإبراء ذمة الطرف الخصم إبراءً شاملاً.",
    category: "ماليات ومخالصات",
  },
  {
    id: "tmpl-sale-apartment",
    title: "عقد بيع نهائي لشقة سكنية / عقار",
    badge: "عقارات",
    description: "عقد بيع نهائي متضمن حصة شائعة في الأرض وأركان الملكية وإجراءات صحة التوقيع أو النفاذ.",
    category: "بيوع ونقل ملكية",
  },
  {
    id: "tmpl-lease-residential",
    title: "عقد إيجار وحدة سكنية (خاضع للقانون 4 لسنة 1996)",
    badge: "إيجارات",
    description: "عقد إيجار مشاهرة محدد المدة خاضع لأحكام القانون المدني مع التزام بالصيغة التنفيذية.",
    category: "إيجار وسكن",
  },
  {
    id: "tmpl-commercial-partnership",
    title: "عقد اتفاق شراكة ومحاصة في مشروع تجاري",
    badge: "شركات",
    description: "تنظيم حصص الشركاء والأرباح والإدارة واختصاص التحكيم أو المحكمة الاقتصادية.",
    category: "شركات وتجارة",
  },
  {
    id: "tmpl-lawsuit-compensation",
    title: "صحيفة افتتاح دعوى تعويض مدني (مادة ١٦٣ مدني)",
    badge: "صحيفة دعوى",
    description: "صحيفة دعوى تعويض مكتملة الأركان شاملة الوقائع والأسانيد والطلبات وإعلان المحضرين.",
    category: "صحف دعاوى",
  },
  {
    id: "tmpl-notice-termination",
    title: "إنذار رسمي على يد محضر بفسخ عقد وتنفيذ التزام",
    badge: "إنذار رسمي",
    description: "صيغة إنذار رسمي مُعلَن على يد محضر قبل رفع دعوى الفسخ أو التعويض.",
    category: "إنذارات وإعذارات",
  },
  {
    id: "tmpl-demand-payment",
    title: "إعذار رسمي بالوفاء بمديونية قبل رفع الدعوى (مادة ٢١٨)",
    badge: "إعذار رسمي",
    description: "إعذار رسمي لوضع المدين موضع المتأخر وبدء سريان الفوائد القانونية.",
    category: "إنذارات وإعذارات",
  },
  {
    id: "tmpl-appeal-petition",
    title: "صحيفة استئناف حكم مدني / تجاري (مادة ٢٢٧ مرافعات)",
    badge: "استئناف",
    description: "صحيفة استئناف بأسباب القصور في التسبيب ومخالفة القانون والطلبات الختامية.",
    category: "طعون ومذكرات",
  },
  {
    id: "tmpl-defense-memo",
    title: "مذكرة دفاع ختامية مقدمة للمحكمة",
    badge: "مذكرة دفاع",
    description: "مذكرة دفاع شاملة للدفوع الشكلية والموضوعية والطلبات الختامية.",
    category: "طعون ومذكرات",
  },
];

export const CaseDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [caseData, setCaseData] = useState<Case | null>(null);
  const [sessions, setSessions] = useState<CourtSession[]>([]);
  const [deadlines, setDeadlines] = useState<LegalDeadline[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [policeReports, setPoliceReports] = useState<PoliceReport[]>([]);
  const [contracts, setContracts] = useState<ContractInstance[]>([]);
  const [expenses, setExpenses] = useState<Array<{ id: string; title: string; amount: number; date: string; case_id?: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Modal Dialogs
  // 1. Session Modal
  const [isAddSessionOpen, setIsAddSessionOpen] = useState(false);
  const [sessionDate, setSessionDate] = useState("");
  const [sessionReason, setSessionReason] = useState("");
  const [nextDate, setNextDate] = useState("");

  // 2. Deadline Modal
  const [isAddDeadlineOpen, setIsAddDeadlineOpen] = useState(false);
  const [selectedRuleId, setSelectedRuleId] = useState(EGYPTIAN_LEGAL_PROCEDURE_RULES[3].id); // Default: civil appeal
  const [deadlineType, setDeadlineType] = useState(EGYPTIAN_LEGAL_PROCEDURE_RULES[3].name);
  const [judgmentDate, setJudgmentDate] = useState(new Date().toISOString().split("T")[0]);
  const [deadlineDate, setDeadlineDate] = useState("");
  const [deadlineDesc, setDeadlineDesc] = useState("");
  const [holidayExtended, setHolidayExtended] = useState(false);

  // 3. Contract Generation Modal
  const [isContractModalOpen, setIsContractModalOpen] = useState(false);
  const [selectedContractTemplateId, setSelectedContractTemplateId] = useState(CASE_CONTRACT_OPTIONS[0].id);

  // 4. Task Modal
  const [isAddTaskOpen, setIsAddTaskOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [taskPriority, setTaskPriority] = useState<"urgent" | "high" | "medium" | "low">("high");

  // 5. Expense Modal
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [expenseTitle, setExpenseTitle] = useState("");
  const [expenseAmount, setExpenseAmount] = useState(500);
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().split("T")[0]);

  // 6. Documents & Multi-Page Papers State
  const { showToast } = useToast();
  const [caseDocuments, setCaseDocuments] = useState<Array<{
    id: string;
    case_id: string;
    title: string;
    category: string;
    notes?: string;
    created_at: string;
    images: Array<{ id: string; name: string; url: string; size?: number }>;
  }>>([]);
  const [docSearch, setDocSearch] = useState("");
  const [docCategoryFilter, setDocCategoryFilter] = useState("all");

  const [isAddDocOpen, setIsAddDocOpen] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState("");
  const [newDocCategory, setNewDocCategory] = useState("حافظة مستندات");
  const [newDocNotes, setNewDocNotes] = useState("");
  const [newDocImages, setNewDocImages] = useState<Array<{ id: string; name: string; url: string; size?: number }>>([]);
  const [isUploadingFiles, setIsUploadingFiles] = useState(false);

  const [activeViewingDoc, setActiveViewingDoc] = useState<{
    id: string;
    case_id: string;
    title: string;
    category: string;
    notes?: string;
    created_at: string;
    images: Array<{ id: string; name: string; url: string; size?: number }>;
  } | null>(null);
  const [viewingImageIdx, setViewingImageIdx] = useState(0);

  // 7. Cassation Principles Search State
  const [cassationSearch, setCassationSearch] = useState("");
  const [cassationCategory, setCassationCategory] = useState("all");

  const loadCaseDocuments = () => {
    if (!id) return;
    try {
      const raw = localStorage.getItem(`baseera_case_docs_${id}`);
      if (raw) {
        setCaseDocuments(JSON.parse(raw));
      } else {
        setCaseDocuments([]);
      }
    } catch (err) {
      console.warn('[loadCaseDocuments] error:', err);
    }
  };

  const saveCaseDocuments = (docs: typeof caseDocuments) => {
    if (!id) return;
    try {
      localStorage.setItem(`baseera_case_docs_${id}`, JSON.stringify(docs));
      setCaseDocuments(docs);
    } catch (err) {
      console.warn('[saveCaseDocuments] error:', err);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploadingFiles(true);
    const promises = Array.from(files).map((file, idx) => {
      return new Promise<{ id: string; name: string; url: string; size?: number }>((resolve) => {
        const reader = new FileReader();
        reader.onload = (event) => {
          resolve({
            id: `img-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
            name: file.name,
            url: event.target?.result as string,
            size: file.size,
          });
        };
        reader.readAsDataURL(file);
      });
    });

    Promise.all(promises).then((results) => {
      setNewDocImages((prev) => [...prev, ...results]);
      setIsUploadingFiles(false);
      showToast(`تمت إضافة ${results.length} صورة إلى المستند!`, "info");
    });
  };

  const handleCreateDocument = (e: React.FormEvent) => {
    e.preventDefault();
    const quotaCheck = canPerformAction("upload_document");
    if (!quotaCheck.allowed) {
      showToast(quotaCheck.reason || "تم استنفاد السعة التخزينية المتاحة لباقتك.", "error");
      return;
    }

    if (!newDocTitle.trim()) {
      showToast("يرجى إدخال اسم أو عنوان المستند.", "error");
      return;
    }

    if (newDocImages.length === 0) {
      showToast("يرجى اختيار أو رفع صورة واحدة على الأقل للمستند.", "error");
      return;
    }

    const newDoc = {
      id: `doc-${Date.now()}`,
      case_id: id || "",
      title: newDocTitle.trim(),
      category: newDocCategory,
      notes: newDocNotes.trim(),
      created_at: new Date().toISOString(),
      images: newDocImages,
    };

    const updated = [newDoc, ...caseDocuments];
    saveCaseDocuments(updated);

    logAuditEvent({
      action_type: "رفع مستند",
      description: `رفع مستند جديد: "${newDoc.title}" (${newDoc.images.length} صور/صفحات) في القضية ${caseData?.case_number || ""}`,
      status: "success",
    });

    showToast(`تم أرشفة وحفظ المستند "${newDoc.title}" بنجاح!`, "success");
    setIsAddDocOpen(false);
    setNewDocTitle("");
    setNewDocCategory("حافظة مستندات");
    setNewDocNotes("");
    setNewDocImages([]);
  };

  const handleDeleteDocument = (docId: string, docTitle: string) => {
    if (!confirm(`هل أنت متأكد من حذف المستند "${docTitle}" نهائياً من ملف القضية؟`)) return;

    const updated = caseDocuments.filter((d) => d.id !== docId);
    saveCaseDocuments(updated);

    logAuditEvent({
      action_type: "حذف مستند",
      description: `تم حذف المستند "${docTitle}" من القضية ${caseData?.case_number || ""}`,
      status: "warning",
    });

    if (activeViewingDoc?.id === docId) {
      setActiveViewingDoc(null);
    }
    showToast(`تم حذف المستند بنجاح.`, "info");
  };

  const filteredDocuments = caseDocuments.filter((doc) => {
    const matchesSearch =
      docSearch === "" ||
      doc.title.toLowerCase().includes(docSearch.toLowerCase()) ||
      (doc.notes && doc.notes.toLowerCase().includes(docSearch.toLowerCase())) ||
      doc.category.toLowerCase().includes(docSearch.toLowerCase());

    const matchesCategory = docCategoryFilter === "all" || doc.category === docCategoryFilter;
    return matchesSearch && matchesCategory;
  });

  const loadAll = async () => {
    if (!id) return;
    try {
      setLoading(true);
      loadCaseDocuments();
      const c = await apiClient.getCaseById(id);
      setCaseData(c);

      const allSessions = await apiClient.getSessionsByCase(id);
      setSessions(allSessions);

      const allDeadlines = await apiClient.getDeadlines();
      setDeadlines(allDeadlines.filter((d) => d.case_id === id));

      const allTasks = await apiClient.getTasks();
      setTasks(allTasks.filter((t) => t.case_id === id));

      const linkedReports = await apiClient.getPoliceReportsByCase(id);
      setPoliceReports(linkedReports);

      const caseContracts = await apiClient.getContracts(id);
      setContracts(caseContracts);

      const caseExpenses = await apiClient.getExpenses(id);
      setExpenses(caseExpenses);
    } catch (err) {
      console.error(err);
      navigate("/firm/cases");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    loadCaseDocuments();
    const unsubscribe = appStore.subscribe(() => {
      if (id) {
        const c = appStore.getCaseById(id);
        if (c) setCaseData(c);
        setSessions(appStore.getSessionsByCase(id));
        setDeadlines(appStore.getDeadlines().filter((d) => d.case_id === id));
        setTasks(appStore.getTasks().filter((t) => t.case_id === id));
        setPoliceReports(appStore.getPoliceReportsByCase(id));
        setContracts(appStore.getContracts(id));
        setExpenses(appStore.getExpenses(id));
        loadCaseDocuments();
      }
    });
    return () => unsubscribe();
  }, [id]);

  // Recalculate deadline modal date
  useEffect(() => {
    const rule = EGYPTIAN_LEGAL_PROCEDURE_RULES.find((r) => r.id === selectedRuleId);
    if (!rule) return;
    setDeadlineType(rule.name);
    if (judgmentDate) {
      const calc = calculateStatutoryDeadline(judgmentDate, rule.days);
      setDeadlineDate(calc.targetDate);
      setHolidayExtended(calc.wasExtended);
    }
  }, [selectedRuleId, judgmentDate]);

  const showNotification = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  // Handlers
  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !sessionDate) return;
    try {
      await apiClient.createSession({
        case_id: id,
        case_title: caseData?.title,
        case_court: caseData?.court_name,
        case_client: caseData?.client_name,
        session_date: sessionDate,
        adjournment_reason: sessionReason || "جلسة مرافعة وتقديم مستندات",
        next_session_date: nextDate || null,
        outcome_type: "adjourned",
      });
      setIsAddSessionOpen(false);
      setSessionDate("");
      setSessionReason("");
      setNextDate("");
      showNotification("تم تثبيت الجلسة بنجاح وتحديث أجندة المحكمة.");
      await loadAll();
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateDeadline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !deadlineDate) return;
    try {
      const rule = EGYPTIAN_LEGAL_PROCEDURE_RULES.find((r) => r.id === selectedRuleId);
      await apiClient.createDeadline({
        case_id: id,
        case_title: caseData?.title,
        type: deadlineType,
        deadline_date: deadlineDate,
        urgency: "critical",
        description: deadlineDesc || (rule ? `${rule.legalArticle} - تاريخ صدور الحكم ${judgmentDate}` : `ميعاد قانوني`),
        is_confirmed: true,
      });
      setIsAddDeadlineOpen(false);
      setDeadlineDesc("");
      showNotification("تم حفظ الميعاد القانوني وإدراجه في لوحة المواعيد والتقويم القضائي.");
      await loadAll();
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !taskTitle.trim()) return;
    try {
      await apiClient.createTask({
        case_id: id,
        case_title: caseData?.title,
        title: taskTitle.trim(),
        description: `مهمة مرتبطة بالقضية: ${caseData?.title}`,
        priority: taskPriority,
        status: "pending",
        assigned_to: caseData?.assigned_to || "01a08460-b523-7667-b6cd-7863e99c38c7",
        assigned_to_name: caseData?.assigned_to_name || "محمد السيد",
        due_date: taskDueDate || new Date().toISOString().split("T")[0],
      });
      setIsAddTaskOpen(false);
      setTaskTitle("");
      setTaskDueDate("");
      showNotification("تم إضافة المهمة بنجاح وإسنادها للمحامي المسؤول.");
      await loadAll();
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !expenseTitle.trim() || expenseAmount <= 0) return;
    try {
      await apiClient.addExpense({
        case_id: id,
        title: expenseTitle.trim(),
        amount: Number(expenseAmount),
        date: expenseDate,
      });
      setIsAddExpenseOpen(false);
      setExpenseTitle("");
      setExpenseAmount(500);
      showNotification("تم تسجيل المصروف القضائي وإضافته للسجل المالي للمكتب.");
      await loadAll();
    } catch (err) {
      console.error(err);
    }
  };

  const handleProceedToContract = () => {
    if (!caseData) return;
    setIsContractModalOpen(false);
    navigate(`/firm/contracts?templateId=${selectedContractTemplateId}&caseId=${caseData.id}&mode=generator`);
  };

  if (loading || !caseData) {
    return (
      <div className="p-12 text-center text-sm text-muted-foreground" dir="rtl">
        جارٍ تحميل ملف القضية والبيانات المرتبطة...
      </div>
    );
  }

  const outstanding = Math.max(0, caseData.total_fees - caseData.total_paid);
  const totalExpensesAmount = expenses.reduce((acc, curr) => acc + (curr.amount || 0), 0);

  return (
    <div className="max-w-6xl mx-auto space-y-4 p-3 sm:space-y-5 sm:p-6" dir="rtl">
      {/* Toast Alert Banner */}
      {feedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center justify-between shadow-xs animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{feedback}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-emerald-700 hover:text-emerald-950">
            ×
          </button>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/firm/cases")}
            className="text-slate-600 gap-1"
          >
            <ArrowRight className="w-4 h-4" />
            القضايا
          </Button>
          <span className="text-muted-foreground">/</span>
          <span className="font-mono text-xs bg-slate-100 px-2 py-1 rounded text-primary font-bold">
            رقم {caseData.case_number} لسنة {caseData.case_year}
          </span>
          <span className="text-xs text-tertiary">({caseData.court_name})</span>
        </div>

        {/* Primary Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="default"
            size="sm"
            onClick={() => setIsContractModalOpen(true)}
            className="gap-1.5 text-xs bg-secondary text-white hover:bg-secondary/90 shadow-2xs"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>إنشاء عقد لهذه القضية</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/firm/police-reports/new?caseId=${id}`)}
            className="gap-1.5 text-xs bg-white text-primary border-border hover:bg-neutral"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-secondary" />
            <span>+ محضر شرطة مرتبط</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/firm/cases/${id}/edit`)}
            className="gap-1.5 text-xs bg-white text-slate-700 border-border"
          >
            <Edit className="w-3.5 h-3.5" />
            تعديل القضية
          </Button>
        </div>
      </div>

      {/* Case Identity Banner */}
      <Card className="border-border shadow-sm overflow-hidden">
        <div className="bg-primary/5 p-5 sm:p-6 border-b border-border">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="default" className="text-xs">
                  {caseData.case_type_name}
                </Badge>
                {caseData.status === "active" ? (
                  <Badge variant="success">متداولة (نشطة)</Badge>
                ) : caseData.status === "reserved_for_ruling" ? (
                  <Badge variant="warning">محجوزة للحكم</Badge>
                ) : (
                  <Badge variant="outline">{caseData.status}</Badge>
                )}
                <span className="text-xs text-muted-foreground font-mono">
                  تاريخ القيد: {formatDate(caseData.filing_date)}
                </span>
                <span className="text-xs text-slate-600 bg-white px-2 py-0.5 rounded border border-border">
                  المحامي المسؤول: {caseData.assigned_to_name || "محمد السيد"}
                </span>
              </div>

              <h1 className="text-xl sm:text-2xl font-bold font-headline text-primary">
                {caseData.title}
              </h1>

              <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap pt-1">
                <span className="flex items-center gap-1 font-semibold text-slate-700">
                  <Gavel className="w-3.5 h-3.5 text-secondary" />
                  {caseData.court_name} • {caseData.circuit} ({caseData.court_governorate})
                </span>
              </div>
            </div>

            {/* Client & Opponent Badges */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <div className="p-3 bg-white rounded-xl border border-border shadow-xs text-xs space-y-1 min-w-[170px]">
                <span className="text-[10px] text-muted-foreground block font-bold">
                  الموكل ({caseData.client_role === 'plaintiff' ? 'المدعي' : 'المدعى عليه'})
                </span>
                <Link
                  to={`/firm/clients/${caseData.client_id}`}
                  className="font-bold text-primary hover:text-secondary block truncate"
                >
                  {caseData.client_name}
                </Link>
              </div>

              <div className="p-3 bg-white rounded-xl border border-border shadow-xs text-xs space-y-1 min-w-[170px]">
                <span className="text-[10px] text-muted-foreground block font-bold">الطرف الخصم</span>
                <span className="font-bold text-slate-700 block truncate">{caseData.opponent_name}</span>
                {caseData.opponent_lawyer && (
                  <span className="text-[10px] text-muted-foreground block truncate">
                    محامي: {caseData.opponent_lawyer}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Financial & Operational Summary Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-5 divide-x divide-x-reverse divide-border bg-slate-50/50">
          <div className="p-3 text-center">
            <span className="text-[11px] text-muted-foreground block">الأتعاب التعاقدية</span>
            <span className="text-sm sm:text-base font-bold text-foreground font-mono mt-0.5 block">
              {formatCurrency(caseData.total_fees)}
            </span>
          </div>
          <div className="p-3 text-center">
            <span className="text-[11px] text-muted-foreground block">المسدد للمكتب</span>
            <span className="text-sm sm:text-base font-bold text-emerald-700 font-mono mt-0.5 block">
              {formatCurrency(caseData.total_paid)}
            </span>
          </div>
          <div className="p-3 text-center">
            <span className="text-[11px] text-muted-foreground block">المتبقي للتحصيل</span>
            <span className="text-sm sm:text-base font-bold text-blue-700 font-mono mt-0.5 block">
              {formatCurrency(outstanding)}
            </span>
          </div>
          <div className="p-3 text-center">
            <span className="text-[11px] text-muted-foreground block">المصروفات القضائية</span>
            <span className="text-sm sm:text-base font-bold text-amber-700 font-mono mt-0.5 block">
              {formatCurrency(totalExpensesAmount)}
            </span>
          </div>
          <div className="p-3 text-center col-span-2 sm:col-span-1">
            <span className="text-[11px] text-muted-foreground block">الجلسات والمواعيد</span>
            <span className="text-sm sm:text-base font-bold text-primary font-mono mt-0.5 block">
              {sessions.length} جلسة • {deadlines.length} ميعاد
            </span>
          </div>
        </div>
      </Card>

      {/* Tabs Layout */}
      <Tabs defaultValue="sessions" className="w-full">
        <TabsList className="w-full sm:w-auto flex flex-wrap h-auto gap-1 bg-slate-100 p-1">
          <TabsTrigger value="sessions" className="gap-2 text-xs font-semibold py-2">
            <Gavel className="w-4 h-4 text-secondary" />
            رول الجلسات ({sessions.length})
          </TabsTrigger>
          <TabsTrigger value="deadlines" className="gap-2 text-xs font-semibold py-2">
            <Clock className="w-4 h-4 text-secondary" />
            المواعيد القانونية ({deadlines.length})
          </TabsTrigger>
          <TabsTrigger value="contracts" className="gap-2 text-xs font-semibold py-2">
            <FileText className="w-4 h-4 text-secondary" />
            العقود والاتفاقات ({contracts.length})
          </TabsTrigger>
          <TabsTrigger value="police_reports" className="gap-2 text-xs font-semibold py-2">
            <ShieldAlert className="w-4 h-4 text-secondary" />
            محاضر الشرطة ({policeReports.length})
          </TabsTrigger>
          <TabsTrigger value="tasks" className="gap-2 text-xs font-semibold py-2">
            <CheckCircle2 className="w-4 h-4 text-secondary" />
            المهام ({tasks.length})
          </TabsTrigger>
          <TabsTrigger value="expenses" className="gap-2 text-xs font-semibold py-2">
            <Receipt className="w-4 h-4 text-secondary" />
            المصروفات والماليات ({expenses.length})
          </TabsTrigger>
          <TabsTrigger value="documents" className="gap-2 text-xs font-semibold py-2 bg-amber-500/10 text-amber-900 border border-amber-300/40">
            <ImageIcon className="w-4 h-4 text-amber-600" />
            المستندات والأوراق ({caseDocuments.length})
          </TabsTrigger>
          <TabsTrigger value="cassation" className="gap-2 text-xs font-semibold py-2 bg-indigo-500/10 text-indigo-900 border border-indigo-300/40">
            <BookOpen className="w-4 h-4 text-indigo-600" />
            مبادئ النقض ({CASSATION_PRINCIPLES.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: SESSIONS */}
        <TabsContent value="sessions" className="space-y-4 pt-2">
          <CourtPortalHelper
            caseNumber={caseData.case_number}
            caseYear={caseData.case_year}
            courtName={caseData.court_name}
            circuit={caseData.circuit}
            onParsedRollDecision={async (parsed) => {
              try {
                await apiClient.createSession({
                  case_id: caseData.id,
                  case_title: caseData.title,
                  case_court: caseData.court_name,
                  case_client: caseData.client_name,
                  session_date: parsed.sessionDate,
                  outcome_type: "adjourned",
                  adjournment_reason: parsed.decision,
                  next_session_date: parsed.nextSessionDate || null,
                });
                if (parsed.nextSessionDate) {
                  await apiClient.createSession({
                    case_id: caseData.id,
                    case_title: caseData.title,
                    case_court: caseData.court_name,
                    case_client: caseData.client_name,
                    session_date: parsed.nextSessionDate,
                    outcome_type: "adjourned",
                    adjournment_reason: `جلسة محددة وفق قرار بوابة العدالة (${parsed.decision})`,
                  });
                }
                showToast("تم اعتماد القرار وإدراجه في رول الجلسات والأجندة!", "success");
                loadAll();
              } catch {
                showToast("تعذر إدراج الجلسة المستخرجة.", "error");
              }
            }}
          />

          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-primary font-headline">
                سجل الجلسات والقرارات الصادرة في رول الدعوى
              </h3>
              <p className="text-xs text-muted-foreground">
                توثيق جلسات المرافعة، قرارات التأجيل، ومنطوق الأحكام التمهيدية.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => setIsAddSessionOpen(true)}
              className="gap-1.5 text-xs font-semibold bg-primary text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              إضافة وتثبيت جلسة
            </Button>
          </div>

          {sessions.length > 0 ? (
            <div className="space-y-3">
              {sessions.map((session, index) => (
                <Card key={session.id} className="p-4 sm:p-5 hover:border-slate-300 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                          {sessions.length - index}
                        </span>
                        <span className="font-bold text-sm text-foreground">
                          جلسة يوم {formatDate(session.session_date)}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {session.outcome_type === "reserved_for_ruling"
                            ? "محجوزة للحكم"
                            : "تأجيل ومرافعة"}
                        </Badge>
                      </div>

                      {session.adjournment_reason && (
                        <p className="text-xs text-amber-900 bg-amber-50/80 p-2.5 rounded-lg border border-amber-200 mt-2">
                          <strong>القرار والمنطوق:</strong> {session.adjournment_reason}
                        </p>
                      )}

                      {session.notes && (
                        <p className="text-xs text-muted-foreground mt-1">
                          ملاحظات الحضور: {session.notes}
                        </p>
                      )}
                    </div>

                      <div className="p-2.5 rounded-lg bg-slate-50 border border-border text-xs shrink-0 text-start sm:text-end space-y-1.5">
                        {session.next_session_date && (
                          <div>
                            <span className="text-[10px] text-muted-foreground block">
                              تأجلت إلى جلسة:
                            </span>
                            <span className="font-bold text-primary font-mono block">
                              {formatDate(session.next_session_date)}
                            </span>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            const clientObj = appStore.getClientById(caseData.client_id);
                            sendWhatsAppSessionNotification({
                              clientName: caseData.client_name,
                              clientPhone: clientObj?.phone,
                              caseTitle: caseData.title,
                              caseNumber: caseData.case_number,
                              courtName: caseData.court_name,
                              sessionDate: session.session_date,
                              decision: session.adjournment_reason,
                              nextSessionDate: session.next_session_date,
                              portalCode: clientObj ? getOrCreateClientPortalCode(clientObj.id) : undefined,
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-bold transition-colors"
                        >
                          <Send className="w-3 h-3" />
                          <span>إبلاغ الموكل واتساب</span>
                        </button>
                      </div>
                    </div>
                  </Card>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-muted-foreground bg-white rounded-xl border border-dashed border-border space-y-2">
              <Gavel className="w-6 h-6 text-slate-300 mx-auto" />
              <p>لا توجد جلسات مسجلة لهذه القضية حتى الآن.</p>
              <Button size="sm" variant="outline" onClick={() => setIsAddSessionOpen(true)}>
                تثبيت أول جلسة
              </Button>
            </div>
          )}
        </TabsContent>

        {/* TAB 2: DEADLINES */}
        <TabsContent value="deadlines" className="space-y-4 pt-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-primary font-headline">
                المواعيد القانونية ومدد الطعون المرتبطة
              </h3>
              <p className="text-xs text-muted-foreground">
                حساب مواعيد الاستئناف والنقض والمعارضة وفقاً لقانون المرافعات والإجراءات الجنائية.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => setIsAddDeadlineOpen(true)}
              className="gap-1.5 text-xs font-semibold bg-secondary text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              إضافة ميعاد قانوني
            </Button>
          </div>

          {deadlines.length > 0 ? (
            <div className="space-y-3">
              {deadlines.map((dl) => {
                const daysRemaining = getDaysRemaining(dl.deadline_date);
                const urgency = getDeadlineUrgencyLabel(daysRemaining);
                return (
                  <Card key={dl.id} className="p-4 sm:p-5 hover:border-slate-300 transition-colors">
                    <div className="flex items-center justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          <span className="font-bold text-sm text-foreground">
                            {dl.type}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${urgency.bg} ${urgency.color}`}
                          >
                            {urgency.label}
                          </span>
                        </div>
                        {dl.description && (
                          <p className="text-xs text-muted-foreground">{dl.description}</p>
                        )}
                      </div>

                      <div className="text-end shrink-0">
                        <span className="text-xs font-mono font-bold text-primary block">
                          {formatDate(dl.deadline_date)}
                        </span>
                        <span className="text-[10px] text-muted-foreground">تاريخ الانتهاء</span>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-muted-foreground bg-white rounded-xl border border-dashed border-border space-y-2">
              <Clock className="w-6 h-6 text-slate-300 mx-auto" />
              <p>لا توجد مواعيد طعن مسجلة لهذه القضية حتى الآن.</p>
              <Button size="sm" variant="outline" onClick={() => setIsAddDeadlineOpen(true)}>
                حساب وإضافة ميعاد
              </Button>
            </div>
          )}
        </TabsContent>

        {/* TAB 3: CONTRACTS & AGREEMENTS */}
        <TabsContent value="contracts" className="space-y-4 pt-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-primary font-headline">
                العقود والاتفاقات القانونية المولدة للقضية
              </h3>
              <p className="text-xs text-muted-foreground">
                عقود أتعاب المحاماة، إقرارات الصلح والتنازل، والاتفاقات التمهيدية.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => setIsContractModalOpen(true)}
              className="gap-1.5 text-xs font-semibold bg-secondary text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              إنشاء عقد جديد للقضية
            </Button>
          </div>

          {contracts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {contracts.map((c) => (
                <Card key={c.id} className="p-4 hover:border-slate-300 transition-colors flex flex-col justify-between space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
                        {c.status === "signed" ? "موقع وموثق" : c.status === "finalized" ? "نهائي جاهز للطباعة" : "مسودة عمل"}
                      </span>
                      <span className="text-[10px] text-tertiary font-mono">
                        {formatDate(c.created_at)}
                      </span>
                    </div>

                    <h4 className="font-bold text-sm text-primary line-clamp-1">
                      {c.template_name}
                    </h4>

                    <p className="text-xs text-slate-600 line-clamp-2">
                      طرف العقد: {c.client_name || caseData.client_name}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-border flex items-center justify-between gap-2">
                    <Link
                      to={`/firm/contracts?templateId=${c.template_id}&caseId=${caseData.id}&mode=generator`}
                      className="text-xs text-secondary font-semibold hover:underline flex items-center gap-1"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      معاينة وطباعة
                    </Link>

                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        apiClient.deleteContract(c.id);
                        showNotification("تم حذف نسخة العقد بنجاح");
                      }}
                      className="text-slate-400 hover:text-destructive text-xs h-7 px-2"
                    >
                      حذف
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-muted-foreground bg-white rounded-xl border border-dashed border-border space-y-3">
              <FileText className="w-8 h-8 text-secondary/40 mx-auto" />
              <div className="space-y-1">
                <p className="font-semibold text-primary">لم يتم توليد أي عقد لهذه القضية بعد</p>
                <p className="text-[11px] max-w-md mx-auto text-muted-foreground">
                  يمكنك توليد عقد أتعاب محاماة رسمي أو اتفاق صلح وتسوية؛ وسيقوم النظام بسحب بيانات الموكل والخصم والمحكمة والأتعاب وتعبئتها في بنود العقد فوراً.
                </p>
              </div>
              <Button size="sm" onClick={() => setIsContractModalOpen(true)} className="bg-secondary text-white">
                <Plus className="w-3.5 h-3.5 mr-1" />
                اختيار وتوليد عقد الآن
              </Button>
            </div>
          )}
        </TabsContent>

        {/* TAB 4: POLICE REPORTS */}
        <TabsContent value="police_reports" className="space-y-4 pt-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-primary font-headline">
                محاضر الشرطة والنيابة العامة المرتبطة
              </h3>
              <p className="text-xs text-muted-foreground">
                المحاضر المحررة بأقسام الشرطة والتي تم قيدها أو استيفاؤها بالنيابة العامة.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => navigate(`/firm/police-reports/new?caseId=${id}`)}
              className="gap-1.5 text-xs font-semibold bg-primary text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              تحرير محضر شرطة مرتبط
            </Button>
          </div>

          {policeReports.length > 0 ? (
            <div className="space-y-3">
              {policeReports.map((pr) => (
                <Card key={pr.id} className="p-4 sm:p-5 hover:border-slate-300 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-primary font-mono">
                          محضر رقم {pr.report_number} لسنة {pr.report_year}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {pr.report_type === "junhah" ? "جنحة" : "إداري"}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          ({pr.police_station})
                        </span>
                      </div>

                      <p className="text-xs font-semibold text-slate-800">
                        {pr.subject}
                      </p>

                      {pr.incident_summary && (
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {pr.incident_summary}
                        </p>
                      )}

                      <div className="flex items-center gap-3 text-[11px] text-tertiary pt-1">
                        <span>النيابة: {pr.district_prosecution}</span>
                        {pr.dispatch_number && <span>رقم الصادر: {pr.dispatch_number}</span>}
                      </div>
                    </div>

                    <Link
                      to={`/firm/police-reports/${pr.id}`}
                      className="text-xs font-semibold text-secondary hover:underline flex items-center gap-1 shrink-0 self-start"
                    >
                      <span>عرض تفاصيل المحضر</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-muted-foreground bg-white rounded-xl border border-dashed border-border space-y-2">
              <ShieldAlert className="w-6 h-6 text-slate-300 mx-auto" />
              <p>لا توجد محاضر شرطة مرتبطة بهذه القضية حتى الآن.</p>
              <Button size="sm" variant="outline" onClick={() => navigate(`/firm/police-reports/new?caseId=${id}`)}>
                تحرير محضر جديد
              </Button>
            </div>
          )}
        </TabsContent>

        {/* TAB 5: TASKS */}
        <TabsContent value="tasks" className="space-y-4 pt-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-primary font-headline">
                المهام والتحضيرات القضائية المطلوبة
              </h3>
              <p className="text-xs text-muted-foreground">
                إيداع مذكرات، استخراج شهادات، تجهيز حوافظ مستندات، ومتابعة المحضرين.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => setIsAddTaskOpen(true)}
              className="gap-1.5 text-xs font-semibold bg-primary text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              إضافة مهمة جديدة
            </Button>
          </div>

          {tasks.length > 0 ? (
            <div className="space-y-2.5">
              {tasks.map((task) => (
                <Card key={task.id} className="p-4 hover:border-slate-300 transition-colors">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        onClick={async () => {
                          const nextStatus = task.status === "completed" ? "pending" : "completed";
                          await apiClient.updateTask(task.id, { status: nextStatus });
                          showNotification(nextStatus === "completed" ? "تم إكمال المهمة بنجاح" : "تمت إعادة المهمة كجارية");
                        }}
                        className="shrink-0"
                      >
                        <CheckCircle2
                          className={`w-4 h-4 ${
                            task.status === "completed" ? "text-emerald-600" : "text-slate-300 hover:text-slate-400"
                          }`}
                        />
                      </button>
                      <div className="min-w-0">
                        <p className={`text-xs font-bold text-foreground truncate ${task.status === "completed" ? "line-through text-slate-400" : ""}`}>
                          {task.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          المسؤول: {task.assigned_to_name || "غير محدد"} • تاريخ الاستحقاق: {formatDate(task.due_date)}
                        </p>
                      </div>
                    </div>
                    <Badge variant={task.status === "completed" ? "success" : "outline"} className="text-[10px]">
                      {task.status === "completed" ? "مكتملة" : "قيد التنفيذ"}
                    </Badge>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-muted-foreground bg-white rounded-xl border border-dashed border-border space-y-2">
              <CheckCircle2 className="w-6 h-6 text-slate-300 mx-auto" />
              <p>لا توجد مهام جارية مرتبطة بهذه القضية.</p>
              <Button size="sm" variant="outline" onClick={() => setIsAddTaskOpen(true)}>
                إسناد مهمة للفريق
              </Button>
            </div>
          )}
        </TabsContent>

        {/* TAB 6: EXPENSES & DISBURSEMENTS */}
        <TabsContent value="expenses" className="space-y-4 pt-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-primary font-headline">
                المصروفات القضائية والنثريات المسجلة
              </h3>
              <p className="text-xs text-muted-foreground">
                رسوم قيد الدعوى، دمغات، أمانات الخبراء، وإعلانات قلم المحضرين.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => setIsAddExpenseOpen(true)}
              className="gap-1.5 text-xs font-semibold bg-primary text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              تسجيل مصروف قضائي
            </Button>
          </div>

          {expenses.length > 0 ? (
            <div className="space-y-2.5">
              {expenses.map((exp) => (
                <div
                  key={exp.id}
                  className="p-3.5 rounded-xl border border-border bg-white flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="p-1 rounded bg-amber-50 text-amber-700">
                      <Receipt className="w-3.5 h-3.5" />
                    </span>
                    <div>
                      <span className="font-bold text-foreground block">{exp.title}</span>
                      <span className="text-[10px] text-muted-foreground font-mono">
                        تاريخ الصرف: {formatDate(exp.date)}
                      </span>
                    </div>
                  </div>

                  <span className="font-mono font-bold text-destructive text-sm">
                    {formatCurrency(exp.amount)}
                  </span>
                </div>
              ))}

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs font-bold">
                <span>إجمالي المصروفات والنثريات المسددة للمحكمة:</span>
                <span className="text-destructive font-mono text-sm">{formatCurrency(totalExpensesAmount)}</span>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-muted-foreground bg-white rounded-xl border border-dashed border-border space-y-2">
              <Receipt className="w-6 h-6 text-slate-300 mx-auto" />
              <p>لم يتم تسجيل أي مصروفات قضائية لهذه القضية حتى الآن.</p>
              <Button size="sm" variant="outline" onClick={() => setIsAddExpenseOpen(true)}>
                تسجيل أول مصروف
              </Button>
            </div>
          )}
        </TabsContent>

        {/* TAB 7: DOCUMENTS & MULTI-PAGE PAPERS */}
        <TabsContent value="documents" className="space-y-4 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-primary font-headline flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-amber-600" />
                حوافظ المستندات والأوراق القضائية ({caseDocuments.length})
              </h3>
              <p className="text-xs text-muted-foreground">
                أرشفة الأوراق والمستندات وعرائض الدعاوى وإمكانية رفع عدة صور لنفس المستند وتصفحها بالكامل.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => {
                setNewDocTitle("");
                setNewDocCategory("حافظة مستندات");
                setNewDocNotes("");
                setNewDocImages([]);
                setIsAddDocOpen(true);
              }}
              className="gap-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              رفع مستند أو حوافظ أوراق
            </Button>
          </div>

          {/* Search and Filters */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-border">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="بحث باسم المستند أو ملاحظات الأوراق..."
                value={docSearch}
                onChange={(e) => setDocSearch(e.target.value)}
                className="pr-9 h-9 text-xs bg-white"
              />
            </div>
            <select
              value={docCategoryFilter}
              onChange={(e) => setDocCategoryFilter(e.target.value)}
              className="h-9 px-3 rounded-lg border border-input bg-white text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="all">كافة أنواع المستندات</option>
              <option value="حافظة مستندات">حافظة مستندات</option>
              <option value="عريضة دعوى">عريضة دعوى / صحيفة استئناف</option>
              <option value="حكم قضائي">صورة حكم قضائي</option>
              <option value="توكيل ومستند رسمي">توكيل / مستند رسمي</option>
              <option value="تقرير خبير">تقرير خبير / معاينة</option>
              <option value="إيصال أو شيك">إيصال أمانة / شيك</option>
              <option value="أوراق أخرى">أوراق ومذكرات أخرى</option>
            </select>
            {caseDocuments.length > 0 && (
              <span className="text-xs text-muted-foreground whitespace-nowrap self-center px-1">
                النتائج: {filteredDocuments.length} من {caseDocuments.length}
              </span>
            )}
          </div>

          {/* Documents Grid */}
          {filteredDocuments.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredDocuments.map((doc) => {
                const coverImage = doc.images && doc.images.length > 0 ? doc.images[0].url : null;
                const pageCount = doc.images ? doc.images.length : 0;

                return (
                  <Card key={doc.id} className="overflow-hidden border-border hover:shadow-md transition-shadow flex flex-col justify-between">
                    <div>
                      {/* Document Preview Header / Thumbnail */}
                      <div
                        onClick={() => {
                          setActiveViewingDoc(doc);
                          setViewingImageIdx(0);
                        }}
                        className="relative h-44 bg-slate-100 flex items-center justify-center cursor-pointer group overflow-hidden border-b border-border"
                      >
                        {coverImage ? (
                          <img
                            src={coverImage}
                            alt={doc.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="text-slate-400 flex flex-col items-center gap-1">
                            <ImageIcon className="w-8 h-8" />
                            <span className="text-xs">لا توجد صور</span>
                          </div>
                        )}
                        <div className="absolute inset-0 bg-primary/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 text-white">
                          <Eye className="w-5 h-5" />
                          <span className="text-xs font-bold">استعراض وتكبير ({pageCount} صور)</span>
                        </div>
                        <div className="absolute top-2 right-2">
                          <Badge variant="default" className="text-[10px] bg-slate-900/80 text-white backdrop-blur-sm">
                            {doc.category}
                          </Badge>
                        </div>
                        <div className="absolute bottom-2 left-2">
                          <span className="bg-black/70 text-white text-[10px] font-bold px-2 py-0.5 rounded-full backdrop-blur-sm flex items-center gap-1">
                            <ImageIcon className="w-3 h-3" />
                            {pageCount} {pageCount === 1 ? "صورة" : "صور / صفحات"}
                          </span>
                        </div>
                      </div>

                      {/* Content Info */}
                      <div className="p-3.5 space-y-2">
                        <h4 className="font-bold text-sm text-foreground hover:text-primary transition-colors line-clamp-1" title={doc.title}>
                          {doc.title}
                        </h4>
                        {doc.notes && (
                          <p className="text-xs text-muted-foreground line-clamp-2" title={doc.notes}>
                            {doc.notes}
                          </p>
                        )}
                        <div className="text-[11px] text-muted-foreground font-mono flex items-center justify-between pt-1 border-t border-slate-100">
                          <span>أُضيف بتاريخ: {formatDate(doc.created_at)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="p-3 bg-slate-50 border-t border-border flex items-center justify-between gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setActiveViewingDoc(doc);
                          setViewingImageIdx(0);
                        }}
                        className="text-xs font-semibold gap-1.5 h-8 flex-1"
                      >
                        <Eye className="w-3.5 h-3.5 text-primary" />
                        استعراض وتصفح
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteDocument(doc.id, doc.title)}
                        className="text-xs text-destructive hover:bg-destructive/10 h-8 px-2"
                        title="حذف المستند"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className="p-10 text-center bg-white rounded-xl border border-dashed border-border space-y-3">
              <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                <ImageIcon className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-foreground">
                  {docSearch || docCategoryFilter !== "all"
                    ? "لا توجد مستندات مطابقة لبحثك"
                    : "لم يتم رفع أي مستندات أو حوافظ أوراق بعد"}
                </h4>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  يمكنك رفع عرائض الدعاوى، صور الأحكام، حوافظ المستندات، والتقارير مع إمكانية رفع عدة صور للمستند الواحد وأرشفتها.
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  setNewDocTitle("");
                  setNewDocCategory("حافظة مستندات");
                  setNewDocNotes("");
                  setNewDocImages([]);
                  setIsAddDocOpen(true);
                }}
                className="gap-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white"
              >
                <Plus className="w-3.5 h-3.5" />
                رفع أول مستند في القضية
              </Button>
            </div>
          )}
        </TabsContent>

        {/* TAB 8: CASSATION PRINCIPLES LIBRARY */}
        <TabsContent value="cassation" className="space-y-4 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-primary font-headline flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-indigo-600" />
                <span>مكتبة مبادئ وأحكام محكمة النقض المصرية المدمجة</span>
              </h3>
              <p className="text-xs text-muted-foreground">
                ابحث واستشهد بأحكام ومبادئ محكمة النقض مباشرةً من داخل ملف القضية دون مغادرة الصفحة.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 bg-slate-50 p-3 rounded-xl border border-border">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2" />
              <Input
                value={cassationSearch}
                onChange={(e) => setCassationSearch(e.target.value)}
                placeholder="ابحث بكلمة مفتاحية: شيك، إيصال أمانة، تعويض، مادة 18، صفة ومصلحة، فصل تعسفي..."
                className="pr-9 h-9 text-xs bg-white"
              />
            </div>
            <select
              value={cassationCategory}
              onChange={(e) => setCassationCategory(e.target.value)}
              className="h-9 px-3 rounded-lg border border-input bg-white text-xs text-foreground"
            >
              <option value="all">كافة الدوائر والمواد</option>
              <option value="procedural">مرافعات وإجراءات</option>
              <option value="civil">مدني وعقارات</option>
              <option value="criminal">جنائي وجنح</option>
              <option value="commercial">تجاري وشركات</option>
              <option value="labor">عمالي</option>
              <option value="family">أسرة وأحوال شخصية</option>
              <option value="execution">تنفيذ وإشكالات</option>
            </select>
          </div>

          <div className="space-y-3">
            {CASSATION_PRINCIPLES.filter((p) => {
              const q = cassationSearch.trim().toLowerCase();
              const matchSearch =
                !q ||
                p.title.toLowerCase().includes(q) ||
                p.principleText.toLowerCase().includes(q) ||
                p.keywords.some((k) => k.toLowerCase().includes(q));
              const matchCat = cassationCategory === "all" || p.category === cassationCategory;
              return matchSearch && matchCat;
            }).map((p) => (
              <Card key={p.id} className="p-4 sm:p-5 border-border space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className="text-[10px] bg-indigo-50 text-indigo-800 border-indigo-200">
                      {p.categoryLabel}
                    </Badge>
                    <span className="text-xs font-mono font-bold text-slate-600">
                      {p.appealNumber} ({p.sessionDate})
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(
                        `${p.title}\n(${p.appealNumber} - ${p.sessionDate})\n${p.principleText}`
                      );
                      showToast("تم نسخ مبدأ محكمة النقض بنجاح لإدراجه بالمذكرة!", "success");
                    }}
                    className="h-7 text-[11px] gap-1"
                  >
                    <Copy className="w-3 h-3 text-indigo-600" />
                    <span>نسخ المبدأ للمذكرة</span>
                  </Button>
                </div>

                <h4 className="text-sm font-bold text-primary">{p.title}</h4>
                <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-200">
                  "{p.principleText}"
                </p>
                <p className="text-[11px] text-indigo-800 font-medium">
                  💡 التطبيق العملي: {p.practicalNote}
                </p>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* 1. Add Session Dialog */}
      <Dialog open={isAddSessionOpen} onOpenChange={setIsAddSessionOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>تسجيل جلسة وقرار في رول الدعوى</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateSession} className="space-y-4 py-2">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                تاريخ الجلسة <span className="text-destructive">*</span>
              </label>
              <Input
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-foreground">
                  منطوق القرار أو سبب التأجيل <span className="text-destructive">*</span>
                </label>
                <VoiceDictationButton
                  onTranscript={(text) =>
                    setSessionReason((prev) => (prev ? `${prev} ${text}` : text))
                  }
                />
              </div>
              <Input
                value={sessionReason}
                onChange={(e) => setSessionReason(e.target.value)}
                placeholder="مثال: لضم المفردات وإيداع تقرير الخبير"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                تاريخ الجلسة القادمة (إن تقرر التأجيل)
              </label>
              <Input
                type="date"
                value={nextDate}
                onChange={(e) => setNextDate(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddSessionOpen(false)}
              >
                إلغاء
              </Button>
              <Button type="submit">تثبيت الجلسة بالأجندة</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 2. Add Deadline Dialog */}
      <Dialog open={isAddDeadlineOpen} onOpenChange={setIsAddDeadlineOpen}>
        <DialogContent className="max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-secondary" />
              <span>إضافة ميعاد قانوني وسقوط للطعن</span>
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateDeadline} className="space-y-4 py-2">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                نوع الإجراء الإجرائي (حسب القانون المصري) <span className="text-destructive">*</span>
              </label>
              <select
                value={selectedRuleId}
                onChange={(e) => setSelectedRuleId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-input bg-white text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {EGYPTIAN_LEGAL_PROCEDURE_RULES.map((rule) => (
                  <option key={rule.id} value={rule.id}>
                    {rule.name} ({rule.days} يوماً)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  تاريخ الحكم / الإعلان
                </label>
                <Input
                  type="date"
                  value={judgmentDate}
                  onChange={(e) => setJudgmentDate(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  الميعاد النهائي المحسوب
                </label>
                <Input
                  type="date"
                  value={deadlineDate}
                  onChange={(e) => setDeadlineDate(e.target.value)}
                  className="font-mono font-bold text-primary bg-secondary/5 border-secondary/40"
                  required
                />
              </div>
            </div>

            {holidayExtended && (
              <p className="text-[11px] text-amber-800 bg-amber-50 p-2 rounded border border-amber-200">
                ⚠️ صادف نهاية الميعاد عطلة رسمية فامتد تلقائياً لأول يوم عمل (المادة 18 مرافعات).
              </p>
            )}

            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                توجيهات أو ملاحظات للمحامي المسؤول
              </label>
              <Input
                value={deadlineDesc}
                onChange={(e) => setDeadlineDesc(e.target.value)}
                placeholder="توجيهات للفريق القانوني بشأن هذا الميعاد..."
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddDeadlineOpen(false)}
              >
                إلغاء
              </Button>
              <Button type="submit" className="bg-secondary text-white">تثبيت الميعاد</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 3. Choose Contract Type First Modal */}
      <Dialog open={isContractModalOpen} onOpenChange={setIsContractModalOpen}>
        <DialogContent className="max-w-2xl" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-headline text-primary">
              <FileText className="w-5 h-5 text-secondary" />
              <span>اختيار نوع العقد لتوليده من بيانات القضية</span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-900 flex items-start gap-2">
              <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">التوليد التلقائي لبيانات العقد:</p>
                <p className="text-[11px] text-blue-800 mt-0.5">
                  سيقوم النظام تلقائياً بسحب اسم الموكل <strong>({caseData.client_name})</strong>، اسم الخصم <strong>({caseData.opponent_name})</strong>، رقم الدعوى <strong>({caseData.case_number}/{caseData.case_year})</strong>، المحكمة <strong>({caseData.court_name})</strong>، والأتعاب <strong>({formatCurrency(caseData.total_fees)})</strong>، وتعبئتها في بنود العقد المختار فوراً.
                </p>
              </div>
            </div>

            <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
              <label className="block text-xs font-bold text-foreground">
                اختر نموذج العقد المطلوب:
              </label>

              <div className="grid grid-cols-1 gap-2.5">
                {CASE_CONTRACT_OPTIONS.map((opt) => {
                  const isSelected = selectedContractTemplateId === opt.id;
                  return (
                    <div
                      key={opt.id}
                      onClick={() => setSelectedContractTemplateId(opt.id)}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                        isSelected
                          ? "bg-secondary/5 border-secondary ring-1 ring-secondary shadow-xs"
                          : "bg-white border-border hover:border-slate-300"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                            isSelected ? "border-secondary bg-secondary text-white" : "border-slate-300"
                          }`}>
                            {isSelected && <Check className="w-3 h-3" />}
                          </span>
                          <span className="font-bold text-xs text-primary">{opt.title}</span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {opt.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground pr-6 leading-relaxed">
                          {opt.description}
                        </p>
                      </div>

                      <span className="text-[10px] text-tertiary shrink-0">
                        {opt.category}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t border-border">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsContractModalOpen(false)}
              >
                إلغاء
              </Button>
              <Button
                type="button"
                onClick={handleProceedToContract}
                className="bg-secondary text-white hover:bg-secondary/90 gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                <span>توليد وتعبئة العقد فوراً</span>
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* 4. Add Task Dialog */}
      <Dialog open={isAddTaskOpen} onOpenChange={setIsAddTaskOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>إضافة مهمة جديدة لملف القضية</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateTask} className="space-y-4 py-2">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                عنوان المهمة <span className="text-destructive">*</span>
              </label>
              <Input
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="مثال: استخراج صورة رسمية من محضر التحريات"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  تاريخ التسليم
                </label>
                <Input
                  type="date"
                  value={taskDueDate}
                  onChange={(e) => setTaskDueDate(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  درجة الأهمية
                </label>
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as any)}
                  className="w-full h-10 px-3 rounded-lg border border-input bg-white text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="urgent">حرجة وعاجلة جداً</option>
                  <option value="high">أولوية عالية</option>
                  <option value="medium">متوسطة</option>
                  <option value="low">عادية</option>
                </select>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddTaskOpen(false)}
              >
                إلغاء
              </Button>
              <Button type="submit">إسناد المهمة</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 5. Add Expense Dialog */}
      <Dialog open={isAddExpenseOpen} onOpenChange={setIsAddExpenseOpen}>
        <DialogContent dir="rtl">
          <DialogHeader>
            <DialogTitle>تسجيل مصروف قضائي أو نثريات</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateExpense} className="space-y-4 py-2">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                بيان المصروف <span className="text-destructive">*</span>
              </label>
              <Input
                value={expenseTitle}
                onChange={(e) => setExpenseTitle(e.target.value)}
                placeholder="مثال: رسوم قيد دعوى / أمانة خبير / مصاريف إعلان محضرين"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  المبلغ (ج.م) <span className="text-destructive">*</span>
                </label>
                <Input
                  type="number"
                  min="1"
                  value={expenseAmount}
                  onChange={(e) => setExpenseAmount(Number(e.target.value))}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  تاريخ الصرف
                </label>
                <Input
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddExpenseOpen(false)}
              >
                إلغاء
              </Button>
              <Button type="submit">تسجيل المصروف</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 6. Add Document Modal (Supports Multiple Images per Document) */}
      <Dialog open={isAddDocOpen} onOpenChange={setIsAddDocOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-amber-600" />
              <span>أرشفة مستند جديد ورفع أوراقه (يدعم صور متعددة)</span>
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateDocument} className="space-y-4 py-2">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">
                اسم أو عنوان المستند <span className="text-destructive">*</span>
              </label>
              <Input
                value={newDocTitle}
                onChange={(e) => setNewDocTitle(e.target.value)}
                placeholder="مثال: عريضة الدعوى الرسمية، حافظة إيصالات، صورة الحكم المستأنف"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  تصنيف المستند
                </label>
                <select
                  value={newDocCategory}
                  onChange={(e) => setNewDocCategory(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-input bg-white text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="حافظة مستندات">حافظة مستندات</option>
                  <option value="عريضة دعوى">عريضة دعوى / صحيفة استئناف</option>
                  <option value="حكم قضائي">صورة حكم قضائي</option>
                  <option value="توكيل ومستند رسمي">توكيل / مستند رسمي</option>
                  <option value="تقرير خبير">تقرير خبير / معاينة</option>
                  <option value="إيصال أو شيك">إيصال أمانة / شيك</option>
                  <option value="أوراق أخرى">أوراق ومذكرات أخرى</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  ملاحظات أو رقم المستند بالملف
                </label>
                <Input
                  value={newDocNotes}
                  onChange={(e) => setNewDocNotes(e.target.value)}
                  placeholder="ملاحظات توثيقية إضافية..."
                />
              </div>
            </div>

            {/* Multiple Images Upload Box */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-foreground">
                  أوراق وصور المستند ({newDocImages.length} صور محددة) <span className="text-destructive">*</span>
                </label>
                <span className="text-[11px] text-muted-foreground">
                  يمكنك تحديد واختيار عدة صور معاً
                </span>
              </div>

              <label
                htmlFor="case-doc-file-upload"
                className="border-2 border-dashed border-amber-300 hover:border-amber-500 bg-amber-50/40 hover:bg-amber-50 transition-colors rounded-xl p-5 flex flex-col items-center justify-center cursor-pointer text-center group"
              >
                <Upload className="w-8 h-8 text-amber-600 group-hover:scale-110 transition-transform mb-2" />
                <span className="text-xs font-bold text-foreground">
                  {isUploadingFiles ? "جارٍ معالجة الصور..." : "اضغط هنا لاختيار صور الأوراق والمستندات"}
                </span>
                <span className="text-[11px] text-muted-foreground mt-0.5">
                  يدعم رفع عدة صور (JPG, PNG, WEBP) لتوثيق صفحات العريضة أو المستند
                </span>
                <input
                  id="case-doc-file-upload"
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </label>

              {/* Previews of uploaded images */}
              {newDocImages.length > 0 && (
                <div className="pt-2">
                  <span className="text-xs font-bold text-foreground block mb-2">
                    الصور والصفحات المرفقة ({newDocImages.length}):
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-52 overflow-y-auto p-1 bg-slate-50 rounded-xl border border-border">
                    {newDocImages.map((img, idx) => (
                      <div
                        key={img.id}
                        className="relative group rounded-lg overflow-hidden border border-border bg-white shadow-xs aspect-square"
                      >
                        <img
                          src={img.url}
                          alt={img.name}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-1 right-1 bg-black/70 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                          ص {idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => setNewDocImages((prev) => prev.filter((_, i) => i !== idx))}
                          className="absolute inset-0 bg-red-900/60 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                          title="حذف هذه الصورة"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsAddDocOpen(false);
                  setNewDocImages([]);
                }}
              >
                إلغاء
              </Button>
              <Button
                type="submit"
                disabled={isUploadingFiles || newDocImages.length === 0}
                className="bg-amber-600 hover:bg-amber-700 text-white"
              >
                حفظ وأرشفة المستند ({newDocImages.length} صور)
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 7. Document Multi-Page Lightbox Viewer */}
      {activeViewingDoc && (
        <Dialog open={!!activeViewingDoc} onOpenChange={(open) => !open && setActiveViewingDoc(null)}>
          <DialogContent className="max-w-4xl max-h-[94vh] flex flex-col p-4 sm:p-6" dir="rtl">
            <DialogHeader className="flex flex-row items-center justify-between pb-3 border-b border-border space-y-0">
              <div className="space-y-0.5 text-right">
                <div className="flex items-center gap-2">
                  <DialogTitle className="text-base sm:text-lg font-bold text-foreground">
                    {activeViewingDoc.title}
                  </DialogTitle>
                  <Badge variant="outline" className="text-xs">
                    {activeViewingDoc.category}
                  </Badge>
                </div>
                {activeViewingDoc.notes && (
                  <p className="text-xs text-muted-foreground">{activeViewingDoc.notes}</p>
                )}
              </div>

              <div className="flex items-center gap-2">
                {activeViewingDoc.images[viewingImageIdx] && (
                  <a
                    href={activeViewingDoc.images[viewingImageIdx].url}
                    download={activeViewingDoc.images[viewingImageIdx].name || `document-page-${viewingImageIdx + 1}.jpg`}
                    className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-border hover:bg-slate-100 transition-colors"
                    title="تحميل الصورة الحالية"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تحميل</span>
                  </a>
                )}
              </div>
            </DialogHeader>

            {/* Viewer Stage */}
            <div className="relative flex-1 min-h-[350px] max-h-[62vh] flex items-center justify-center bg-slate-950 rounded-xl overflow-hidden my-3">
              {activeViewingDoc.images && activeViewingDoc.images.length > 0 ? (
                <>
                  <img
                    src={activeViewingDoc.images[viewingImageIdx].url}
                    alt={`صفحة ${viewingImageIdx + 1}`}
                    className="max-h-[60vh] max-w-full object-contain select-none"
                  />

                  {/* Navigation Arrows */}
                  {activeViewingDoc.images.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setViewingImageIdx((prev) =>
                            prev > 0 ? prev - 1 : activeViewingDoc.images.length - 1
                          )
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center transition-colors shadow-lg"
                        title="الصفحة السابقة"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setViewingImageIdx((prev) =>
                            prev < activeViewingDoc.images.length - 1 ? prev + 1 : 0
                          )
                        }
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center transition-colors shadow-lg"
                        title="الصفحة التالية"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                    </>
                  )}

                  {/* Page indicator pill */}
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-black/75 backdrop-blur-sm text-white text-xs font-mono px-3 py-1 rounded-full shadow">
                    صفحة {viewingImageIdx + 1} من {activeViewingDoc.images.length}
                  </div>
                </>
              ) : (
                <div className="text-slate-400 text-xs">لا توجد صور في هذا المستند</div>
              )}
            </div>

            {/* Bottom Strip of Thumbnails */}
            {activeViewingDoc.images && activeViewingDoc.images.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto py-2 px-1 border-t border-border">
                {activeViewingDoc.images.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setViewingImageIdx(idx)}
                    className={`relative shrink-0 w-14 h-14 rounded-lg overflow-hidden border-2 transition-all ${
                      idx === viewingImageIdx
                        ? "border-amber-500 scale-105 shadow-md"
                        : "border-transparent opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img src={img.url} alt="" className="w-full h-full object-cover" />
                    <span className="absolute bottom-0 right-0 left-0 bg-black/70 text-white text-[8px] font-bold text-center">
                      {idx + 1}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default CaseDetailPage;
