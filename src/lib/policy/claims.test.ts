import { describe, expect, it } from "vitest";
import { LlmChain } from "../llm/chain";
import type { Provider } from "../llm/providers";
import { extractClaims, findClaimsByRules, selectPassages } from "./claims";
import { locateQuote } from "./verify";

const POLICY =
  "Last updated in 2026. We do not use any tracking technologies until you give your consent. " +
  "We never share your data with third parties. Contact us by post.";

const chainSaying = (text: string | Error): LlmChain => {
  const provider: Provider = {
    name: "fake",
    model: "fake-model",
    available: () => true,
    complete: async () => {
      if (text instanceof Error) throw text;
      return { text, inputTokens: 10, outputTokens: 10 };
    },
  };
  return new LlmChain([provider]);
};

describe("locateQuote", () => {
  it("returns offsets that reproduce the original wording", () => {
    const span = locateQuote(POLICY, "We never share your data with third parties.");
    expect(span).not.toBeNull();
    expect(POLICY.slice(span!.start, span!.end)).toBe("We never share your data with third parties.");
  });
  it("tolerates case, curly quotes and extra whitespace", () => {
    const text = "Intro.  We don’t   sell your personal data to anyone.";
    const span = locateQuote(text, "we don't sell your  personal data");
    expect(text.slice(span!.start, span!.end)).toBe("We don’t   sell your personal data");
  });
  it("rejects a paraphrase", () => {
    expect(locateQuote(POLICY, "We will never share any data with third parties.")).toBeNull();
  });
  it("rejects quotes too short to be meaningful", () => {
    expect(locateQuote(POLICY, "We never")).toBeNull();
  });
});

describe("selectPassages", () => {
  it("keeps tracking sentences and drops unrelated ones", () => {
    const text = "We like tea. " + "Filler sentence here. ".repeat(5) + "We use cookies for analytics. " + "More filler. ".repeat(5) + "Goodbye.";
    const passages = selectPassages(text);
    expect(passages).toContain("We use cookies for analytics.");
    expect(passages).not.toContain("We like tea.");
  });
  it("keeps French consent sentences", () => {
    const sentence = "Aucun traceur n'est déposé sans votre consentement.";
    expect(selectPassages(`Bienvenue. ${"Texte neutre ici. ".repeat(4)}${sentence} ${"Texte neutre ici. ".repeat(4)}`)).toContain(sentence);
  });
  it("respects the size limit", () => {
    expect(selectPassages("We use cookies here. ".repeat(2000), 5000).length).toBeLessThanOrEqual(5000);
  });
});

describe("extractClaims", () => {
  it("keeps real quotes and counts invented ones", async () => {
    const answer = JSON.stringify({
      claims: [
        { type: "tracking-only-after-consent", quote: "We do not use any tracking technologies until you give your consent." },
        { type: "no-third-party-sharing", quote: "We promise never to hand your information to advertisers." },
      ],
    });
    const result = await extractClaims(POLICY, chainSaying("```json\n" + answer + "\n```"));
    expect(result.mode).toBe("llm");
    expect(result.dropped).toBe(1);
    expect(result.claims).toHaveLength(1);
    expect(POLICY.slice(result.claims[0].start, result.claims[0].end)).toBe(
      "We do not use any tracking technologies until you give your consent.",
    );
  });
  it("falls back to rules-only when no provider answers", async () => {
    expect((await extractClaims(POLICY, chainSaying(new Error("HTTP 429")))).mode).toBe("rules-only");
  });
  it("falls back to rules-only on an unreadable answer", async () => {
    expect((await extractClaims(POLICY, chainSaying("Sure! Here are the claims you asked for."))).mode).toBe("rules-only");
    expect((await extractClaims(POLICY, chainSaying('{"claims":[{"type":"made-up","quote":"x"}]}'))).mode).toBe("rules-only");
  });
  it("accepts an empty list as a real answer", async () => {
    const result = await extractClaims(POLICY, chainSaying('{"claims":[]}'));
    expect(result).toEqual({ claims: [], dropped: 0, mode: "llm" });
  });
});

describe("findClaimsByRules", () => {
  const typed = (text: string) => findClaimsByRules(text).map((claim) => [claim.type, text.slice(claim.start, claim.end)]);

  it("finds the consent and sharing statements word for word", () => {
    expect(typed(POLICY)).toEqual([
      ["tracking-only-after-consent", "We do not use any tracking technologies until you give your consent."],
      ["no-third-party-sharing", "We never share your data with third parties."],
    ]);
  });
  it("tells a flat denial from a conditional one", () => {
    expect(typed("This site does not use cookies or trackers of any kind.")).toEqual([
      ["no-tracking", "This site does not use cookies or trackers of any kind."],
    ]);
  });
  it("finds named uses and the option to refuse", () => {
    const types = (text: string) => findClaimsByRules(text).map((claim) => claim.type);
    expect(types("We use Google Analytics for audience measurement.")).toEqual(["uses-analytics"]);
    expect(types("We do not use advertising cookies on this site.")).not.toContain("uses-advertising");
    expect(types("You can refuse all non-essential cookies from the banner.")).toContain("can-refuse");
  });
  it("reads French", () => {
    const types = findClaimsByRules("Nous ne partageons jamais vos données avec des tiers. Les traceurs ne sont déposés qu'après votre consentement.").map((c) => c.type);
    expect(types).toEqual(["no-third-party-sharing", "tracking-only-after-consent"]);
  });
  it("says nothing about unrelated text", () => {
    expect(findClaimsByRules("Contact us by post. Our office is closed on Sundays.")).toEqual([]);
  });
  it("is what a run without a model returns", async () => {
    const result = await extractClaims(POLICY, chainSaying(new Error("HTTP 429")));
    expect(result.mode).toBe("rules-only");
    expect(result.claims).toHaveLength(2);
  });
});
