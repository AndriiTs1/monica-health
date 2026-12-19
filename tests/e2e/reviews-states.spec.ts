import {
  test,
  expect,
  type APIRequestContext,
  type Locator,
  type Page,
} from "@playwright/test";

// Runs only in the reviews-* projects (see playwright.config.ts), against a
// dev server whose Supabase URL is the local mock in
// tests/e2e/support/mock-supabase-server.mjs. No real database is touched.

const MOCK = "http://127.0.0.1:54329";

type MockScenario = "empty" | "success" | "error" | "hold";

type MockState = {
  scenario: MockScenario;
  reads: Record<string, string>[];
  writes: number;
  held: number;
  aborted: number;
};

const LOADING = "Caricamento delle recensioni…";
const EMPTY = "Sii tra i primi a lasciare una recensione.";
const UNAVAILABLE = "Le recensioni sono temporaneamente non disponibili.";
const SUCCESS_HEADING = "Cosa dicono i pazienti";
const SECTION_NAME = "Recensioni";

async function mockReset(request: APIRequestContext, scenario: MockScenario) {
  const response = await request.post(`${MOCK}/__mock/reset`, {
    data: { scenario },
  });
  expect(response.ok()).toBe(true);
}

async function mockState(request: APIRequestContext): Promise<MockState> {
  const response = await request.get(`${MOCK}/__mock/state`);
  expect(response.ok()).toBe(true);
  return response.json();
}

async function mockRelease(request: APIRequestContext) {
  const response = await request.post(`${MOCK}/__mock/release`);
  expect(response.ok()).toBe(true);
  expect((await response.json()).released).toBe(1);
}

async function noOverflow(page: Page) {
  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth -
    document.documentElement.clientWidth
  );
  expect(overflow, "Horizontal page overflow").toBeLessThanOrEqual(1);
}

async function insideViewport(locator: Locator, width: number) {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  if (!box) throw new Error("Missing bounding box");
  expect(box.x).toBeGreaterThanOrEqual(-1);
  expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
}

// Records every id present more than once and every aria-labelledby /
// aria-describedby reference that does not resolve to exactly one element,
// including the window in which React keeps both the Suspense fallback and
// the hidden, already-streamed content in the DOM before swapping them.
// MutationObserver sees DOM states at its batched callbacks (plus the final
// check below), not every intermediate state, so this is strong evidence
// rather than an absolute guarantee.
async function auditIds(page: Page) {
  await page.addInitScript(() => {
    const audit = {
      duplicates: [] as string[],
      brokenRefs: [] as string[],
      maxSections: 0,
    };
    (window as unknown as { __idAudit: typeof audit }).__idAudit = audit;

    const check = () => {
      const counts = new Map<string, number>();
      for (const element of document.querySelectorAll("[id]")) {
        counts.set(element.id, (counts.get(element.id) ?? 0) + 1);
      }
      for (const [id, count] of counts) {
        if (count > 1 && !audit.duplicates.includes(id)) {
          audit.duplicates.push(id);
        }
      }
      for (const attribute of ["aria-labelledby", "aria-describedby"]) {
        for (const element of document.querySelectorAll(`[${attribute}]`)) {
          for (const ref of element.getAttribute(attribute)!.split(/\s+/)) {
            const entry = `${attribute}=${ref}`;
            if (
              ref &&
              counts.get(ref) !== 1 &&
              !audit.brokenRefs.includes(entry)
            ) {
              audit.brokenRefs.push(entry);
            }
          }
        }
      }
      audit.maxSections = Math.max(
        audit.maxSections,
        counts.get("recensioni") ?? 0,
      );
    };

    new MutationObserver(check).observe(document, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["id", "aria-labelledby", "aria-describedby"],
    });
    (window as unknown as { __idCheck: () => void }).__idCheck = check;
  });
}

