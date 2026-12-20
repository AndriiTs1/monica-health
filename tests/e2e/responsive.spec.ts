import { test, expect, type Locator, type Page } from "@playwright/test";

async function bounds(locator: Locator) {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  if (!box) throw new Error("Missing bounding box");
  return box;
}

async function noOverflow(page: Page) {
  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth -
    document.documentElement.clientWidth
  );
  expect(overflow, "Horizontal page overflow").toBeLessThanOrEqual(1);
}

async function insideViewport(locator: Locator, width: number) {
  const box = await bounds(locator);
  expect(box.x).toBeGreaterThanOrEqual(-1);
  expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
}

test.beforeEach(async ({ page }) => {
  const response = await page.goto("/", {
    waitUntil: "domcontentloaded",
  });

  expect(response?.status()).toBe(200);

  await expect(page.locator("h1")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
});

test("Page layout and horizontal overflow", async ({ page }) => {
  const width = page.viewportSize()!.width;

  await expect(page.locator("header")).toBeVisible();
  await expect(page.locator("footer")).toBeVisible();

  for (const id of [
    "servizi",
    "come-funziona",
    "faq",
    "recensioni",
  ]) {
    await insideViewport(page.locator(`#${id}`), width);
  }

  await insideViewport(page.locator("h1"), width);
  await noOverflow(page);
});

test("Responsive header and navigation", async ({ page }) => {
  const width = page.viewportSize()!.width;
  const header = page.locator("header");
  const logo = header.getByRole("link", {
    name: /Monica Ceruolo/,
  });

  const desktopNav = header.getByRole("navigation", {
    name: "Navigazione principale",
    includeHidden: true,
  });

  const logoBox = await bounds(logo);

  if (width >= 1024) {
    await expect(desktopNav).toBeVisible();

    const navBox = await bounds(desktopNav);
    const whatsapp = await bounds(
      header.getByRole("link", { name: "WhatsApp" })
    );

    expect(logoBox.x + logoBox.width).toBeLessThanOrEqual(navBox.x + 1);
    expect(navBox.x + navBox.width).toBeLessThanOrEqual(whatsapp.x + 1);

    await insideViewport(desktopNav, width);
  } else {
    await expect(desktopNav).toBeHidden();

    const trigger = header.getByRole("button", {
      name: "Apri menu",
    });

    const triggerBox = await bounds(trigger);

    expect(triggerBox.width).toBeGreaterThanOrEqual(44);
    expect(triggerBox.height).toBeGreaterThanOrEqual(44);
    expect(logoBox.x + logoBox.width).toBeLessThanOrEqual(triggerBox.x + 1);

    await trigger.click();

    const mobileNav = header.getByRole("navigation", {
      name: "Navigazione mobile",
    });

    await expect(mobileNav).toBeVisible();
    await expect(mobileNav.getByRole("link")).toHaveCount(3);

    await noOverflow(page);

    await page.keyboard.press("Escape");

    await expect(mobileNav).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.click();
    await mobileNav.getByRole("link", {
      name: "Servizi",
      exact: true,
    }).click();

    await expect(mobileNav).toBeHidden();
    await expect(page).toHaveURL(/#servizi$/);
  }

  await noOverflow(page);
});

test("Footer icons never overlap text", async ({ page }) => {
  const footer = page.locator("footer");
  const width = page.viewportSize()!.width;

  const phone = footer.locator('a[href^="tel:"]');
  const email = footer.locator('a[href^="mailto:"]');

  const location = footer.locator("p").filter({
    hasText: "Assistenza a domicilio nel Luganese.",
  });

  const shield = footer.locator("p").filter({
    hasText: "Riconosciuta dalle casse malati",
  });

  const rows = [phone, email, location];

  if (width >= 1024) {
    await expect(shield).toBeVisible();
    rows.push(shield);
  } else {
    await expect(shield).toBeHidden();
  }

  const positions: number[] = [];
  const verticalCenters: number[] = [];
  const centers: number[] = [];
  const gaps: number[] = [];

  for (const row of rows) {
    const badge = row.locator('span[aria-hidden="true"]');
    const badgeBox = await bounds(badge);
    const iconBox = await bounds(badge.locator("svg"));

    expect(badgeBox.width).toBeCloseTo(36, 0);
    expect(badgeBox.height).toBeCloseTo(36, 0);
    expect(iconBox.width).toBeCloseTo(20, 0);
    expect(iconBox.height).toBeCloseTo(20, 0);

    expect(iconBox.x - badgeBox.x).toBeCloseTo(8, 0);
    expect(iconBox.y - badgeBox.y).toBeCloseTo(8, 0);

    positions.push(badgeBox.x);
    verticalCenters.push(badgeBox.y + badgeBox.height / 2);

    const textBox = await row.evaluate((element) => {
      const walker = document.createTreeWalker(
        element, NodeFilter.SHOW_TEXT
      );

      const rects: DOMRect[] = [];
      let node: Node | null;

      while ((node = walker.nextNode())) {
        if (!node.textContent?.trim()) continue;
        if (node.parentElement?.closest('[aria-hidden="true"]')) continue;

        const range = document.createRange();
        range.selectNodeContents(node);
        rects.push(...Array.from(range.getClientRects()));
      }

      if (!rects.length) throw new Error("Missing footer text");

      return {
        left: Math.min(...rects.map((r) => r.left)),
        right: Math.max(...rects.map((r) => r.right)),
      };
    });

    const gap = textBox.left - (badgeBox.x + badgeBox.width);
    gaps.push(gap);
    centers.push((textBox.left + textBox.right) / 2);

    expect(gap, "Badge/text clearance").toBeGreaterThanOrEqual(11);
    expect(textBox.left).toBeGreaterThanOrEqual(0);
    expect(textBox.right).toBeLessThanOrEqual(width + 1);

    await insideViewport(badge, width);
    await insideViewport(row, width);
  }

  expect(Math.abs(positions[0] - positions[1]))
    .toBeLessThanOrEqual(1);

  if (width >= 1024) {
    expect(Math.abs(positions[2] - positions[3]))
      .toBeLessThanOrEqual(1);

    for (const gap of gaps.slice(0, 3)) {
      expect(gap).toBeCloseTo(12, 0);
    }
  } else {
    expect(Math.abs(positions[0] - positions[2]))
      .toBeLessThanOrEqual(1);

    const phoneEmailGap = verticalCenters[1] - verticalCenters[0];
    const emailLocationGap = verticalCenters[2] - verticalCenters[1];

    console.log(
      `Footer ${width}px: vertical gaps ` +
      `${phoneEmailGap.toFixed(2)} / ${emailLocationGap.toFixed(2)}px`
    );

    expect(Math.abs(phoneEmailGap - 64))
      .toBeLessThanOrEqual(1);

    expect(Math.abs(emailLocationGap - 64))
      .toBeLessThanOrEqual(1);

    for (const center of centers) {
      expect(Math.abs(center - width / 2))
        .toBeLessThanOrEqual(2);
    }
  }

  await noOverflow(page);
});

test("Hero image and contact actions", async ({ page }) => {
  const width = page.viewportSize()!.width;

  const photo = page.getByRole("img", {
    name: "Monica Ceruolo, infermiera indipendente",
  });

  await insideViewport(photo, width);

  await expect.poll(() =>
    photo.evaluate((img: HTMLImageElement) =>
      img.complete && img.naturalWidth > 0
    )
  ).toBe(true);

  const call = page.getByRole("link", {
    name: "Chiama Monica",
    exact: true,
  });

  const email = page.getByRole("link", {
    name: "Scrivi un’email",
    exact: true,
  });

  for (const action of [call, email]) {
    const box = await bounds(action);
    expect(box.height).toBeGreaterThanOrEqual(44);
    await insideViewport(action, width);
  }

  await noOverflow(page);
});

test("FAQ opens and closes", async ({ page }) => {
  const item = page.locator("#faq details").first();

  await expect(item).toBeVisible();

  const summary = item.locator("summary");

  await summary.click();
  await expect(item).toHaveAttribute("open", "");

  await noOverflow(page);

  await summary.click();
  await expect(item).not.toHaveAttribute("open", "");
});

test("Review dialog and safe local validation", async ({ page }) => {
  let writes = 0;

  await page.route("**/rest/v1/reviews*", async (route) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(route.request().method())) {
      writes++;
      await route.abort();
    } else {
      await route.continue();
    }
  });

  const reviewButton = page.getByRole("button", {
    name: "Lascia una recensione",
    exact: true,
  });

  await expect(reviewButton).toBeEnabled();
  await reviewButton.click();

  const dialog = page.getByRole("dialog");

  await expect(dialog).toBeVisible();
  await insideViewport(dialog, page.viewportSize()!.width);

  const nameInput = dialog.getByLabel("Nome", { exact: true });
  const contentInput = dialog.getByLabel("Recensione", { exact: true });

  await nameInput.fill("Test locale");
  await contentInput.fill("Test locale senza invio.");

  await expect(nameInput).toHaveValue("Test locale");
  await expect(contentInput).toHaveValue("Test locale senza invio.");

  await expect(dialog).toBeVisible();

  await nameInput.clear();
  await contentInput.clear();

  await dialog.getByRole("button", {
    name: "Invia recensione",
  }).click();

  await expect(dialog.getByText(
    "Controlla i campi evidenziati e riprova."
  )).toBeVisible();

  await expect(dialog.getByLabel("Nome", {
    exact: true,
  })).toBeFocused();

  expect(writes).toBe(0);

  await dialog.getByRole("button", {
    name: "Chiudi",
    exact: true,
  }).click();

  await expect(dialog).toBeHidden();
  await noOverflow(page);
});

