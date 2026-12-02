import type { LlmCall } from "../types";
import type { Provider } from "./providers";

export interface Budget {
  /** Successful or failed attempts both count, so a run can never loop on a broken provider. */
  maxCalls: number;
  maxTokens: number;
  maxRequestTokens: number;
}

export const DEFAULT_BUDGET: Budget = { maxCalls: 4, maxTokens: 12000, maxRequestTokens: 6000 };

/** Rough token count; real counts from the provider replace it once a call returns. */
export const estimateTokens = (text: string): number => Math.ceil(text.length / 3.5);

/**
 * Tries each available provider in order and stops at the first that answers.
 * Returns null when the budget is spent, the request is too large, or every provider failed;
 * callers must treat null as "carry on without a model".
 */
export class LlmChain {
  readonly usage: LlmCall[] = [];
  private tokensUsed = 0;

  constructor(
    private readonly providers: Provider[],
    private readonly budget: Budget = DEFAULT_BUDGET,
  ) {}

  async complete(step: string, system: string, user: string): Promise<string | null> {
    const requestTokens = estimateTokens(system) + estimateTokens(user);
    if (requestTokens > this.budget.maxRequestTokens) return null;

    for (const provider of this.providers) {
      if (!provider.available()) continue;
      if (this.usage.length >= this.budget.maxCalls) return null;
      if (this.tokensUsed + requestTokens > this.budget.maxTokens) return null;
      try {
        const completion = await provider.complete(system, user);
        const inputTokens = completion.inputTokens || requestTokens;
        const outputTokens = completion.outputTokens || estimateTokens(completion.text);
        this.tokensUsed += inputTokens + outputTokens;
        this.usage.push({ step, provider: provider.name, model: provider.model, inputTokens, outputTokens, ok: true });
        return completion.text;
      } catch (cause) {
        const error = cause instanceof Error ? cause.message.slice(0, 160) : String(cause);
        this.usage.push({ step, provider: provider.name, model: provider.model, inputTokens: 0, outputTokens: 0, ok: false, error });
      }
    }
    return null;
  }
}