async function expectNoDuplicateIds(page: Page) {
  const audit = await page.evaluate(() => {
    const scope = window as unknown as {
      __idCheck: () => void;
      __idAudit: {
        duplicates: string[];
        brokenRefs: string[];
        maxSections: number;
      };
    };
    scope.__idCheck();
    return scope.__idAudit;
  });
  expect(audit.duplicates, "Ids ever duplicated in the DOM").toEqual([]);
  expect(audit.brokenRefs, "ARIA id references ever unresolved").toEqual([]);
  expect(audit.maxSections, "Max simultaneous #recensioni").toBe(1);
}

function expectPublishedQuery(state: MockState) {
  expect(state.reads.length).toBeGreaterThanOrEqual(1);
  for (const query of state.reads) {
    expect(query.status).toBe("eq.published");
    expect(query.order).toBe("published_at.desc");
    expect(query.limit).toBe("60");
    expect(query.select).toBe("id,author_name,rating,content,published_at");
  }
}

function reviewsSection(page: Page) {
  return page.locator("#recensioni");
}

async function expectSectionName(section: Locator) {
  await expect(section).toHaveAccessibleName(SECTION_NAME);
  await expect(section).toHaveAttribute("aria-label", SECTION_NAME);
  await expect(section).not.toHaveAttribute("aria-labelledby");
}

function reviewButton(page: Page) {
  return reviewsSection(page).getByRole("button", {
    name: "Lascia una recensione",
    exact: true,
  });
}

test.beforeEach(async ({ page }) => {
  // Second safety net next to the mock's own write rejection: the browser
  // must never send a write to any Supabase REST endpoint.
  await page.route("**/rest/v1/**", async (route) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(route.request().method())) {
      await route.abort();
    } else {
      await route.continue();
    }
  });
  await auditIds(page);
});

test.afterEach(async ({ request }) => {
  const state = await mockState(request);
  expect(state.writes, "Writes received by mock Supabase").toBe(0);
});

test("Reviews loading state then success without duplicate ids", async ({
  page,
  request,
}) => {
  const width = page.viewportSize()!.width;
  await mockReset(request, "hold");

  await page.goto("/", { waitUntil: "commit" });

  const section = reviewsSection(page);
  const status = section.getByRole("status");

  await expect(status).toHaveText(LOADING);
  await expect(reviewButton(page)).toBeDisabled();
  await expect(section).toHaveCount(1);
  await expectSectionName(section);
  await expect(page.locator("#recensioni-heading")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Everything outside the reviews boundary is already rendered while the
  // review query is still pending.
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator("#faq")).toBeVisible();
  await expect(page.locator("footer")).toBeVisible();

  await expect.poll(async () => (await mockState(request)).held).toBe(1);
  await mockRelease(request);

  await expect(
    section.getByRole("heading", { level: 2, name: SUCCESS_HEADING }),
  ).toBeVisible();
  await expectSectionName(section);
  await expect(status).toHaveCount(0);
  await expect(reviewButton(page)).toBeEnabled();
  await expect(section).toHaveCount(1);

  await page.waitForLoadState("load");
  await insideViewport(section, width);
  await noOverflow(page);
  await expectNoDuplicateIds(page);
  expectPublishedQuery(await mockState(request));
});

test("Reviews empty state", async ({ page, request }) => {
  const width = page.viewportSize()!.width;
  await mockReset(request, "empty");

  await page.goto("/");

  const region = reviewsSection(page);

  await expect(region.getByText(EMPTY, { exact: true })).toBeVisible();
  await expectSectionName(region);
  await expect(reviewButton(page)).toBeEnabled();
  await expect(page.getByText(LOADING)).toHaveCount(0);

  await insideViewport(region, width);
  await noOverflow(page);
  await expectNoDuplicateIds(page);
  expectPublishedQuery(await mockState(request));
});

test("Reviews unavailable state on query error", async ({ page, request }) => {
  const width = page.viewportSize()!.width;
  await mockReset(request, "error");

  await page.goto("/");

  const region = reviewsSection(page);

  await expect(region.getByText(UNAVAILABLE, { exact: true })).toBeVisible();
  await expectSectionName(region);
  await expect(reviewButton(page)).toBeEnabled();

  await insideViewport(region, width);
  await noOverflow(page);
  await expectNoDuplicateIds(page);
  expectPublishedQuery(await mockState(request));
});

