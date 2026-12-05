import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
// @ts-expect-error script sem tipos
import { detectType, verifyMedia } from "../../scripts/verify-media.mjs";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
let dir: string, sql: string;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "media-"));
  sql = path.join(dir, "dump.sql");
  writeFileSync(sql, `COPY public.gallery (id, url) FROM stdin;\ng1\t/objects/uploads/${A}\ng2\t/objects/uploads/${B}\n\.\n`);
  writeFileSync(path.join(dir, `${A}.jpg`), Buffer.from([0xff, 0xd8, 0xff, 0xe0]));
});
afterEach(() => rmSync(dir, { recursive: true }));

it("indica o ficheiro em falta e o registo que o usa", async () => {
  const r = await verifyMedia(sql, dir);
  expect(r.found).toHaveLength(1);
  expect(r.errors).toEqual([`Em falta: ${B} (usado em public.gallery:g2)`]);
});

it("aceita a pasta completa", async () => {
  writeFileSync(path.join(dir, B), "dados");
  const r = await verifyMedia(sql, dir);
  expect(r.errors).toEqual([]);
  expect(r.found[0]).toMatchObject({ type: "image/jpeg", size: 4 });
});

it("não confunde HTML com imagem", () => {
  expect(detectType(Buffer.from("<html><script>"))).toBe("application/octet-stream");
});
