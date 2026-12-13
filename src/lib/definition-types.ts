export type DefinitionSense = {
  meaning: string;
  partOfSpeech?: string;
  headword?: string;
  labels?: string[];
};
export type Definition = {
  word: string;
  meaning: string;
  language: "ko" | "en";
  source: string;
  generated?: boolean;
  contextual?: boolean;
  /** Which listed dictionary sense the on-device model picked for the sentence. */
  senseChoice?: number;
  /** The on-device model can be asked again about this lookup. */
  askAI?: boolean;
  reviewId?: string;
  reviewError?: boolean;
  originalMeaning?: string;
  phonetic?: string;
  partOfSpeech?: string;
  lemma?: string;
  lemmas?: string[];
  matchedBy?: "exact" | "inflection";
  senses?: DefinitionSense[];
  sourceUrl?: string;
  sourceLinks?: { label: string; url: string }[];
  license?: string;
  elapsedMs?: number;
  status?:
    | "found"
    | "not-found"
    | "online-disabled"
    | "timeout"
    | "network-error"
    | "rate-limited"
    | "data-error"
    | "service-error"
    | "ai-unavailable"
    | "ai-setup-required"
    | "ai-error"
    | "ai-unknown";
};
export interface DefinitionProvider {
  getDefinition(word: string, sentence: string): Promise<Definition>;
}
