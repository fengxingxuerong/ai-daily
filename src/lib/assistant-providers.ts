export type AssistantProviderConfig = {
  id: string;
  label: string;
  base: string;
  key: string;
  model: string;
  ready: boolean;
  missing: string[];
};

export type PublicAssistantProvider = Omit<AssistantProviderConfig, "key">;

function providerConfig(
  id: string,
  label: string,
  base: string,
  key: string,
  model: string,
  missingNames: [string, string],
): AssistantProviderConfig {
  const missing = [!base ? missingNames[0] : null, !key ? missingNames[1] : null].filter(
    (value): value is string => Boolean(value),
  );
  return { id, label, base: base.replace(/\/+$/, ""), key, model, ready: missing.length === 0, missing };
}

export function assistantProviders(): AssistantProviderConfig[] {
  const primary = providerConfig(
    "primary",
    process.env.LLM_LABEL || "线路 A",
    process.env.LLM_BASE_URL || "",
    process.env.LLM_API_KEY || "",
    process.env.LLM_MODEL || "bailu-2.8",
    ["LLM_BASE_URL", "LLM_API_KEY"],
  );
  const hasSecondary = ["LLM_BASE_URL_2", "LLM_API_KEY_2", "LLM_MODEL_2", "LLM_LABEL_2"].some((name) => process.env[name]);
  if (!hasSecondary) return [primary];

  const secondary = providerConfig(
    "secondary",
    process.env.LLM_LABEL_2 || "线路 B",
    process.env.LLM_BASE_URL_2 || primary.base,
    process.env.LLM_API_KEY_2 || "",
    process.env.LLM_MODEL_2 || primary.model,
    ["LLM_BASE_URL_2", "LLM_API_KEY_2"],
  );
  return [primary, secondary];
}

export function publicAssistantProviders(): PublicAssistantProvider[] {
  return assistantProviders().map(({ key: _key, ...provider }) => provider);
}

export function assistantConfig(providerId?: string): AssistantProviderConfig | null {
  const providers = assistantProviders();
  if (providerId) return providers.find((provider) => provider.id === providerId) || null;
  return providers.find((provider) => provider.ready) || providers[0] || null;
}
