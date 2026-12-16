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
      </header>
      <InspectionsView runs={runs} />
    </>
  );
}
