import { InspectionsView } from "@/components/InspectionsView";
import { loadInspections } from "@/lib/data";

export const metadata = { title: "점검 결과 — Watchtek Ops Console" };

export default function InspectionsPage() {
  const runs = loadInspections();
  return (
    <>
      <header className="page-h">
        <p className="eyebrow mono">INSPECTIONS</p>
        <h1>주기 점검 결과</h1>
        <p className="sample-note">
          ⚠ 표시 데이터는 <strong>샘플 데이터</strong>입니다. 랩 실행 결과로 교체하면 실측이 됩니다.{" "}
          <a href="/sample-report.html" target="_blank" rel="noopener noreferrer">
            점검 스크립트가 만든 HTML 리포트 샘플 열기 ↗
          </a>
        </p>
      </header>
      <InspectionsView runs={runs} />
    </>
  );
}
