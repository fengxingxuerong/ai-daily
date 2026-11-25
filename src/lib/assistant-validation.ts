export type AssistantTurn = { role: "user" | "assistant"; content: string };

export type AssistantPayload = {
  question: string;
  history: AssistantTurn[];
  provider?: string;
};

export const MAX_QUESTION_LENGTH = 400;
export const MAX_HISTORY_TURNS = 6;
export const MAX_HISTORY_CONTENT_LENGTH = 2_000;
export const MAX_HISTORY_TOTAL_LENGTH = 8_000;

type ParseResult =
  | { ok: true; value: AssistantPayload }
  | { ok: false; error: string };

function isTurn(value: unknown): value is AssistantTurn {
  if (!value || typeof value !== "object") return false;
  const turn = value as Record<string, unknown>;
  return (
    (turn.role === "user" || turn.role === "assistant") &&
    typeof turn.content === "string" &&
    turn.content.length > 0
  );
}

export function parseAssistantPayload(value: unknown): ParseResult {
  if (!value || typeof value !== "object") {
    return { ok: false, error: "请求格式不对。" };
  }

  const payload = value as Record<string, unknown>;
  const question = typeof payload.question === "string" ? payload.question.trim() : "";
  if (!question) return { ok: false, error: "问题不能为空。" };
  if (question.length > MAX_QUESTION_LENGTH) {
    return { ok: false, error: `问题太长了，控制在 ${MAX_QUESTION_LENGTH} 字以内。` };
  }
  const provider = typeof payload.provider === "string" ? payload.provider.trim() : "";
  if (provider && !/^[a-z0-9_-]{1,40}$/i.test(provider)) {
    return { ok: false, error: "助手线路编号无效。" };
  }

  const rawHistory = Array.isArray(payload.history) ? payload.history : [];
  const history = rawHistory.filter(isTurn).slice(-MAX_HISTORY_TURNS);
  const totalLength = history.reduce((sum, turn) => sum + turn.content.length, 0);

  if (history.some((turn) => turn.content.length > MAX_HISTORY_CONTENT_LENGTH)) {
    return { ok: false, error: "对话历史太长，请新开一轮提问。" };
  }
  if (totalLength > MAX_HISTORY_TOTAL_LENGTH) {
    return { ok: false, error: "对话历史太长，请新开一轮提问。" };
  }

  return { ok: true, value: { question, history, ...(provider ? { provider } : {}) } };
}
