/**
 * 编辑决策的纯函数层：同事件合并、可靠性降级、配额裁剪。
 * 从 pipeline.mjs 抽出来，行为逐字保持，目的是可单测、可复用。
 * 这里不读文件、不发请求，全部是输入 → 输出。
 */

const ENTITY_TERMS = [
  "英伟达",
  "黄仁勋",
  "nvidia",
  "openai",
  "anthropic",
  "claude",
  "chatgpt",
  "gpt",
  "gemini",
  "google",
  "谷歌",
  "deepseek",
  "qwen",
  "通义",
  "千问",
  "kimi",
  "月之暗面",
  "智谱",
  "glm",
  "grok",
  "xai",
  "mistral",
  "llama",
  "meta",
  "微软",
  "microsoft",
  "苹果",
  "apple",
  "华为",
  "字节",
  "豆包",
  "百度",
  "文心",
  "腾讯",
  "阿里",
  "sora",
  "midjourney",
  "github",
  "hugging face",
  "英特尔",
  "intel",
  "amd",
  "台积电",
  "tsmc",
  "特斯拉",
  "tesla",
];

export const SOCIAL_SOURCE_NAMES = new Set(["B 站热榜", "B 站搜索", "微博热搜", "知乎热榜"]);

export const SOURCE_CAPS = {
  "GitHub 新项目": 7,
  "GitHub 热榜": 5,
  "Hacker News": 8,
  "B 站热榜": 4,
  "B 站搜索": 4,
  "微博热搜": 3,
  arXiv: 4,
  量子位: 3,
  机器之心: 3,
  "36 氪": 3,
  "InfoQ 中文": 2,
  OpenAI: 3,
  "Google DeepMind": 3,
  "TechCrunch AI": 4,
  "The Verge AI": 4,
};

export const CATEGORY_CAPS = {
  开源项目: 9,
  行业动态: 6,
  产品应用: 6,
  模型发布: 5,
  智能体: 5,
  免费资源: 3,
  研究论文: 4,
  教程观点: 2,
  硬件算力: 2,
};

