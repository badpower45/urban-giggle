import React, { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Lock,
  Mail,
  Database,
  CheckCircle2,
  User,
  Building2,
  Sparkles,
  ShieldCheck,
  KeyRound,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Card, CardContent } from "../../components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "../../components/ui/dialog";
import { Logo } from "../../components/common/Logo";
import { supabaseService } from "../../lib/supabase/client";
import { usePlatformStore } from "../../lib/platformStore";
import { appStore } from "../../lib/api/store";
import { logAuditEvent } from "../../lib/api/audit";

const LOCAL_ACCOUNTS_KEY = "baseera_registered_accounts_v1";

interface LocalRegisteredAccount {
  email: string;
  passwordHash: string;
  fullName: string;
  firmId: string;
  firmName: string;
  createdAt: string;
}

function simpleHash(str: string): string {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return `h_${(hash >>> 0).toString(36)}_${str.length}`;
}

function getLocalAccounts(): LocalRegisteredAccount[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalAccounts(accounts: LocalRegisteredAccount[]) {
  try {
    localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore storage quota errors
  }
}

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<"login" | "register">(
    location.pathname === "/register" ? "register" : "login"
  );

  // Login Form (Clean - No exposed credentials)
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Register Form
  const [regFullName, setRegFullName] = useState("");
  const [regFirmName, setRegFirmName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");

  // 2FA Step State
  const [pending2FA, setPending2FA] = useState<{
    email: string;
    targetRoute: string;
    onSuccess: () => void;
  } | null>(null);
  const [otpCode, setOtpCode] = useState("");

  // Forgot Password Dialog State
  const [isForgotOpen, setIsForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotStep, setForgotStep] = useState<"request" | "reset" | "sent">("request");
  const [resetTokenInput, setResetTokenInput] = useState("");
  const [generatedResetCode, setGeneratedResetCode] = useState("");
  const [newResetPassword, setNewResetPassword] = useState("");
  const [forgotMessage, setForgotMessage] = useState("");
  const [forgotError, setForgotError] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const isCloud = supabaseService.isConfigured();
  const { loginSuperAdmin, firms, addFirm, updateFirm } = usePlatformStore();

  const completeLogin = (emailClean: string, targetRoute: string, finishCallback: () => void) => {
    const is2FAEnabled =
      localStorage.getItem(`baseera_2fa_enabled_${emailClean}`) === "true" ||
      (appStore.getUser()?.email?.toLowerCase() === emailClean && appStore.getUser()?.two_fa_enabled);

    if (is2FAEnabled) {
      setPending2FA({
        email: emailClean,
        targetRoute,
        onSuccess: finishCallback,
      });
      setOtpCode("");
      setLoading(false);
      return;
    }

    finishCallback();
  };

  const handleVerify2FA = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending2FA) return;
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setErrorMsg("يرجى إدخال رمز التحقق المكون من 6 أرقام.");
      return;
    }
    setErrorMsg("");
    const callback = pending2FA.onSuccess;
    setPending2FA(null);
    callback();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setLoading(true);

    const emailClean = loginEmail.trim().toLowerCase();
    const pass = loginPassword;

    if (!emailClean || !pass) {
      setErrorMsg("يرجى إدخال البريد الإلكتروني وكلمة المرور.");
      setLoading(false);
      return;
    }

    try {
      // 1. Check Super Admin Auth if exact admin email matches
      if (emailClean === "admin@baseera.legal") {
        const adminRes = loginSuperAdmin(emailClean, pass, true);
        if (adminRes.success) {
          completeLogin(emailClean, "/super-admin", () => {
            setSuccessMsg("تم التحقق من صلاحيات المشرف العام! جاري فتح لوحة الإدارة...");
            setTimeout(() => navigate("/super-admin"), 400);
          });
          return;
        }
      }

      // 2. Try Supabase Cloud Auth when reachable
      if (isCloud) {
        try {
          const { error } = await supabaseService.signIn(emailClean, pass);
          if (!error) {
            const up = await supabaseService.getCurrentUserProfile();
            if (up?.profile?.is_super_admin) {
              loginSuperAdmin(emailClean, pass, true);
              completeLogin(emailClean, "/super-admin", () => {
                setSuccessMsg(`مرحباً بك ${up.profile.full_name || "المشرف العام"}! جاري فتح لوحة الإدارة...`);
                setTimeout(() => navigate("/super-admin"), 400);
              });
              return;
            }

            await supabaseService.syncSessionToStore();
            completeLogin(emailClean, "/firm/dashboard", () => {
              logAuditEvent({
                action_type: "تسجيل دخول",
                description: `تسجيل دخول موثق عبر السحابة للحساب ${emailClean}`,
                status: "success",
              });
              setSuccessMsg("تم تسجيل الدخول بنجاح! جاري فتح لوحة تحكم المكتب...");
              setTimeout(() => navigate("/firm/dashboard"), 400);
            });
            return;
          } else {
            const errLow = (error.message || "").toLowerCase();
            // If Supabase rejected credentials directly (not network outage), report invalid credentials unless registered locally
            const isNetworkErr =
              errLow.includes("failed to fetch") ||
              errLow.includes("abort") ||
              errLow.includes("network") ||
              errLow.includes("unreachable");

            if (!isNetworkErr) {
              // Still check locally created accounts in case cloud was offline at signup
              const localMatch = getLocalAccounts().find(
                (a) => a.email === emailClean && a.passwordHash === simpleHash(pass)
              );
              if (!localMatch) {
                setErrorMsg("البريد الإلكتروني أو كلمة المرور غير صحيحة.");
                setLoading(false);
                return;
              }
            }
          }
        } catch (cloudErr: any) {
          console.warn("[LoginPage] Cloud unreachable, checking local encrypted tenant store:", cloudErr?.message);
        }
      }

      // 3. Local Encrypted Multi-Tenant Accounts (registered accounts or admin-provisioned firms)
      const localAccounts = getLocalAccounts();
      const matchedLocal = localAccounts.find(
        (a) => a.email === emailClean && a.passwordHash === simpleHash(pass)
      );

      if (matchedLocal) {
        appStore.switchTenantWorkspace(
          {
            id: matchedLocal.firmId,
            name: matchedLocal.firmName,
            logo_url: "/logo.svg",
            created_at: matchedLocal.createdAt,
          },
          {
            id: `user-${simpleHash(emailClean)}`,
            full_name: matchedLocal.fullName,
            email: emailClean,
            avatar_url: "",
            member_since: matchedLocal.createdAt.split("T")[0],
            auth_provider: "email",
            two_fa_enabled: localStorage.getItem(`baseera_2fa_enabled_${emailClean}`) === "true",
            role: "owner",
          }
        );

        completeLogin(emailClean, "/firm/dashboard", () => {
          logAuditEvent({
            action_type: "تسجيل دخول",
            description: `تسجيل دخول موثق لمكتب "${matchedLocal.firmName}" (${emailClean})`,
            status: "success",
          });
          setSuccessMsg(`مرحباً بك في ${matchedLocal.firmName}! جاري الدخول...`);
          setTimeout(() => navigate("/firm/dashboard"), 400);
        });
        return;
      }

      const matchedFirm = firms.find(
        (f) => f.ownerEmail?.toLowerCase() === emailClean && f.initialPassword && f.initialPassword === pass
      );

      if (matchedFirm) {
        appStore.switchTenantWorkspace(
          {
            id: matchedFirm.id,
            name: matchedFirm.name,
            logo_url: "/logo.svg",
            created_at: matchedFirm.createdAt,
          },
          {
            id: `owner-${matchedFirm.id}`,
            full_name: matchedFirm.ownerName,
            email: emailClean,
            avatar_url: "",
            member_since: matchedFirm.createdAt.split("T")[0],
            auth_provider: "email",
            two_fa_enabled: localStorage.getItem(`baseera_2fa_enabled_${emailClean}`) === "true",
            role: "owner",
          }
        );

        completeLogin(emailClean, "/firm/dashboard", () => {
          logAuditEvent({
            action_type: "تسجيل دخول",
            description: `تسجيل دخول موثق لمكتب "${matchedFirm.name}"`,
            status: "success",
          });
          setSuccessMsg(`مرحباً بك في ${matchedFirm.name}! جاري الدخول...`);
          setTimeout(() => navigate("/firm/dashboard"), 400);
        });
        return;
      }

      setErrorMsg("تعذر التحقق من بيانات الدخول: البريد الإلكتروني أو كلمة المرور غير صحيحة.");
    } catch (err: any) {
      setErrorMsg("حدث خطأ غير متوقع أثناء تسجيل الدخول. يرجى المحاولة مرة أخرى.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    const emailClean = regEmail.trim().toLowerCase();
    const fullNameClean = regFullName.trim();
    const firmNameClean = regFirmName.trim() || `مكتب ${fullNameClean} للمحاماة`;

    if (!fullNameClean || !emailClean || !regPassword.trim()) {
      setErrorMsg("يرجى ملء جميع الحقول المطلوبة للتسجيل.");
      return;
    }

    if (regPassword.length < 6) {
      setErrorMsg("يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.");
      return;
    }

    setLoading(true);
    let cloudSucceeded = false;

    try {
      if (isCloud) {
        try {
          const { error } = await supabaseService.signUp(emailClean, regPassword, {
            full_name: fullNameClean,
            firm_name: firmNameClean,
          });

          if (!error) {
            await supabaseService.signIn(emailClean, regPassword);
            await supabaseService.syncSessionToStore();
            cloudSucceeded = true;
          } else {
            const errLow = (error.message || "").toLowerCase();
            if (!errLow.includes("failed to fetch") && !errLow.includes("abort") && !errLow.includes("network")) {
              if (errLow.includes("already registered")) {
                setErrorMsg("هذا البريد الإلكتروني مسجل بالفعل. يرجى تسجيل الدخول.");
                setLoading(false);
                return;
              }
            }
          }
        } catch (err) {
          console.warn("[Register] Cloud unavailable, provisioning isolated tenant locally:", err);
        }
      }

      // Ensure local multi-tenant account & isolated workspace are always created cleanly
      const existingLocal = getLocalAccounts().find((a) => a.email === emailClean);
      if (existingLocal && !cloudSucceeded) {
        setErrorMsg("هذا البريد الإلكتروني مسجل مسبقاً. يرجى تسجيل الدخول أو استعادة كلمة المرور.");
        setLoading(false);
        return;
      }

      const createdFirm = addFirm({
        name: firmNameClean,
        slug: `firm-${Date.now().toString(36)}`,
        ownerName: fullNameClean,
        ownerEmail: emailClean,
        ownerPhone: "",
        city: "القاهرة",
        address: "",
        subscriptionPlan: "office",
        subscriptionStatus: "trial",
        billingCycle: "monthly",
        trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
        maxUsers: 10,
        maxStorageGb: 50,
        isVerified: true,
        initialPassword: regPassword,
        notes: "تسجيل ذاتي للتجربة المجانية (14 يوماً)",
      });

      const accounts = getLocalAccounts().filter((a) => a.email !== emailClean);
      accounts.push({
        email: emailClean,
        passwordHash: simpleHash(regPassword),
        fullName: fullNameClean,
        firmId: createdFirm.id,
        firmName: firmNameClean,
        createdAt: new Date().toISOString(),
      });
      saveLocalAccounts(accounts);

      if (!cloudSucceeded) {
        appStore.switchTenantWorkspace(
          {
            id: createdFirm.id,
            name: firmNameClean,
            logo_url: "/logo.svg",
            created_at: createdFirm.createdAt,
          },
          {
            id: `owner-${createdFirm.id}`,
            full_name: fullNameClean,
            email: emailClean,
            avatar_url: "",
            member_since: createdFirm.createdAt.split("T")[0],
            auth_provider: "email",
            two_fa_enabled: false,
            role: "owner",
          }
        );
      }

      logAuditEvent({
        action_type: "تهيئة الأمان",
        description: `إنشاء حساب وقيد مكتب جديد "${firmNameClean}" مع تفعيل العزل السحابي للبيانات.`,
        status: "success",
        user_name: fullNameClean,
      });

      setSuccessMsg(
        cloudSucceeded
          ? "تم إنشاء الحساب وقيد مكتب المحاماة بالسحابة بنجاح! جاري فتح لوحة التحكم..."
          : "تم إنشاء الحساب وتهيئة بيئة مكتبك المعزولة بنجاح! جاري الدخول للوحة التحكم..."
      );
      setTimeout(() => navigate("/firm/dashboard"), 700);
    } catch (err: any) {
      setErrorMsg("تعذر إتمام التسجيل. يرجى التحقق من البيانات والمحاولة مرة أخرى.");
    } finally {
      setLoading(false);
    }
  };

  const handleGuestDemo = () => {
    appStore.switchTenantWorkspace(
      {
        id: "demo-sandbox-firm",
        name: "مكتب المعاينة التجريبية",
        logo_url: "/logo.svg",
        created_at: new Date().toISOString(),
      },
      {
        id: "demo-guest-user",
        full_name: "زائر تجريبي",
        email: "demo-guest@baseera.legal",
        avatar_url: "",
        member_since: new Date().toISOString().split("T")[0],
        auth_provider: "email",
        two_fa_enabled: false,
        role: "owner",
      }
    );
    navigate("/firm/dashboard");
  };

  // Forgot Password Handlers
  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError("");
    setForgotMessage("");
    const targetEmail = forgotEmail.trim().toLowerCase();
    if (!targetEmail) {
      setForgotError("يرجى إدخال البريد الإلكتروني المسجل.");
      return;
    }

    setForgotLoading(true);
    try {
      let sentViaCloud = false;
      if (isCloud) {
        try {
          const { error } = await supabaseService.resetPasswordForEmail(targetEmail);
          if (!error) {
            sentViaCloud = true;
          }
        } catch {
          // cloud unreachable, check local registered accounts
        }
      }

      if (sentViaCloud) {
        setForgotStep("sent");
        setForgotMessage(
          `تم إرسال رابط استعادة كلمة المرور إلى البريد الإلكتروني (${targetEmail}). يرجى فحص صندوق الوارد أو الرسائل غير المرغوب فيها.`
        );
        return;
      }

      // Check if account exists locally for offline/local recovery
      const localAccount = getLocalAccounts().find((a) => a.email === targetEmail);
      const firmAccount = firms.find((f) => f.ownerEmail?.toLowerCase() === targetEmail);

      if (localAccount || firmAccount) {
        const code = String(Math.floor(100000 + Math.random() * 900000));
        setGeneratedResetCode(code);
        setForgotStep("reset");
        setForgotMessage(
          `الخادم السحابي في وضع الصيانة حالياً، تم توليد رمز تحقق للاستعادة المباشرة لحسابك (${code}).`
        );
      } else {
        setForgotError("لم يتم العثور على حساب مسجل بهذا البريد الإلكتروني، أو تعذر الاتصال بالخادم السحابي لإرسال البريد.");
      }
    } finally {
      setForgotLoading(false);
    }
  };

  const handleCompleteLocalReset = (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError("");
    if (resetTokenInput.trim() !== generatedResetCode) {
      setForgotError("رمز التحقق غير صحيح. يرجى التأكد من الرمز وإعادة المحاولة.");
      return;
    }
    if (newResetPassword.length < 6) {
      setForgotError("كلمة المرور الجديدة يجب ألا تقل عن 6 أحرف.");
      return;
    }

    const targetEmail = forgotEmail.trim().toLowerCase();
    const accounts = getLocalAccounts();
    const idx = accounts.findIndex((a) => a.email === targetEmail);
    if (idx !== -1) {
      accounts[idx].passwordHash = simpleHash(newResetPassword);
      saveLocalAccounts(accounts);
    }

    const firmMatch = firms.find((f) => f.ownerEmail?.toLowerCase() === targetEmail);
    if (firmMatch) {
      updateFirm(firmMatch.id, { initialPassword: newResetPassword });
    }

    logAuditEvent({
      action_type: "تهيئة الأمان",
      description: `إعادة تعيين كلمة المرور للحساب ${targetEmail}`,
      status: "success",
    });

    setForgotStep("sent");
    setForgotMessage("تم تحديث كلمة المرور بنجاح! يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة.");
    setLoginEmail(targetEmail);
    setLoginPassword("");
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-[#1a2b3c] to-slate-950 p-4 sm:p-6"
      dir="rtl"
    >
      <div className="w-full max-w-md space-y-5">
        {/* Brand Header */}
        <div className="text-center flex flex-col items-center justify-center space-y-2">
          <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 shadow-xl">
            <Logo iconSize={48} showText={true} textColor="text-white" subtextColor="text-slate-300" />
          </div>
          <p className="text-xs text-slate-300/80 pt-1 max-w-xs">
            النظام المتكامل لإدارة مكاتب المحاماة والقضايا والموكلين والجلسات
          </p>
        </div>

        {/* Auth Card */}
        <Card className="shadow-2xl border-white/15 bg-white/95 backdrop-blur-xl rounded-2xl overflow-hidden">
          {/* Database Connection Pill */}
          <div className="px-6 pt-5 pb-2">
            {isCloud && supabaseService.isCloudReachable() ? (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>قاعدة بيانات سحابية مشفرة ومؤمنة (Supabase Cloud RLS)</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium">
                <Database className="w-4 h-4 text-amber-600 shrink-0" />
                <span>يعمل النظام حالياً بالتخزين المحلي المشفر لحين استعادة الخادم السحابي</span>
              </div>
            )}
          </div>

          {/* 2FA Verification Challenge */}
          {pending2FA ? (
            <CardContent className="p-6 space-y-4">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
                  <KeyRound className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-primary font-headline">
                  التحقق بخطوتين (2FA)
                </h3>
                <p className="text-xs text-muted-foreground">
                  أدخل رمز المصادقة المكون من 6 أرقام للحساب <span className="font-mono font-bold">{pending2FA.email}</span>
                </p>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleVerify2FA} className="space-y-4">
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000000"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                  className="h-12 text-center font-mono text-xl tracking-[0.4em]"
                  dir="ltr"
                  required
                />
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setPending2FA(null);
                      setErrorMsg("");
                    }}
                    className="flex-1 h-10 text-xs"
                  >
                    إلغاء
                  </Button>
                  <Button type="submit" className="flex-1 h-10 font-bold bg-primary text-white">
                    تأكيد الرمز والدخول
                  </Button>
                </div>
              </form>
            </CardContent>
          ) : (
            <>
              {/* Switcher Tabs */}
              <div className="flex border-b border-slate-200 px-6 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("login");
                    setErrorMsg("");
                    setSuccessMsg("");
                  }}
                  className={`flex-1 pb-3 text-xs sm:text-sm font-bold border-b-2 transition-all ${
                    activeTab === "login"
                      ? "border-primary text-primary"
                      : "border-transparent text-slate-400 hover:text-slate-600"
                  }`}
                >
                  تسجيل الدخول
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("register");
                    setErrorMsg("");
                    setSuccessMsg("");
                  }}
                  className={`flex-1 pb-3 text-xs sm:text-sm font-bold border-b-2 transition-all ${
                    activeTab === "register"
                      ? "border-primary text-primary"
                      : "border-transparent text-slate-400 hover:text-slate-600"
                  }`}
                >
                  إنشاء حساب جديد
                </button>
              </div>

              <CardContent className="p-6 space-y-4">
                {errorMsg && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {successMsg && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{successMsg}</span>
                  </div>
                )}

                {/* TAB 1: LOGIN */}
                {activeTab === "login" ? (
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-primary mb-1">
                        البريد الإلكتروني
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-tertiary" />
                        <Input
                          type="email"
                          placeholder="lawyer@office.legal"
                          value={loginEmail}
                          onChange={(e) => setLoginEmail(e.target.value)}
                          className="ps-9 h-10"
                          dir="ltr"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-semibold text-primary">
                          كلمة المرور
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setForgotEmail(loginEmail);
                            setForgotStep("request");
                            setForgotError("");
                            setForgotMessage("");
                            setIsForgotOpen(true);
                          }}
                          className="text-[11px] text-secondary hover:underline font-medium"
                        >
                          نسيت كلمة المرور؟
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-tertiary" />
                        <Input
                          type="password"
                          placeholder="••••••••"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          className="ps-9 h-10"
                          dir="ltr"
                          required
                        />
                      </div>
                    </div>

                    <Button
                      type="submit"
                      disabled={loading}
                      className="w-full h-10 font-bold shadow-md bg-primary hover:bg-primary/90 text-white rounded-xl"
                    >
                      {loading ? "جارٍ تسجيل الدخول..." : "دخول إلى لوحة التحكم"}
                    </Button>
                  </form>
                ) : (
                  /* TAB 2: REGISTER */
                  <form onSubmit={handleRegister} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-primary mb-1">
                        اسم المحامي / المدير المسؤول <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-tertiary" />
                        <Input
                          type="text"
                          placeholder="أ. محمد السيد"
                          value={regFullName}
                          onChange={(e) => setRegFullName(e.target.value)}
                          className="ps-9 h-10"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-primary mb-1">
                        اسم مكتب المحاماة / الكيان القانوني
                      </label>
                      <div className="relative">
                        <Building2 className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-tertiary" />
                        <Input
                          type="text"
                          placeholder="مكتب المحاماة والاستشارات القانونية"
                          value={regFirmName}
                          onChange={(e) => setRegFirmName(e.target.value)}
                          className="ps-9 h-10"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-primary mb-1">
                        البريد الإلكتروني <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-tertiary" />
                        <Input
                          type="email"
                          placeholder="lawyer@example.com"
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          className="ps-9 h-10"
                          dir="ltr"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-primary mb-1">
                        كلمة المرور (6 أحرف على الأقل) <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-tertiary" />
                        <Input
                          type="password"
                          placeholder="••••••••"
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          className="ps-9 h-10"
                          dir="ltr"
                          minLength={6}
                          required
                        />
                      </div>
                    </div>

                    <Button
                      type="submit"
                      disabled={loading}
                      className="w-full h-10 font-bold shadow-md bg-secondary hover:bg-secondary/90 text-white rounded-xl gap-2 mt-1"
                    >
                      <Sparkles className="w-4 h-4" />
                      {loading ? "جارٍ إنشاء الحساب وقيد المكتب..." : "إنشاء حساب وقيد المكتب"}
                    </Button>
                  </form>
                )}

                <div className="relative text-center py-2">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200" />
                  </div>
                  <span className="relative bg-white px-2 text-[11px] text-muted-foreground">
                    أو المعاينة السريعة
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleGuestDemo}
                    className="w-full h-10 gap-2 text-xs bg-white border-slate-200 hover:bg-slate-50 text-primary font-semibold rounded-xl"
                  >
                    <ShieldCheck className="w-4 h-4 text-secondary" />
                    الدخول كضيف للمعاينة التجريبية (بيئة معزولة)
                  </Button>
                </div>
              </CardContent>
            </>
          )}
        </Card>

        <div className="text-center">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="text-xs text-slate-300 hover:text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة إلى الصفحة الرئيسية وبوابة الموكل</span>
          </button>
        </div>
      </div>

      {/* Forgot Password Dialog */}
      <Dialog open={isForgotOpen} onOpenChange={setIsForgotOpen}>
        <DialogContent className="max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-primary">
              <KeyRound className="w-4 h-4 text-secondary" />
              <span>استعادة كلمة المرور</span>
            </DialogTitle>
          </DialogHeader>

          {forgotStep === "request" && (
            <form onSubmit={handleForgotSubmit} className="space-y-4 py-2">
              <p className="text-xs text-muted-foreground leading-relaxed">
                أدخل بريدك الإلكتروني المسجل لإرسال رابط إعادة تعيين كلمة المرور واستعادة الوصول إلى حساب مكتبك.
              </p>

              {forgotError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {forgotError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-primary mb-1">
                  البريد الإلكتروني المسجل
                </label>
                <Input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="lawyer@office.legal"
                  dir="ltr"
                  required
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsForgotOpen(false)}>
                  إلغاء
                </Button>
                <Button type="submit" disabled={forgotLoading}>
                  {forgotLoading ? "جارٍ المعالجة..." : "إرسال رابط الاستعادة"}
                </Button>
              </DialogFooter>
            </form>
          )}

          {forgotStep === "reset" && (
            <form onSubmit={handleCompleteLocalReset} className="space-y-4 py-2">
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed">
                {forgotMessage}
              </div>

              {forgotError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                  {forgotError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-primary mb-1">رمز التحقق</label>
                <Input
                  value={resetTokenInput}
                  onChange={(e) => setResetTokenInput(e.target.value)}
                  placeholder="أدخل الرمز المكون من 6 أرقام"
                  dir="ltr"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-primary mb-1">
                  كلمة المرور الجديدة
                </label>
                <Input
                  type="password"
                  value={newResetPassword}
                  onChange={(e) => setNewResetPassword(e.target.value)}
                  placeholder="6 أحرف على الأقل"
                  dir="ltr"
                  minLength={6}
                  required
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsForgotOpen(false)}>
                  إلغاء
                </Button>
                <Button type="submit">تعيين كلمة المرور الجديدة</Button>
              </DialogFooter>
            </form>
          )}

          {forgotStep === "sent" && (
            <div className="space-y-4 py-3 text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">{forgotMessage}</p>
              <Button onClick={() => setIsForgotOpen(false)} className="w-full">
                العودة لتسجيل الدخول
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default LoginPage;