test("Reviews unavailable state on timeout keeps placeholder size", async ({
  page,
  request,
}) => {
  await mockReset(request, "hold");

  await page.goto("/", { waitUntil: "commit" });

  const section = reviewsSection(page);

  await expect(section.getByRole("status")).toHaveText(LOADING);
  await expect(reviewButton(page)).toBeDisabled();
  await expectSectionName(section);
  await page.evaluate(() => document.fonts.ready);
  const loadingBox = await section.boundingBox();

  // Never released: the app's own 2000 ms abort must end the request.
  await expect
    .poll(async () => (await mockState(request)).aborted, { timeout: 15000 })
    .toBe(1);

  await expect(section.getByText(UNAVAILABLE, { exact: true })).toBeVisible();
  await expectSectionName(section);
  await expect(reviewButton(page)).toBeEnabled();

  const settledBox = await section.boundingBox();
  if (!loadingBox || !settledBox) throw new Error("Missing bounding box");
  expect(Math.abs(settledBox.height - loadingBox.height)).toBeLessThanOrEqual(1);

  await noOverflow(page);
  await expectNoDuplicateIds(page);
});

test("Reviews success state", async ({ page, request }) => {
  const width = page.viewportSize()!.width;
  await mockReset(request, "success");

  await page.goto("/");

  const region = reviewsSection(page);

  await expect(
    region.getByRole("heading", { level: 2, name: SUCCESS_HEADING }),
  ).toBeVisible();
  await expectSectionName(region);
  // The carousel keeps its own heading-labelled region.
  await expect(page.locator("#recensioni-heading")).toHaveCount(1);
  await expect(
    region.getByRole("region", { name: SUCCESS_HEADING, exact: true }),
  ).toBeVisible();
  await expect(region.locator("[data-review-card]")).toHaveCount(3);
  await expect(reviewButton(page)).toBeEnabled();

  await insideViewport(region, width);
  await noOverflow(page);
  await expectNoDuplicateIds(page);
  expectPublishedQuery(await mockState(request));
});

test("Review form after loading keeps values and validates", async ({
  page,
  request,
}) => {
  const width = page.viewportSize()!.width;
  await mockReset(request, "hold");

  await page.goto("/", { waitUntil: "commit" });

  // The placeholder trigger cannot open anything while loading.
  await expect(reviewButton(page)).toBeDisabled();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await expect.poll(async () => (await mockState(request)).held).toBe(1);
  await mockRelease(request);
  await page.waitForLoadState("load");

  const button = reviewButton(page);
  await expect(button).toBeEnabled();
  await button.click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await insideViewport(dialog, width);

  const nameInput = dialog.getByLabel("Nome", { exact: true });
  const contentInput = dialog.getByLabel("Recensione", { exact: true });

  await nameInput.fill("Test locale");
  // The radio is visually hidden; visitors tap its star label.
  await dialog.locator("fieldset label").filter({
    has: page.getByLabel("4 stelle", { exact: true }),
  }).click();
  await contentInput.fill("Test locale senza invio.");

  await expect(nameInput).toHaveValue("Test locale");
  await expect(contentInput).toHaveValue("Test locale senza invio.");
  await expect(dialog.getByLabel("4 stelle", { exact: true })).toBeChecked();

  // Existing validation: missing consent blocks the submit locally.
  await dialog.getByRole("button", { name: "Invia recensione" }).click();
  await expect(
    dialog.getByText("Controlla i campi evidenziati e riprova."),
  ).toBeVisible();
  await expect(
    dialog.getByText("Devi accettare la pubblicazione per inviare la recensione."),
  ).toBeVisible();
  await expect(
    dialog.getByLabel(
      "Acconsento alla pubblicazione di questa recensione sul sito.",
    ),
  ).toBeFocused();

  // Typed values survive the failed validation.
  await expect(nameInput).toHaveValue("Test locale");
  await expect(contentInput).toHaveValue("Test locale senza invio.");

  await dialog.getByRole("button", { name: "Chiudi", exact: true }).click();
  await expect(dialog).toBeHidden();

  await noOverflow(page);
  await expectNoDuplicateIds(page);
});