export function bigramSimilarity(a, b) {
  const normalize = (text) => String(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  const left = normalize(a);
  const right = normalize(b);
  if (left.length < 2 || right.length < 2) return 0;
  const grams = new Set();
  for (let index = 0; index < left.length - 1; index += 1) grams.add(left.slice(index, index + 2));
  let hits = 0;
  for (let index = 0; index < right.length - 1; index += 1) {
    if (grams.has(right.slice(index, index + 2))) hits += 1;
  }
  return hits / Math.max(grams.size, right.length - 1);
}

export function entitiesOf(text) {
  const haystack = String(text).toLowerCase();
  return new Set(ENTITY_TERMS.filter((term) => haystack.includes(term)));
}

export function sameEvent(a, b) {
  const entitiesA = entitiesOf(`${a.title} ${a.summary}`);
  const entitiesB = entitiesOf(`${b.title} ${b.summary}`);
  const shared = [...entitiesA].filter((entity) => entitiesB.has(entity));
  const similarity = bigramSimilarity(a.title, b.title);
  if (shared.length >= 2) return shared.length >= 3 || similarity >= 0.12;
  return similarity >= 0.55;
}

/**
 * 同一事件经常被 B 站、微博、外媒分别报道。只在最终列表里合并一次，
 * 优先保留可核实的媒体/官方来源，社交视频只作为旁证。
 */
export function collapseEvents(items) {
  const kept = [];
  for (const item of items) {
    const duplicate = kept.find((existing) => sameEvent(existing, item));
    if (duplicate) {
      const duplicateIsSocial = SOCIAL_SOURCE_NAMES.has(duplicate.sourceName);
      const itemIsSocial = SOCIAL_SOURCE_NAMES.has(item.sourceName);
      const base = duplicateIsSocial && !itemIsSocial ? { ...item } : duplicate;
      const names = new Set([...(duplicate.alsoReportedBy || []), duplicate.sourceName, item.sourceName]);
      names.delete(base.sourceName);
      if (names.size) base.alsoReportedBy = [...names].slice(0, 4);
      base.importance = Math.min(100, Math.max(duplicate.importance, item.importance) + 2);
      if (base !== duplicate) {
        kept[kept.indexOf(duplicate)] = base;
      }
      continue;
    }
    kept.push({ ...item });
  }
  return kept;
}

/**
 * 只有 B 站 / 微博等 UGC 来源、没有媒体或官方佐证的条目，降级并标记「待核实」。
 * 它们可以留在信息流里，但不应该支配今天的 headline。
 */
export function applyReliabilityCaps(items) {
  for (const item of items) {
    const others = item.alsoReportedBy || [];
    const socialOnly =
      SOCIAL_SOURCE_NAMES.has(item.sourceName) &&
      others.every((name) => SOCIAL_SOURCE_NAMES.has(name) || name.startsWith("X ·"));
    if (socialOnly) {
      item.importance = Math.min(item.importance, 65);
      item.unverified = true;
      item.tags = [...new Set([...item.tags, "待核实"])].slice(0, 5);
      if (!item.editorNote || item.editorNote.length < 6) {
        item.editorNote = "仅社交平台来源，关键细节待核实";
      }
    }
  }
  return items.sort((a, b) => b.importance - a.importance);
}

/**
 * 同一底层平台的不同榜单算一族，避免 GitHub 热榜 + 新项目合计霸屏。
 * 其余源按 sourceName 各算各的。
 */
export const SOURCE_FAMILIES = { github: "github" };
export const FAMILY_CAPS = { github: 8 };

/**
 * 先按来源/分类/平台族配额挑；人数不足 18 条时用 overflow 补齐，但补齐阶段仍守一条软上限
 * （分类配额的 2 倍），否则单一分类会靠补齐把配额架空。最后截到 max。
 */
export function applySourceMinimums(selected, allItems, max, minimums = {}) {
  const result = [...selected];
  for (const [source, minimum] of Object.entries(minimums)) {
    const candidates = allItems
      .filter((item) => item.source === source && !result.some((picked) => picked.id === item.id))
      .sort((a, b) => b.importance - a.importance);
    for (const candidate of candidates) {
      const count = result.filter((item) => item.source === source).length;
      if (count >= minimum) break;
      if (result.length >= max) {
        const replaceAt = result.findLastIndex((item) => item.source !== source);
        if (replaceAt < 0) break;
        result.splice(replaceAt, 1);
      }
      result.push(candidate);
    }
  }
  return result.sort((a, b) => b.importance - a.importance).slice(0, max);
}

export function applyQuotas(items, max) {
  const sourceCount = {};
  const categoryCount = {};
  const familyCount = {};
  const selected = [];
  const overflow = [];

  for (const item of items) {
    const family = SOURCE_FAMILIES[item.source] ?? item.sourceName;
    const sourceUsed = sourceCount[item.sourceName] || 0;
    const categoryUsed = categoryCount[item.category] || 0;
    const familyUsed = familyCount[family] || 0;
    if (
      sourceUsed < (SOURCE_CAPS[item.sourceName] ?? 4) &&
      categoryUsed < (CATEGORY_CAPS[item.category] ?? 5) &&
      familyUsed < (FAMILY_CAPS[family] ?? Number.MAX_SAFE_INTEGER)
    ) {
      selected.push(item);
      sourceCount[item.sourceName] = sourceUsed + 1;
      categoryCount[item.category] = categoryUsed + 1;
      familyCount[family] = familyUsed + 1;
    } else {
      overflow.push(item);
    }
  }

  if (selected.length < Math.min(18, max)) {
    for (const item of overflow) {
      if (selected.length >= max) break;
      const categoryUsed = categoryCount[item.category] || 0;
      if (categoryUsed >= (CATEGORY_CAPS[item.category] ?? 5) * 2) continue;
      selected.push(item);
      categoryCount[item.category] = categoryUsed + 1;
      sourceCount[item.sourceName] = (sourceCount[item.sourceName] || 0) + 1;
    }
  }

  // 补齐是把 overflow 追加到尾部，会破坏输入的顺序，这里统一按影响度收敛一次。
  return selected
    .slice(0, max)
    .sort((a, b) => b.importance - a.importance);
}

/**
 * 降级摘录（fallback）的选稿：与 LLM 路径同一套配额，而不是按热度直切前 18。
 * 直切时 GitHub 热度量级碾压其他源，实测 18 条里 16 条 GitHub（HN/arXiv/中文媒体
 * 明明抓取健康却一条不剩），日报退化成 GitHub 榜单。候选需带 category，
 * 排序权重用 rankScore（热度+时效），没有则退回 importance。
 */
/**
 * 候选池截断：先给每个来源保底名额，再按 rankScore 补满。
 *
 * rankScore 的热度项最高 26 分，而 RSS/arXiv 条目 heat 恒为 0——
 * 2026-12-13 实测 162 条抓取里，量子位/OpenAI/DeepMind/TechCrunch/arXiv
 * 的最佳条目排名 65–123 名，直切 top60 时整类来源永远进不了池，
 * SOURCE_CAPS 里给它们留的配额形同虚设，LLM 与 fallback 两条路径
 * 都只能从 GitHub/HN/B 站里选。保底按「每源第 k 名轮流进」，
 * 来源再多也不会被先到的大源占满；补满阶段仍按总分。
 */
export function selectCandidatePool(ranked, size = 60, perSourceReserve = 3) {
  if (ranked.length <= size) return [...ranked];
  const bySource = new Map();
  for (const item of ranked) {
    const list = bySource.get(item.sourceName) || [];
    list.push(item);
    bySource.set(item.sourceName, list);
  }
  const picked = [];
  const pickedIds = new Set();
  for (let depth = 0; depth < perSourceReserve && picked.length < size; depth += 1) {
    for (const list of bySource.values()) {
      if (picked.length >= size) break;
      const item = list[depth];
      if (item && !pickedIds.has(item.id)) {
        picked.push(item);
        pickedIds.add(item.id);
      }
    }
  }
  for (const item of ranked) {
    if (picked.length >= size) break;
    if (!pickedIds.has(item.id)) {
      picked.push(item);
      pickedIds.add(item.id);
    }
  }
  return picked.sort((a, b) => (b.rankScore ?? 0) - (a.rankScore ?? 0));
}

export function selectFallbackItems(candidates, max) {
  const target = Math.min(18, max);
  const enriched = candidates.map((item) => ({
    ...item,
    importance: item.rankScore ?? item.importance ?? 0,
  }));
  return applySourceMinimums(applyQuotas(enriched, target), enriched, target, { bilibili: 2 });
}
