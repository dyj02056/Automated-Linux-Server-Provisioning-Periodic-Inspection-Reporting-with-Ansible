import type { Metadata } from "next";
import "@fontsource-variable/noto-sans-kr";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { Nav } from "@/components/Nav";

export const metadata: Metadata = {
  title: "Watchtek Ops Console — 서버 점검·장애 RCA",
  description: "Rocky 9 서버 3대의 자동 구축·주기 점검 결과와 장애 10종 RCA 런북 대시보드",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <a href="#main" className="skip">본문으로 건너뛰기</a>
        <div className="shell">
          <header className="side">
            <div className="brand">
              <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
                <rect x="2" y="2" width="28" height="28" rx="7" fill="none" stroke="var(--accent)" strokeWidth="2" />
                <path d="M7 18 L12 18 L15 10 L19 23 L22 16 L25 16" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              </svg>
              <div>
                <strong>WATCHTEK</strong>
                <small className="mono">ops console</small>
              </div>
            </div>
            <Nav />
            <p className="side-foot mono">Ansible · Zabbix 7.0<br />Rocky 9 × 3</p>
          </header>
          <main id="main" tabIndex={-1}>{children}</main>
        </div>
      </body>
    </html>
  );
}
