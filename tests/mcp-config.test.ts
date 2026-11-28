// Дія з postmortem docs/incidents/2026-11-27-prod-schema-drift.md: агент через Supabase MCP з правом запису створив
// таблиці в прод-базі поза CI. Кожен конфіг MCP цього репо підключає Supabase лише з read_only=true, а прод-ref —
// лише в режимі читання. Запис у прод-базу — тільки міграцією через CI (db-deploy).
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const PROD_REF = "tyxyvgilaoykzftynvtm";

const configs = readdirSync(".")
  .filter((f) => /^\.mcp(\..+)?\.json$/.test(f))
  .map((file) => ({ file, servers: JSON.parse(readFileSync(file, "utf8")).mcpServers ?? {} }));

const supabaseUrls = configs.flatMap(({ file, servers }) =>
  Object.values(servers as Record<string, { url?: string }>)
    .map((s) => s.url ?? "")
    .filter((url) => url.startsWith("https://mcp.supabase.com/"))
    .map((url) => ({ file, url })),
);

describe("конфіги MCP: Supabase лише читає", () => {
  it("у репо є конфіги MCP із Supabase (тест не порожній)", () => {
    expect(supabaseUrls.length).toBeGreaterThan(0);
  });

  it("кожне підключення Supabase — з project_ref і read_only=true", () => {
    for (const { file, url } of supabaseUrls) {
      const params = new URL(url).searchParams;
      expect(params.get("project_ref"), file).toBeTruthy();
      expect(params.get("read_only"), file).toBe("true");
    }
  });

  it("прод-ref ніде не підключено без read_only=true", () => {
    // Будь-який сервер (не лише mcp.supabase.com), чия адреса містить прод-ref.
    const writable = configs.flatMap(({ file, servers }) =>
      Object.values(servers as Record<string, { url?: string }>)
        .map(({ url = "" }) => url)
        .filter((url) => url.includes(PROD_REF) && new URL(url).searchParams.get("read_only") !== "true")
        .map((url) => `${file}: ${url}`),
    );
    expect(writable).toEqual([]);
  });
});
