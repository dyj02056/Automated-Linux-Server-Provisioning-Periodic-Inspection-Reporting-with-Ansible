import { describe, expect, it } from "vitest";
import { breakable } from "@/lib/ui";

describe("breakable", () => {
  it("구두점 뒤에 제로폭 공백을 넣어 키 중간 절단을 막는다", () => {
    expect(breakable("vfs.fs.size[/data,pused]")).toContain("\u200b");
    expect(breakable("vfs.fs.size[/data,pused]").replaceAll("\u200b", "")).toBe("vfs.fs.size[/data,pused]");
  });
  it("구두점이 없으면 그대로", () => {
    expect(breakable("backup")).toBe("backup");
  });
});
