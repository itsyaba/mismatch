import type { ElementHandle, Frame, Page } from "playwright-core";

export type ConsentIntent = "accept" | "refuse";

export interface ConsentButton {
  handle: ElementHandle<Element>;
  label: string;
}

/** Buttons of widely used consent tools, tried before any text matching. */
const KNOWN_SELECTORS: Record<ConsentIntent, string[]> = {
  accept: [
    "#onetrust-accept-btn-handler",
    "#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll",
    "#CybotCookiebotDialogBodyButtonAccept",
    "#didomi-notice-agree-button",
    "#axeptio_btn_acceptAll",
    "#tarteaucitronPersonalize2",
    ".cmplz-btn.cmplz-accept",
    ".cky-btn.cky-btn-accept",
    ".iubenda-cs-accept-btn",
    ".klaro .cm-btn-success",
    ".osano-cm-accept-all",
    "#hs-eu-confirmation-button",
    "[data-cookiefirst-action='accept']",
    "#demo-accept",
  ],
  refuse: [
    "#onetrust-reject-all-handler",
    "#CybotCookiebotDialogBodyButtonDecline",
    "#didomi-notice-disagree-button",
    ".didomi-continue-without-agreeing",
    "#axeptio_btn_dismiss",
    "#tarteaucitronAllDenied2",
    ".cmplz-btn.cmplz-deny",
    ".cky-btn.cky-btn-reject",
    ".iubenda-cs-reject-btn",
    ".klaro .cm-btn-decline",
    ".osano-cm-denyAll",
    "#hs-eu-decline-button",
    "[data-cookiefirst-action='reject']",
    "#demo-refuse",
  ],
};

/** Lower-case button texts, English then French. */
const LABELS: Record<ConsentIntent, string[]> = {
  accept: [
    "accept all",
    "accept all cookies",
    "accept cookies",
    "accept",
    "allow all",
    "allow all cookies",
    "allow cookies",
    "i agree",
    "agree",
    "agree and close",
    "got it",
    "ok",
    "okay",
    "yes, i agree",
    "tout accepter",
    "accepter tout",
    "accepter",
    "accepter et fermer",
    "accepter les cookies",
    "j'accepte",
    "autoriser",
    "tout autoriser",
    "ok pour moi",
  ],
  refuse: [
    "reject all",
    "reject all cookies",
    "reject",
    "refuse all",
    "refuse",
    "decline all",
    "decline",
    "deny all",
    "deny",
    "only necessary",
    "necessary only",
    "use necessary cookies only",
    "only essential",
    "essential only",
    "reject non-essential",
    "continue without accepting",
    "no, thanks",
    "no thanks",
    "tout refuser",
    "refuser tout",
    "refuser",
    "refuser les cookies",
    "continuer sans accepter",
    "je refuse",
    "non merci",
    "interdire",
    "tout interdire",
  ],
};

/**
 * Runs inside the page. Walks the document including open shadow roots and returns
 * the first visible clickable element whose text is one of the labels.
 * Exact matches win over "starts with" matches; short labels such as "ok" only match exactly.
 */
function findByText(labels: string[]): Element | null {
  const candidates: Element[] = [];
  const walk = (root: Document | ShadowRoot) => {
    root
      .querySelectorAll("button, a, [role='button'], input[type='button'], input[type='submit']")
      .forEach((el) => candidates.push(el));
    root.querySelectorAll("*").forEach((el) => {
      if (el.shadowRoot) walk(el.shadowRoot);
    });
  };
  walk(document);

  const textOf = (el: Element): string => {
    const raw = el instanceof HTMLInputElement ? el.value : (el as HTMLElement).innerText || el.textContent || "";
    return raw
      .replace(/[‘’]/g, "'")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  };
  const visible = (el: Element): boolean => {
    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return false;
    const style = getComputedStyle(el);
    return style.visibility !== "hidden" && style.display !== "none" && style.opacity !== "0";
  };

  const usable = candidates.filter(visible).map((el) => ({ el, text: textOf(el) }));
  for (const label of labels) {
    const exact = usable.find((c) => c.text === label);
    if (exact) return exact.el;
  }
  for (const label of labels) {
    if (label.length < 6) continue;
    // The label must be followed by a space or punctuation, so "reject" does not match "rejected ideas".
    const starts = usable.find(
      (c) => c.text.length <= 40 && c.text.startsWith(label) && /^[\s.,!:;)]/.test(c.text.slice(label.length)),
    );
    if (starts) return starts.el;
  }
  return null;
}

async function labelOf(handle: ElementHandle<Element>): Promise<string> {
  const text = await handle.evaluate((el) =>
    (el instanceof HTMLInputElement ? el.value : (el as HTMLElement).innerText || el.textContent || "")
      .replace(/\s+/g, " ")
      .trim(),
  );
  return text.slice(0, 60);
}

async function findInFrame(frame: Frame, intent: ConsentIntent): Promise<ConsentButton | null> {
  for (const selector of KNOWN_SELECTORS[intent]) {
    const handle = await frame.$(selector).catch(() => null);
    if (handle && (await handle.isVisible().catch(() => false))) {
      return { handle, label: await labelOf(handle) };
    }
  }
  const found = await frame.evaluateHandle(findByText, LABELS[intent]).catch(() => null);
  const element = found?.asElement() as ElementHandle<Element> | null | undefined;
  if (!element) return null;
  return { handle: element, label: await labelOf(element) };
}

/** Looks for a consent button on the first layer of the banner, in the page and its frames. */
export async function findConsentButton(page: Page, intent: ConsentIntent): Promise<ConsentButton | null> {
  for (const frame of page.frames()) {
    const button = await findInFrame(frame, intent);
    if (button) return button;
  }
  return null;
}
