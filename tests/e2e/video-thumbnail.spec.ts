import { expect, test, type Page } from "@playwright/test";
import { mockApi } from "./fixtures";

const VIDEO_ID = "11111111-2222-4333-8444-000000000001";
const THUMB_ID = "11111111-2222-4333-8444-000000000002";

// Um vídeo verdadeiro de 2 segundos, feito no próprio browser (WebM).
async function makeVideo(page: Page): Promise<Buffer> {
  await page.goto("/");
  const b64 = await page.evaluate(async () => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 320, height: 180 });
    const ctx = canvas.getContext("2d")!;
    const rec = new MediaRecorder(canvas.captureStream(25), { mimeType: "video/webm" });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.start();
    const start = performance.now();
    await new Promise<void>((done) => {
      const draw = () => {
        ctx.fillStyle = "#7b1fd6";
        ctx.fillRect(0, 0, 320, 180);
        ctx.fillStyle = "#fff";
        ctx.fillText(String(Math.round(performance.now() - start)), 20, 90);
        if (performance.now() - start < 2000) requestAnimationFrame(draw); else done();
      };
      draw();
    });
    rec.stop();
    await new Promise((r) => (rec.onstop = r));
    const buf = await new Blob(chunks, { type: "video/webm" }).arrayBuffer();
    return btoa(String.fromCharCode(...new Uint8Array(buf)));
  });
  return Buffer.from(b64, "base64");
}

test("ao enviar um vídeo no painel, a miniatura é criada a partir dele", async ({ page }) => {
  const video = await makeVideo(page);
  const starts: { kind: string; size: number }[] = [];
  await mockApi(page);
  await page.route("**/api/auth/me", (r) => r.fulfill({ json: { id: "1", username: "ana", role: "admin" } }));
  await page.route(`**/objects/uploads/${VIDEO_ID}`, (r) => r.fulfill({ contentType: "video/webm", body: video }));
  await page.route("**/api/media/uploads", (r) => {
    const body = r.request().postDataJSON();
    starts.push(body);
    const id = starts.length === 1 ? VIDEO_ID : THUMB_ID;
    return r.fulfill({ status: 201, json: { id, partSize: 4194304, parts: 1 } });
  });
  await page.route("**/api/media/uploads/*/parts/0", (r) => r.fulfill({ status: 204 }));
  await page.route("**/api/media/uploads/*/complete", (r) => {
    const id = r.request().url().split("/").at(-2);
    return r.fulfill({ json: { path: `/objects/uploads/${id}` } });
  });
  await page.route("**/api/objects/normalize-path", (r) => r.fulfill({ json: { objectPath: r.request().postDataJSON().uploadURL } }));

  await page.goto("/admin/galeria");
  await page.getByTestId("button-create-gallery").click();
  await page.locator("[data-testid='select-type'], [role='combobox']").first().click();
  await page.getByRole("option", { name: /Vídeo/i }).click();
  await page.locator('[data-testid="button-upload-file"]').first().click();
  await page.getByTestId("input-upload-file").setInputFiles({ name: "ensaio.webm", mimeType: "video/webm", buffer: video });

  await expect.poll(() => starts.map((s) => s.kind)).toEqual(["video", "image"]);
  await expect(page.getByTestId("input-thumbnail")).toHaveValue(`/objects/uploads/${THUMB_ID}`);
});

test("na galeria, um vídeo sem miniatura mostra uma imagem do início, não um quadrado preto", async ({ page }) => {
  await mockApi(page, { "/api/gallery": [{ id: "v1", type: "video", url: `/objects/uploads/${VIDEO_ID}`, thumbnail: null, caption: null }] });
  await page.goto("/galeria");
  await page.getByTestId("button-tab-videos").click();
  const frame = page.getByTestId("video-frame-v1");
  await expect(frame).toHaveAttribute("preload", "metadata");
  await expect(frame).toHaveAttribute("src", `/objects/uploads/${VIDEO_ID}#t=1`);
});

test("um vídeo enviado no painel é convertido para MP4 com o índice no início", async ({ page }) => {
  test.setTimeout(90000);
  const video = await makeVideo(page);
  let firstPart: Buffer | null = null;
  const starts: { kind: string; size: number }[] = [];
  await mockApi(page);
  await page.route("**/api/auth/me", (r) => r.fulfill({ json: { id: "1", username: "ana", role: "admin" } }));
  await page.route("**/api/media/uploads", (r) => {
    starts.push(r.request().postDataJSON());
    return r.fulfill({ status: 201, json: { id: starts.length === 1 ? VIDEO_ID : THUMB_ID, partSize: 4194304, parts: 1 } });
  });
  await page.route("**/api/media/uploads/*/parts/0", (r) => {
    if (r.request().url().includes(VIDEO_ID)) firstPart = r.request().postDataBuffer();
    return r.fulfill({ status: 204 });
  });
  await page.route("**/api/media/uploads/*/complete", (r) => r.fulfill({ json: { path: `/objects/uploads/${r.request().url().split("/").at(-2)}` } }));
  await page.route("**/api/objects/normalize-path", (r) => r.fulfill({ json: { objectPath: r.request().postDataJSON().uploadURL } }));
  await page.route(`**/objects/uploads/${VIDEO_ID}`, (r) => r.fulfill({ contentType: "video/mp4", body: firstPart ?? Buffer.alloc(0) }));

  await page.goto("/admin/galeria");
  await page.getByTestId("button-create-gallery").click();
  await page.getByTestId("select-type").click();
  await page.getByRole("option", { name: /Vídeo/i }).click();
  await page.locator('[data-testid="button-upload-file"]').first().click();
  await page.getByTestId("input-upload-file").setInputFiles({ name: "ensaio.webm", mimeType: "video/webm", buffer: video });

  await expect(page.getByTestId("upload-note")).toContainText("Vídeo preparado para a web", { timeout: 60000 });
  await expect.poll(() => firstPart !== null, { timeout: 30000 }).toBe(true);
  // MP4 com "moov" (o índice) logo no início, antes dos dados ("mdat").
  const head = firstPart!.toString("latin1");
  expect(head.slice(4, 8)).toBe("ftyp");
  expect(head.indexOf("moov")).toBeGreaterThan(0);
  expect(head.indexOf("moov")).toBeLessThan(head.indexOf("mdat"));
  expect(starts[0].kind).toBe("video");
});
