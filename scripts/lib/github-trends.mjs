function repoKey(value) {
  return String(value || "").trim().toLowerCase();
}

function exactDelta(history, currentStars, now, hours) {
  if (!Number.isFinite(currentStars)) return null;
  const target = now - hours * 3_600_000;
  const eligible = history.filter((entry) => Date.parse(entry.at) <= target && Number.isFinite(entry.stars));
  if (!eligible.length) return null;
  const baseline = eligible.at(-1);
  const tolerance = hours <= 24 ? 4 * 3_600_000 : 12 * 3_600_000;
  if (target - Date.parse(baseline.at) > tolerance) return null;
  return currentStars - baseline.stars;
}

export function buildGithubTrends(previous, items, generatedAt = new Date().toISOString()) {
  const now = Date.parse(generatedAt);
  const prior = new Map((previous?.repos || []).map((repo) => [repoKey(repo.fullName), repo]));
  const current = new Map();

  for (const item of items) {
    const repo = item.repo;
    if (!repo?.fullName) continue;
    const key = repoKey(repo.fullName);
    const before = current.get(key);
    const stars = Number.isFinite(repo.stars) ? repo.stars : before?.stars ?? null;
    current.set(key, {
      fullName: repo.fullName,
      url: item.url,
      description: repo.description || before?.description || "",
      language: repo.language || before?.language || null,
      stars,
      starsToday: Number.isFinite(repo.starsToday) ? repo.starsToday : before?.starsToday ?? null,
      sourceName: item.sourceName,
      createdAt: repo.createdAt || before?.createdAt || null,
      pushedAt: repo.pushedAt || before?.pushedAt || null,
    });
  }

  const seen = new Set();
  const repos = [];
  for (const [key, repo] of current) {
    seen.add(key);
    const before = prior.get(key);
    const stars = Number.isFinite(repo.stars) ? repo.stars : before?.stars ?? null;
    const history = [...(before?.history || [])];
    if (Number.isFinite(stars) && (!history.length || history.at(-1).at !== generatedAt)) {
      history.push({ at: generatedAt, stars });
    }
    repos.push({
      ...repo,
      stars,
      active: true,
      firstSeenAt: before?.firstSeenAt || generatedAt,
      lastSeenAt: generatedAt,
      change24h: exactDelta(history.slice(0, -1), stars, now, 24),
      change7d: exactDelta(history.slice(0, -1), stars, now, 24 * 7),
      history: history.slice(-30),
    });
  }

  for (const [key, repo] of prior) {
    if (seen.has(key)) continue;
    repos.push({ ...repo, active: false });
  }

  return {
    generatedAt,
    repos: repos
      .sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        const today = (b.starsToday || 0) - (a.starsToday || 0);
        if (today) return today;
        const day = (b.change24h ?? -Infinity) - (a.change24h ?? -Infinity);
        if (day) return day;
        return (b.stars || 0) - (a.stars || 0);
      })
      .slice(0, 60),
  };
}
