export interface Completion {
  text: string;
  inputTokens: number;
  outputTokens: number;
}

export interface Provider {
  name: string;
  model: string;
  available(): boolean;
  complete(system: string, user: string): Promise<Completion>;
}

/** An HTTP failure from a provider; the chain moves on to the next provider on any of these. */
export class ProviderError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

type Env = Record<string, string | undefined>;
const TIMEOUT_MS = 30000;

async function postJson(url: string, headers: Record<string, string>, body: unknown): Promise<unknown> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    const detail = (await response.text().catch(() => "")).slice(0, 200);
    throw new ProviderError(response.status, `HTTP ${response.status} ${detail}`);
  }
  return response.json();
}

interface ChatResponse {
  choices?: { message?: { content?: string } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

/** Groq, Gemini and OpenRouter all accept the same chat-completions request shape. */
function chatCompletions(name: string, baseUrl: string, key: string | undefined, model: string): Provider {
  return {
    name,
    model,
    available: () => Boolean(key),
    async complete(system, user) {
      const data = (await postJson(
        `${baseUrl}/chat/completions`,
        { authorization: `Bearer ${key}` },
        {
          model,
          temperature: 0,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
        },
      )) as ChatResponse;
      return {
        text: data.choices?.[0]?.message?.content ?? "",
        inputTokens: data.usage?.prompt_tokens ?? 0,
        outputTokens: data.usage?.completion_tokens ?? 0,
      };
    },
  };
}

/**
 * Free-tier providers in the order they are tried. A provider without a key is skipped.
 * Model names come from the environment because free-tier model lists change often.
 */
export function defaultProviders(env: Env = process.env): Provider[] {
  const cloudflareAccount = env.CLOUDFLARE_ACCOUNT_ID;
  return [
    chatCompletions("Groq", "https://api.groq.com/openai/v1", env.GROQ_API_KEY, env.GROQ_MODEL || "openai/gpt-oss-120b"),
    chatCompletions(
      "Gemini",
      "https://generativelanguage.googleapis.com/v1beta/openai",
      env.GEMINI_API_KEY,
      env.GEMINI_MODEL || "gemini-flash-lite-latest",
    ),
    chatCompletions(
      "Cloudflare Workers AI",
      `https://api.cloudflare.com/client/v4/accounts/${cloudflareAccount}/ai/v1`,
      cloudflareAccount ? env.CLOUDFLARE_API_TOKEN : undefined,
      env.CLOUDFLARE_MODEL || "@cf/openai/gpt-oss-20b",
    ),
    chatCompletions("OpenRouter", "https://openrouter.ai/api/v1", env.OPENROUTER_API_KEY, env.OPENROUTER_MODEL || "openrouter/free"),
  ];
}
