import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

async function expectNoSeriousA11yIssues(page: Page) {
  const result = await new AxeBuilder({ page }).analyze();
  const serious = result.violations.filter((violation) => ["serious", "critical"].includes(violation.impact || ""));
  expect(serious.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.length,
    examples: violation.nodes.slice(0, 6).map((node) => ({ target: node.target, summary: node.failureSummary })),
  }))).toEqual([]);
}

test("桌面首页、导航和无障碍门禁", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await expect(page.locator("h1").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "模型矩阵" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "基准榜单" }).first()).toBeVisible();
  await expectNoSeriousA11yIssues(page);
  await page.screenshot({ path: "shots/e2e/home-desktop.png", fullPage: true });
  expect(errors).toEqual([]);
});

test("助手 A/B 选择、隐私提示与刷新后记忆", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await page.getByRole("button", { name: /打开站内助手/ }).click();
  const selector = page.getByLabel("助手线路");
  await expect(selector.locator("option")).toHaveCount(2);
  await expect(selector.locator('option[value="primary"]')).toBeEnabled();
  await expect(selector.locator('option[value="secondary"]')).toBeEnabled();
  await selector.selectOption("secondary");
  await expect(selector).toHaveValue("secondary");
  await expect(page.getByText(/你发来的问题与最近对话会提交到所选模型服务商/)).toBeVisible();
  await page.screenshot({ path: "shots/e2e/assistant-ab.png", fullPage: true });

  await page.reload();
  await page.getByRole("button", { name: /打开站内助手/ }).click();
  await expect(page.getByLabel("助手线路")).toHaveValue("secondary");
  expect(errors).toEqual([]);
});

test("模型矩阵与榜单在移动端无页面级横向溢出", async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ["/models", "/leaderboard"]) {
    await page.goto(route);
    await expect(page.locator("h1").first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  }
  await page.goto("/models");
  await page.screenshot({ path: "shots/e2e/models-mobile.png", fullPage: true });
  await page.getByRole("button", { name: /打开站内助手/ }).click();
  await expect(page.getByLabel("助手线路")).toBeVisible();
  await page.screenshot({ path: "shots/e2e/assistant-mobile.png" });
  expect(errors).toEqual([]);
});

test("助手公开配置不泄露 Key，接口拒绝跨源与非法线路", async ({ request }) => {
  const providers = await request.get("/api/assistant");
  expect(providers.ok()).toBe(true);
  const body = await providers.json();
  expect(body.providers).toHaveLength(2);
  expect(body.providers.every((provider: Record<string, unknown>) => !("key" in provider) && provider.ready === true)).toBe(true);

  const crossOrigin = await request.post("/api/assistant", {
    headers: { origin: "https://evil.example" },
    data: { question: "test", provider: "primary" },
  });
  expect(crossOrigin.status()).toBe(403);

  const unknownProvider = await request.post("/api/assistant", {
    data: { question: "test", provider: "unknown" },
  });
  expect(unknownProvider.status()).toBe(400);

  const crossOriginRefresh = await request.post("/api/assistant/refresh", {
    headers: { origin: "https://evil.example" },
    data: {},
  });
  expect(crossOriginRefresh.status()).toBe(403);
});

test("缺失归档显示可恢复的 404 页面", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/archive/1900-01-01");
  await expect(page.getByRole("heading", { name: "这一页不存在。" })).toBeVisible();
  await expect(page.getByRole("link", { name: "回到今日日报" })).toBeVisible();
  await page.screenshot({ path: "shots/e2e/not-found.png" });
  expect(errors.filter((message) => !message.includes("404 (Not Found)"))).toEqual([]);
});