test("Review dialog touch targets", async ({ page }) => {
  const reviewButton = page.getByRole("button", {
    name: "Lascia una recensione",
    exact: true,
  });

  await expect(reviewButton).toBeEnabled();
  await reviewButton.click();

  const dialog = page.getByRole("dialog");

  const close = await bounds(dialog.getByRole("button", {
    name: "Chiudi",
    exact: true,
  }));

  expect.soft(close.width, "Close button width").toBeGreaterThanOrEqual(44);
  expect.soft(close.height, "Close button height").toBeGreaterThanOrEqual(44);

  const stars = dialog.locator("fieldset label");

  await expect(stars).toHaveCount(5);

  for (const star of await stars.all()) {
    const box = await bounds(star);
    expect.soft(box.width, "Star touch width").toBeGreaterThanOrEqual(44);
    expect.soft(box.height, "Star touch height").toBeGreaterThanOrEqual(44);
  }

  const fieldset = await bounds(dialog.locator("fieldset"));
  const form = await bounds(dialog.locator("form"));
  const first = await bounds(stars.first());
  const last = await bounds(stars.last());

  const starsCenter = (first.x + last.x + last.width) / 2;
  const fieldsetCenter = fieldset.x + fieldset.width / 2;
  const formCenter = form.x + form.width / 2;

  expect(
    Math.abs(starsCenter - fieldsetCenter),
    "Rating centered within fieldset",
  ).toBeLessThanOrEqual(1);

  expect(
    Math.abs(starsCenter - formCenter),
    "Rating centered within form",
  ).toBeLessThanOrEqual(1);

  expect(first.x).toBeGreaterThanOrEqual(form.x - 1);
  expect(last.x + last.width).toBeLessThanOrEqual(
    form.x + form.width + 1,
  );

  for (let i = 1; i < 5; i++) {
    const previous = await bounds(stars.nth(i - 1));
    const current = await bounds(stars.nth(i));

    expect(
      Math.abs(current.x - previous.x - previous.width - 4),
      "Consistent star spacing",
    ).toBeLessThanOrEqual(1);

    expect(
      Math.abs(current.y - first.y),
      "Stars aligned horizontally",
    ).toBeLessThanOrEqual(1);
  }

  await noOverflow(page);
});

test("Full page screenshot", async ({ page }, testInfo) => {
  await page.screenshot({
    path: testInfo.outputPath("full-page.png"),
    fullPage: true,
    animations: "disabled",
  });
});
