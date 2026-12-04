import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, Navigate } from "react-router-dom";
import { ChevronLeft, Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LOGIN_REDIRECT_KEY, useAuth } from "@/contexts/AuthContext";
import { EmailNotVerifiedError, describeAuthError } from "@/lib/authErrors";

/** Sama dengan app (SharedPreferences 'remember_email'). */
const REMEMBER_KEY = "remember_email";
/** register_screen.dart: validasi format email. */
const EMAIL_RE = /^[\w.-]+@([\w-]+\.)+[\w-]{2,4}$/;

type Mode = "login" | "register" | "forgot";

const readRemembered = () => {
  try {
    return localStorage.getItem(REMEMBER_KEY) || "";
  } catch {
    return "";
  }
};

const Login = () => {
  const { user, sessionReady, isConfigured, signInWithGoogle, signInWithEmail, registerWithEmail, resendVerification, resetPassword } =
    useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Setelah login Google mode redirect, tujuan diambil dari sessionStorage.
  const [redirectTo] = useState<string>(() => {
    let saved: string | null = null;
    try {
      saved = sessionStorage.getItem(LOGIN_REDIRECT_KEY);
      sessionStorage.removeItem(LOGIN_REDIRECT_KEY);
    } catch {
      // abaikan
    }
    return location.state?.from || saved || "/";
  });

  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState(readRemembered);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(() => readRemembered() !== "");
  const [busy, setBusy] = useState(false);
  /** Email yang menunggu verifikasi (setelah daftar / login belum terverifikasi). */
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [resetSentTo, setResetSentTo] = useState<string | null>(null);

  // Sama dengan app: pindah halaman setelah profil & status premium siap
  // (selama tombol masih memproses, perpindahan diurus oleh tombol itu sendiri).
  if (user && sessionReady && !busy) return <Navigate to={redirectTo} replace />;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      if (error instanceof EmailNotVerifiedError) setPendingEmail(error.email);
      toast.error(describeAuthError(error));
    } finally {
      setBusy(false);
    }
  };

  const saveRemember = () => {
    try {
      if (rememberMe) localStorage.setItem(REMEMBER_KEY, email.trim());
      else localStorage.removeItem(REMEMBER_KEY);
    } catch {
      // mode privat
    }
  };

  const onLogin = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await signInWithEmail(email, password);
      saveRemember();
      toast.success("Berhasil masuk");
      navigate(redirectTo, { replace: true });
    });
  };

  const onRegister = (e: FormEvent) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) return void toast.error("Format email tidak valid");
    if (password.length < 6) return void toast.error("Password minimal 6 karakter");
    if (password.trim() !== confirmPassword.trim()) return void toast.error("Konfirmasi password tidak cocok");
    run(async () => {
      await registerWithEmail(email, password);
      setPendingEmail(email.trim());
      setPassword("");
      setConfirmPassword("");
      setMode("login");
      toast.success("Registrasi berhasil! Silakan cek inbox email Anda untuk verifikasi.");
    });
  };

  const onForgot = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      await resetPassword(email);
      setResetSentTo(email.trim());
    });
  };

  const onGoogle = () =>
    run(async () => {
      const how = await signInWithGoogle(redirectTo);
      // Mode redirect: halaman sedang pindah ke Google, jangan navigasi di sini.
      if (how === "popup") navigate(redirectTo, { replace: true });
    });

  const onResend = () =>
    run(async () => {
      if (!pendingEmail) return;
      await resendVerification(pendingEmail);
      toast.success("Email verifikasi dikirim ulang.");
    });

  const emailField = (id: string) => (
    <div className="space-y-2">
      <Label htmlFor={id}>Email</Label>
      <Input id={id} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 pt-24 pb-12">
        <div className="container mx-auto px-4 max-w-md">
          <Card>
            <CardHeader className="text-center">
              <CardTitle className="text-2xl">{mode === "forgot" ? "Lupa Password" : "Akun AniWanTV"}</CardTitle>
              <CardDescription>
                {mode === "forgot"
                  ? "Masukkan email akun Anda. Kami kirimkan tautan untuk membuat password baru."
                  : "Satu akun dengan aplikasi Android: tiket, premium, riwayat tonton, dan progres baca ikut terbawa."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {!isConfigured ? (
                <p className="text-sm text-muted-foreground text-center">
                  Login belum dikonfigurasi di web ini (VITE_FIREBASE_API_KEY / VITE_FIREBASE_APP_ID kosong).
                </p>
              ) : mode === "forgot" ? (
                <div className="space-y-4">
                  {resetSentTo ? (
                    <div className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm space-y-1">
                      <div className="flex items-center gap-2 font-medium">
                        <MailCheck className="h-4 w-4 text-primary" /> Email terkirim
                      </div>
                      <p className="text-muted-foreground">
                        Tautan reset password dikirim ke {resetSentTo}. Cek inbox (atau folder spam).
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={onForgot} className="space-y-4">
                      {emailField("forgot-email")}
                      <Button type="submit" className="w-full" disabled={busy}>
                        {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Kirim tautan reset
                      </Button>
                    </form>
                  )}
                  <Button variant="ghost" className="w-full gap-1" onClick={() => { setMode("login"); setResetSentTo(null); }}>
                    <ChevronLeft className="h-4 w-4" /> Kembali ke Masuk
                  </Button>
                </div>
              ) : (
                <>
                  {pendingEmail && (
                    <div className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm space-y-2">
                      <div className="flex items-center gap-2 font-medium">
                        <MailCheck className="h-4 w-4 text-primary" />
                        Verifikasi email {pendingEmail}
                      </div>
                      <p className="text-muted-foreground">
                        Klik tautan di email (cek juga folder spam), lalu masuk kembali.
                      </p>
                      <Button variant="link" size="sm" className="px-0" onClick={onResend} disabled={busy}>
                        Kirim ulang email verifikasi
                      </Button>
                    </div>
                  )}

                  <Button variant="outline" className="w-full" onClick={onGoogle} disabled={busy}>
                    Masuk dengan Google
                  </Button>

                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <div className="h-px flex-1 bg-border" /> atau <div className="h-px flex-1 bg-border" />
                  </div>

                  <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)}>
                    <TabsList className="grid grid-cols-2 w-full">
                      <TabsTrigger value="login">Masuk</TabsTrigger>
                      <TabsTrigger value="register">Daftar</TabsTrigger>
                    </TabsList>

                    <TabsContent value="login">
                      <form onSubmit={onLogin} className="space-y-4 pt-2">
                        {emailField("login-email")}
                        <div className="space-y-2">
                          <Label htmlFor="login-password">Password</Label>
                          <Input id="login-password" type="password" autoComplete="current-password" required
                            value={password} onChange={(e) => setPassword(e.target.value)} />
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <label className="flex items-center gap-2 cursor-pointer select-none">
                            <Checkbox checked={rememberMe} onCheckedChange={(v) => setRememberMe(v === true)} />
                            Ingat saya
                          </label>
                          <button type="button" className="text-primary hover:underline" onClick={() => setMode("forgot")}>
                            Lupa password?
                          </button>
                        </div>
                        <Button type="submit" className="w-full" disabled={busy}>
                          {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Masuk
                        </Button>
                      </form>
                    </TabsContent>

                    <TabsContent value="register">
                      <form onSubmit={onRegister} className="space-y-4 pt-2">
                        {emailField("reg-email")}
                        <div className="space-y-2">
                          <Label htmlFor="reg-password">Password</Label>
                          <Input id="reg-password" type="password" autoComplete="new-password" minLength={6} required
                            value={password} onChange={(e) => setPassword(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="reg-confirm">Konfirmasi password</Label>
                          <Input id="reg-confirm" type="password" autoComplete="new-password" minLength={6} required
                            value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
                        </div>
                        <Button type="submit" className="w-full" disabled={busy}>
                          {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Daftar
                        </Button>
                      </form>
                    </TabsContent>
                  </Tabs>
                </>
              )}
              <p className="text-center text-sm">
                <Link to="/" className="text-muted-foreground hover:text-primary">Kembali ke beranda</Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Login;
