import { describe, it, expect } from "vitest";
import { translationRequest } from "../src/main/translation-text.ts";
describe("release translation", () => {
  const req = translationRequest("### Added\n\n- Use `/jobs kill` and [docs](https://example.com)", "ru");
  it("keeps structure and code", () => {
    expect(req.restore('["Добавлено","Используйте ⟦0⟧ и [справку](⟦1⟧)"]')).toBe(
      "### Добавлено\n\n- Используйте `/jobs kill` и [справку](https://example.com)",
    );
  });
  it("rejects a partial response", () => {
    expect(() => req.restore('["Добавлено"]')).toThrow();
  });
  it("rejects lost code", () => {
    expect(() => req.restore('["Добавлено","Нет"]')).toThrow();
  });
  it("rejects injected destinations", () => {
    expect(() => req.restore('["[Click](https://invalid.test)","⟦0⟧ [docs](⟦1⟧)"]')).toThrow();
  });
  it("keeps fenced code local", () => {
    const r = translationRequest("### Fix\n```\nconsole.log(123)\n```", "zh-CN");
    expect(r.input).toBe('["Fix"]');
    expect(r.restore('["修复"]')).toContain("console.log(123)");
  });
});
