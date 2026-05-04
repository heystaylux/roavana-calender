"use client";
import { signIn, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function AuthPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (status !== "authenticated") return;
    window.location.replace("/dashboard");
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleGoogle = async () => {
    setLoading(true);
    await signIn("google", { callbackUrl: "/dashboard" });
  };

  return (
    <>
      <style suppressHydrationWarning>{`
        .page { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; background: radial-gradient(ellipse 80% 60% at 50% -10%, rgba(201,169,110,0.07) 0%, transparent 70%); }
        .card { width: 100%; max-width: 400px; background: #111310; border: 1px solid rgba(255,255,255,0.08); border-radius: 20px; padding: 44px 36px; box-shadow: 0 24px 80px rgba(0,0,0,0.6); }
        .logo { font-family: 'Playfair Display', serif; font-size: 22px; color: #EBE6DC; text-align: center; margin-bottom: 4px; }
        .logo em { color: #C9A96E; font-style: italic; }
        .tag { text-align: center; font-size: 10px; color: rgba(255,255,255,0.22); text-transform: uppercase; letter-spacing: 2px; margin-bottom: 36px; }
        h1 { font-family: 'Playfair Display', serif; font-size: 26px; text-align: center; color: #EBE6DC; margin-bottom: 8px; }
        .sub { font-size: 13.5px; color: rgba(255,255,255,0.35); text-align: center; line-height: 1.6; margin-bottom: 32px; }
        .btn-google { width: 100%; display: flex; align-items: center; justify-content: center; gap: 12px; padding: 14px; border-radius: 11px; font-size: 15px; font-weight: 500; cursor: pointer; border: none; font-family: 'Sora', sans-serif; background: #fff; color: #1A1A1A; transition: all 0.18s; }
        .btn-google:hover { background: #f5f5f5; transform: translateY(-1px); box-shadow: 0 8px 24px rgba(0,0,0,0.25); }
        .btn-google:disabled { opacity: 0.6; cursor: not-allowed; transform: none; }
        .divider { display: flex; align-items: center; gap: 14px; margin: 22px 0; }
        .div-line { flex: 1; height: 1px; background: rgba(255,255,255,0.07); }
        .div-text { font-size: 11.5px; color: rgba(255,255,255,0.2); }
        .footer { margin-top: 28px; font-size: 11px; color: rgba(255,255,255,0.18); text-align: center; line-height: 1.7; }
        .footer a { color: rgba(201,169,110,0.6); text-decoration: none; }
        .spinner { width: 16px; height: 16px; border-radius: 50%; border: 2px solid rgba(0,0,0,0.2); border-top-color: #4285F4; animation: spin 0.7s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
      <div className="page">
        <div className="card">
          <div className="logo">Roavana<em>.Kalender</em></div>
          <div className="tag">Buchungsmanagement</div>
          <h1>Willkommen zurück</h1>
          <p className="sub">Melde dich an und verwalte deine Buchungen plattformübergreifend.</p>
          <button className="btn-google" onClick={handleGoogle} disabled={loading}>
            {loading ? <span className="spinner" /> : (
              <svg width="18" height="18" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
            )}
            Mit Google anmelden
          </button>
          <div className="divider"><div className="div-line"/><span className="div-text">Sicher & verschlüsselt</span><div className="div-line"/></div>
          <div className="footer">
            Mit der Anmeldung stimmst du unseren <a href="https://roavana.de/agb/">AGB</a> und der <a href="https://roavana.de/datenschutz/">Datenschutzerklärung</a> zu.<br/><br/>
            © 2026 Roavana Travel GbR · Pirna
          </div>
        </div>
      </div>
    </>
  );
}
