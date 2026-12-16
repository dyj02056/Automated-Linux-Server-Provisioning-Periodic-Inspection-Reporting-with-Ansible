import { STATUS_LABEL } from "@/lib/aggregate";
import type { Status } from "@/lib/types";

const GLYPH: Record<Status, string> = { OK: "●", WARN: "▲", CRIT: "◆" };

/** 색에만 의존하지 않도록 글리프+텍스트를 함께 표시한다. */
export function StatusChip({ status, label }: { status: Status; label?: string }) {
  return (
    <span className={`chip chip-${status}`}>
      <span aria-hidden="true">{GLYPH[status]}</span>
      {label ?? STATUS_LABEL[status]}
    </span>
  );
}
