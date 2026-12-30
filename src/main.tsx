import { Component, ReactNode, StrictMode } from "react";
import "./game/bombMigrate"; /* v88: مهاجرت دادهٔ حافظه به فضای‌نام برند تازه — باید اول‌ترین ایمپورت باشد */
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { recordError } from "./game/vault";
import { applyTuneDom } from "./lib/tune";

/* v81 استودیو به‌روزرسانی: تنظیم‌های ظاهری پنل مدیریت همان اول راه‌اندازی روی ریشه می‌نشیند */
applyTuneDom();

declare global {
  interface Window {
    __hokmMounted?: boolean;
    /* v54: سپر حافظهٔ مرورگر در index.html — true یعنی حافظهٔ دائمی مسدود بود و نسخهٔ حافظه‌ای نصب شد */
    __bombStorageVolatile?: boolean;
  }
}

/** Last line of defense: any render-time crash shows a readable screen, never a frozen page.
 *  v53: honest copy + version stamp + crash logged into the admin diagnostics ring
 *  + a safe-recovery button that clears club data when normal reload is not enough.
 *  v54: ریشه‌ای دیگر لازم نیست — سپر حافظهٔ index.html محیط‌های حافظه‌مسدود را پوشش می‌دهد؛
 *  اگر خطایی از نوع حافظه باشد راهنمای فارسی مشخص نمایش داده می‌شود. */
class BootBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    try {
      console.error("[bombclub] render crash:", error);
    } catch {
      /* noop */
    }
    try {
      recordError(error?.message || "کرش رندر ناشناخته", "page");
    } catch {
      /* noop */
    }
  }

  render() {
    if (this.state.error) {
      const msg = String(this.state.error?.message || this.state.error).slice(0, 300);
      return (
        <div
          style={{
            position: "fixed",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 14,
            background: "radial-gradient(120% 90% at 50% 108%, #2c1a0f 0%, #1c1009 45%, #0e0704 100%)",
            color: "#f6efe0",
            fontFamily: "Vazirmatn, Tahoma, sans-serif",
            direction: "rtl",
            textAlign: "center",
            padding: 24,
          }}
        >
          <div dir="ltr" style={{ fontFamily: "Lalezar, Tahoma, sans-serif", fontSize: 44, color: "#f3d27c", textShadow: "0 3px 0 #6b4c16" }}>
            BombClub
          </div>
          <div style={{ fontSize: 16, fontWeight: 700 }}>مشکلی در اجرای بازی پیش آمد</div>
          <div style={{ fontSize: 12, color: "#bfae8c", maxWidth: 460, direction: "ltr", wordBreak: "break-word" }}>
            {msg}
          </div>
          <div style={{ fontSize: 11.5, color: "#9d8f6f" }}>بمب کلاب · نسخهٔ ۱۰۲ — اگر تکرار شد از دکمهٔ بازیابی امن استفاده کنید</div>
          {/insecure|SecurityError|storage/i.test(msg) && (
            <div style={{ fontSize: 11.5, color: "#f3d27c", maxWidth: 460, lineHeight: 1.9 }}>
              حافظهٔ مرورگر توسط مرورگر مسدود شده است (حالت ناشناس، جلوگیری از ردیابی یا پیش‌نمایش داخل اپ). دکمهٔ بارگذاری دوباره را بزنید — بازی اکنون با سپر حافظهٔ نسخهٔ ۱۰۲ حتی در این حالت بالا می‌آید.
            </div>
          )}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center" }}>
            <button
              className="btn"
              onClick={() => {
                try {
                  localStorage.removeItem("hokm3d-last-mode");
                } catch {
                  /* noop */
                }
                location.reload();
              }}
            >
              بارگذاری دوباره
            </button>
            <button
              className="btn"
              style={{ background: "rgba(190,18,60,.25)", borderColor: "rgba(251,113,133,.5)" }}
              onClick={() => {
                try {
                  const doomed = Object.keys(localStorage).filter((k) => /^bombclub-|^hokm3d-/.test(k));
                  for (const k of doomed) localStorage.removeItem(k);
                } catch {
                  /* noop */
                }
                location.reload();
              }}
            >
              بازیابی امن داده‌ها
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Tell the inline boot-watchdog in index.html that React took over.
window.__hokmMounted = true;

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <BootBoundary>
        <App />
      </BootBoundary>
    </StrictMode>
  );
}
