import Anthropic from "@anthropic-ai/sdk";
import { GM_LIMITS } from "../game/config/rules";
import { SYSTEM_PROMPT } from "./prompt";
import {
  DUEL_OUTPUT_SCHEMA,
  PREP_OUTPUT_SCHEMA,
  sanitizeDuelOutput,
  sanitizeGmOutput,
  type PrepGmOutput,
} from "./schema";

/**
 * Schnittstelle zum Spielleiter. Der Raum kennt nur dieses Interface –
 * in Tests kann man so einen Fake-Spielleiter einsetzen, ohne echte API.
 */
export interface GameMaster {
  prepTurn(userContent: string): Promise<PrepGmOutput>;
  duelRound(userContent: string): Promise<{ narration: string }>;
}

export class GmError extends Error {
  constructor(
    message: string,
    readonly kind: "refusal" | "truncated" | "invalid_json" | "api",
  ) {
    super(message);
  }
}

export class ClaudeGameMaster implements GameMaster {
  private client: Anthropic;

  constructor(
    apiKey: string,
    private model: string,
  ) {
    // 30 s Timeout, 1 automatischer Wiederholungsversuch (z. B. bei 429/529)
    this.client = new Anthropic({ apiKey, timeout: 30_000, maxRetries: 1 });
  }

  async prepTurn(userContent: string): Promise<PrepGmOutput> {
    return sanitizeGmOutput(await this.call(userContent, PREP_OUTPUT_SCHEMA));
  }

  async duelRound(userContent: string): Promise<{ narration: string }> {
    return sanitizeDuelOutput(await this.call(userContent, DUEL_OUTPUT_SCHEMA));
  }

  private async call(userContent: string, schema: Record<string, unknown>): Promise<unknown> {
    let response: Anthropic.Message;
    try {
      response = await this.client.messages.create({
        model: this.model,
        max_tokens: GM_LIMITS.maxTokens,
        // Systemprompt als Cache-Block: bleibt bei jedem Aufruf gleich.
        system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: userContent }],
        output_config: {
          // "low": schnell und günstig – für kurze Erzählszenen reicht das.
          effort: "low",
          format: { type: "json_schema", schema },
        },
      });
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError) throw new GmError("Rate-Limit der API erreicht", "api");
      if (e instanceof Anthropic.AuthenticationError) throw new GmError("API-Key ungültig", "api");
      if (e instanceof Anthropic.APIError) throw new GmError(`API-Fehler ${e.status ?? ""}`, "api");
      throw new GmError("Verbindung zur API fehlgeschlagen", "api");
    }

    if (response.stop_reason === "refusal") throw new GmError("Der Spielleiter hat abgelehnt", "refusal");
    if (response.stop_reason === "max_tokens") throw new GmError("Antwort abgeschnitten", "truncated");

    const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    try {
      return JSON.parse(text);
    } catch {
      throw new GmError("Antwort ist kein gültiges JSON", "invalid_json");
    }
  }
}
