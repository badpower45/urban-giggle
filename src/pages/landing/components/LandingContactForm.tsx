import React, { useState } from 'react';
import { usePlatformStore } from '../../../lib/platformStore';
import { supabaseService } from '../../../lib/supabase/client';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Textarea } from '../../../components/ui/textarea';
import { useToast } from '../../../components/common/Toast';
import { Send, CheckCircle2, Sparkles, Mail, AlertTriangle } from 'lucide-react';

export const LandingContactForm: React.FC = () => {
  const { addLead, settings } = usePlatformStore();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [firmName, setFirmName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('القاهرة');
  const [teamSize, setTeamSize] = useState('2-5');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deliveryChannel, setDeliveryChannel] = useState<'cloud' | 'email' | 'local'>('local');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phone.trim()) return;

    setSubmitting(true);
    const leadPayload = {
      full_name: fullName.trim(),
      firm_name: firmName.trim() || 'مكتب محاماة خاص',
      phone: phone.trim(),
      email: email.trim() || 'لم يُحدد',
      city,
      team_size: teamSize,
      message: message.trim() || 'طلب تواصل وتجربة النظام مجاناً لمدة 14 يوماً.',
    };

    // Save locally in platform dashboard store
    addLead(leadPayload);

    let channel: 'cloud' | 'email' | 'local' = 'local';

    // 1. Try Supabase Cloud contact_requests table
    const supaRes = await supabaseService.submitLead(leadPayload);
    if (supaRes.ok) {
      channel = 'cloud';
    } else {
      // 2. Try FormSubmit / configured webhook endpoint so real visitor leads reach the team's inbox
      try {
        const targetWebhook =
          import.meta.env.VITE_LEADS_WEBHOOK_URL ||
          `https://formsubmit.co/ajax/${encodeURIComponent(settings.supportEmail || 'support@baseera.legal')}`;

        const res = await fetch(targetWebhook, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            _subject: `طلب نسخة تجريبية جديدة في بصيرة - ${leadPayload.firm_name}`,
            name: leadPayload.full_name,
            firm: leadPayload.firm_name,
            phone: leadPayload.phone,
            email: leadPayload.email,
            city: leadPayload.city,
            team_size: leadPayload.team_size,
            message: leadPayload.message,
          }),
          signal: AbortSignal.timeout(4500),
        });

        if (res.ok) {
          channel = 'email';
        }
      } catch (err) {
        console.warn('[LandingContactForm] Remote dispatch notice:', err);
      }
    }

    setDeliveryChannel(channel);
    setSubmitting(false);
    setSubmitted(true);
    if (channel !== 'local') {
      showToast('تم إرسال طلبك بنجاح إلى فريق المبيعات والدعم عبر الخادم!', 'success');
    } else {
      showToast('تم حفظ بيانات طلبك؛ يرجى تأكيد الإرسال عبر واتساب أو البريد لضمان الاستجابة الفورية.', 'info');
    }
  };

  if (submitted) {
    const prefilledMsg = encodeURIComponent(
      `مرحباً فريق بصيرة، أود طلب نسخة تجريبية للمكتب:\n` +
      `الاسم: ${fullName}\nالمكتب: ${firmName || 'خاص'}\nالهاتف: ${phone}\nالمحافظة: ${city}\nحجم الفريق: ${teamSize}`
    );

    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-8 sm:p-12 text-center max-w-xl mx-auto space-y-4 animate-in fade-in-50 duration-300">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
          {deliveryChannel === 'local' ? <AlertTriangle className="w-8 h-8 text-amber-600" /> : <CheckCircle2 className="w-8 h-8" />}
        </div>
        <h3 className="text-xl font-bold text-emerald-950 font-headline">
          {deliveryChannel === 'local'
            ? `تم تسجيل بياناتك أستاذ ${fullName} — يرجى تأكيد الإرسال المباشر`
            : `تم استلام وإرسال طلبك بنجاح أستاذ ${fullName}!`}
        </h3>
        <p className="text-xs sm:text-sm text-emerald-800 leading-relaxed max-w-md mx-auto">
          {deliveryChannel === 'cloud'
            ? `تم رفع طلبك مباشرةً إلى قاعدة بيانات الإدارة العليا في ${settings.systemName} وسنتواصل معك على الرقم (${phone}).`
            : deliveryChannel === 'email'
            ? `تم إرسال تفاصيل طلبك عبر البريد الإلكتروني إلى فريق ${settings.systemName} وسنتواصل معك على (${phone}).`
            : `نظراً لتوقف الاتصال بالخادم السحابي مؤقتاً، تم حفظ طلبك محلياً فقط. اضغط على أحد الأزرار بالأسفل لإرسال طلبك مباشرةً لفريقنا عبر البريد الإلكتروني أو واتساب:`}
        </p>

        <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
          <a
            href={`mailto:${settings.supportEmail || 'support@baseera.legal'}?subject=${encodeURIComponent(
              `طلب تجربة نظام بصيرة - ${firmName || fullName}`
            )}&body=${prefilledMsg}`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold transition-colors"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>إرسال عبر البريد الإلكتروني</span>
          </a>

          <a
            href={`https://wa.me/${settings.whatsappNumber}?text=${prefilledMsg}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
          >
            <span>متابعة فورية عبر واتساب</span>
            <Send className="w-3.5 h-3.5" />
          </a>

          <Button
            type="button"
            onClick={() => setSubmitted(false)}
            variant="outline"
            className="text-xs h-9 border-emerald-300 text-emerald-900"
          >
            تعديل أو إرسال طلب آخر
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-border shadow-xl p-6 sm:p-10 max-w-2xl mx-auto text-right space-y-4" dir="rtl">
      <div className="text-center space-y-1 pb-2 border-b border-border/60">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary/15 text-secondary text-xs font-bold">
          <Sparkles className="w-3.5 h-3.5 text-secondary" />
          طلب تواصل واستفسار مباشر
        </span>
        <h3 className="text-lg sm:text-xl font-bold text-primary font-headline">
          احجز عرضاً توضيحياً مجانياً لمكتبك
        </h3>
        <p className="text-xs text-muted-foreground">
          املأ بياناتك وسيقوم أحد مستشارينا بالتواصل معك لشرح النظام والإجابة عن كافة أسئلتك.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
        {/* Full Name */}
        <div className="space-y-1.5">
          <Label htmlFor="lead-name" className="text-xs font-bold text-primary">
            الاسم واللقب الكريم *
          </Label>
          <Input
            id="lead-name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="مثال: أستاذ / أحمد محمود"
            required
            className="text-xs h-10"
          />
        </div>

        {/* Firm Name */}
        <div className="space-y-1.5">
          <Label htmlFor="lead-firm" className="text-xs font-bold text-primary">
            اسم المكتب أو الشركة القانونية
          </Label>
          <Input
            id="lead-firm"
            value={firmName}
            onChange={(e) => setFirmName(e.target.value)}
            placeholder="مثال: مكتب الأمل للمحاماة"
            className="text-xs h-10"
          />
        </div>

        {/* Phone / WhatsApp */}
        <div className="space-y-1.5">
          <Label htmlFor="lead-phone" className="text-xs font-bold text-primary">
            رقم الهاتف / واتساب *
          </Label>
          <Input
            id="lead-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="مثال: 01012345678"
            required
            dir="ltr"
            className="text-xs h-10 font-mono text-right"
          />
        </div>

        {/* Email */}
        <div className="space-y-1.5">
          <Label htmlFor="lead-email" className="text-xs font-bold text-primary">
            البريد الإلكتروني (اختياري)
          </Label>
          <Input
            id="lead-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="lawyer@example.com"
            dir="ltr"
            className="text-xs h-10 font-mono text-right"
          />
        </div>

        {/* City / Governorate */}
        <div className="space-y-1.5">
          <Label htmlFor="lead-city" className="text-xs font-bold text-primary">
            المحافظة / المدينة
          </Label>
          <select
            id="lead-city"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full text-xs h-10 px-3 rounded-lg border border-border bg-white text-primary focus:outline-none"
          >
            <option value="القاهرة">القاهرة</option>
            <option value="الجيزة">الجيزة</option>
            <option value="الإسكندرية">الإسكندرية</option>
            <option value="الدقهلية (المنصورة)">الدقهلية (المنصورة)</option>
            <option value="الغربية (طنطا)">الغربية (طنطا)</option>
            <option value="الشرقية (الزقازيق)">الشرقية (الزقازيق)</option>
            <option value="أسيوط">أسيوط</option>
            <option value="سوهاج">سوهاج</option>
            <option value="محافظة أخرى">محافظة أخرى / خارج مصر</option>
          </select>
        </div>

        {/* Team Size */}
        <div className="space-y-1.5">
          <Label htmlFor="lead-size" className="text-xs font-bold text-primary">
            حجم فريق العمل بالمكتب
          </Label>
          <select
            id="lead-size"
            value={teamSize}
            onChange={(e) => setTeamSize(e.target.value)}
            className="w-full text-xs h-10 px-3 rounded-lg border border-border bg-white text-primary focus:outline-none"
          >
            <option value="1">محامٍ فردي مستقل</option>
            <option value="2-5">٢ إلى ٥ محامين ومساعدين</option>
            <option value="6-15">٦ إلى ١٥ محامياً ومستشاراً</option>
            <option value="15+">أكثر من ١٥ محامياً (مؤسسة قانونية)</option>
          </select>
        </div>
      </div>

      {/* Message */}
      <div className="space-y-1.5 pt-1">
        <Label htmlFor="lead-msg" className="text-xs font-bold text-primary">
          أي استفسار أو تفاصيل ترغب بمشاركتها معنا؟
        </Label>
        <Textarea
          id="lead-msg"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="اكتب استفسارك أو الوقت الأنسب لتواصل فريقنا معك..."
          rows={3}
          className="text-xs resize-none"
        />
      </div>

      <div className="pt-3">
        <Button
          type="submit"
          disabled={submitting}
          className="w-full bg-primary hover:bg-primary-hover text-white font-bold text-sm h-12 gap-2 rounded-xl shadow-md transition-all disabled:opacity-60"
        >
          <Send className="w-4 h-4" />
          <span>{submitting ? 'جارٍ إرسال الطلب...' : 'إرسال طلب التواصل وحجز الديمو'}</span>
        </Button>
      </div>

      <div className="flex items-center justify-center gap-6 pt-2 text-xs text-muted-foreground">
        <span>✓ سرية تامة لبياناتك</span>
        <span>✓ تجربة مجانية ١٤ يوماً</span>
        <span>✓ بدون أي بطاقة بنكية</span>
      </div>
    </form>
  );
};
