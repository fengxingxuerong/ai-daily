export function mergeSourceHealth(previous, runs, attemptedAt) {
  const prior = new Map((previous?.sources || []).map((source) => [source.id, source]));
  const seen = new Set();
  const sources = runs.map((run) => {
    seen.add(run.id);
    const before = prior.get(run.id);
    const totalAttempts = (before?.totalAttempts || 0) + 1;
    const totalSuccesses = (before?.totalSuccesses || 0) + (run.status === "failed" ? 0 : 1);
    const healthy = run.status !== "failed" && run.fetched > 0;
    return {
      id: run.id,
      name: run.name,
      active: true,
      status: run.status,
      lastAttemptAt: attemptedAt,
      lastSuccessAt: healthy ? attemptedAt : before?.lastSuccessAt || null,
      lastError: run.status === "failed" ? String(run.error || "抓取失败") : null,
      consecutiveFailures: run.status === "failed" ? (before?.consecutiveFailures || 0) + 1 : 0,
      totalAttempts,
      totalSuccesses,
      successRate: totalAttempts ? totalSuccesses / totalAttempts : 0,
      fetched: run.fetched,
      relevantCount: run.relevantCount,
      aiRatio: run.fetched ? run.relevantCount / run.fetched : 0,
      durationMs: run.durationMs,
    };
  });

  for (const [id, source] of prior) {
    if (seen.has(id)) continue;
    sources.push({ ...source, active: false });
  }

  return {
    updatedAt: attemptedAt,
    sources: sources.sort((a, b) => a.name.localeCompare(b.name, "zh-CN")),
  };
}
