import type { Finding, VendorState } from "./report";

export interface Fix {
  /** What to do, in order. */
  steps: string[];
  /** Something to paste, when there is one. */
  code?: { label: string; language: "html" | "text"; body: string };
}

const CONSENT_GROUP: Record<string, string> = {
  analytics: "analytics",
  advertising: "marketing",
  "session-replay": "analytics",
  social: "marketing",
  "tag-manager": "marketing",
};

/**
 * The same pattern works for every tool: mark its script so the browser ignores it,
 * then switch the scripts on only when the visitor accepts.
 */
export function gateSnippet(vendors: VendorState[]): string {
  const tags = vendors.flatMap((vendor) => {
    const group = CONSENT_GROUP[vendor.category] ?? "marketing";
    const sources = vendor.scripts.length ? vendor.scripts.slice(0, 2) : vendor.hosts.slice(0, 1).map((host) => `https://${host}/`);
    if (sources.length === 0) {
      return [`<!-- ${vendor.vendor}: seen only as a cookie (${vendor.cookies.join(", ")}). Another script sets it, usually your tag manager. -->`];
    }
    return [`<!-- ${vendor.vendor} -->`, ...sources.map((src) => `<script type="text/plain" data-consent="${group}" data-src="${src}"></script>`)];
  });
  return [
    "<!-- 1. Replace each tracker tag with a switched-off copy -->",
    ...tags,
    "",
    "<!-- 2. Switch them on only after the visitor accepts -->",
    "<script>",
    "  function runConsented() {",
    "    document.querySelectorAll('script[type=\"text/plain\"][data-consent]').forEach(function (off) {",
    "      var on = document.createElement('script');",
    "      if (off.dataset.src) on.src = off.dataset.src;",
    "      else on.textContent = off.textContent;",
    "      off.replaceWith(on);",
    "    });",
    "  }",
    "  // Call runConsented() from your banner's accept button, and nowhere else.",
    "</script>",
  ].join("\n");
}

const policyLines = (vendors: VendorState[]): string =>
  vendors
    .map((vendor) => `- ${vendor.vendor}: ${vendor.category === "advertising" ? "advertising and measuring ads" : vendor.category === "session-replay" ? "recording how visitors use the site" : vendor.category === "tag-manager" ? "loading our other tools" : "measuring visits"}. Loaded only after you accept.`)
    .join("\n");

export function fixFor(finding: Finding): Fix {
  const names = finding.vendors.map((vendor) => vendor.vendor);
  const viaTagManager = names.includes("Google Tag Manager");
  switch (finding.id) {
    case "pre-consent-tracking":
      return {
        steps: [
          "Find where these tools are added: your site's head tag, a plugin, or your site builder's integrations page.",
          viaTagManager
            ? "Google Tag Manager is loading other tools for you. Gate it first, then check the scan again: the others may disappear with it."
            : "Replace each tool's tag with the switched-off copy below.",
          "Call runConsented() from your banner's accept button.",
          "Scan again. The first column should be empty.",
        ],
        code: { label: "Load tools only after consent", language: "html", body: gateSnippet(finding.vendors) },
      };
    case "tracking-after-refusal":
      return {
        steps: [
          "Your refuse button closes the banner but does not stop anything, because the tools were already running.",
          "Gate the tools with the snippet below so nothing runs until accept is clicked.",
          "Make the refuse button only close the banner and remember the choice.",
          "Scan again. The after-refusing column should be empty.",
        ],
        code: { label: "Load tools only after consent", language: "html", body: gateSnippet(finding.vendors) },
      };
    case "no-refuse-option":
      return {
        steps: [
          "Add a refuse button beside accept, on the first screen of the banner, at the same size.",
          "If you use a banner tool, look for a setting named 'Reject all button' or 'Deny button' and turn it on.",
          "Scan again to check that the button is found and that refusing stops the tools.",
        ],
        code: {
          label: "A refuse button next to accept",
          language: "html",
          body: '<button type="button" id="cookie-refuse">Refuse all</button>\n<button type="button" id="cookie-accept">Accept all</button>',
        },
      };
    case "vendor-not-in-policy":
      return {
        steps: [
          "Decide for each tool whether you still need it. Removing one is quicker than documenting it.",
          "For the ones you keep, add them to the cookies section of your policy. A starting text is below.",
          "If the policy says you never share data with other companies, that sentence needs to change too.",
        ],
        code: { label: "Text to add to your policy", language: "text", body: `We use the following outside tools on this site:\n${policyLines(finding.vendors)}` },
      };
    case "policy-not-found":
      return {
        steps: [
          "Add a link named 'Privacy policy' to your page footer.",
          "In the policy, list every outside tool your site loads. The table further down this report is a start.",
          "Scan again so the policy can be compared with the site.",
        ],
      };
  }
}
