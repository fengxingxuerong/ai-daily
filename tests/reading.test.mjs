import test from "node:test";
import assert from "node:assert/strict";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { queryLibraryItems, parseNewsQuery, getNewsFacets } from "../src/lib/news-query.ts";
import { buildItemRss, buildJsonFeed, buildOpml, itemsMarkdown } from "../src/lib/exports.ts";

const article = (id, overrides = {}) => ({ id, key: `2026-11-26:${id}`, date: "2026-11-26", title: `Agent ${id}`, summary: "公开摘要", source: "rss", sourceName: "测试来源", category: "智能体", importance: 70, tags: ["Agent"], url: `https://example.com/${id}`, publishedAt: "2026-11-26T01:00:00.000Z", ...overrides });

test("关注词取并集、排除词优先，分页不漏项或重叠且保持稳定排序", () => {
  const items = [article("a", { importance: 90 }), article("b", { title: "Claude 新版本", importance: 80 }), article("c", { title: "Agent 招聘", importance: 99 }), article("d", { title: "GPU 硬件", tags: ["GPU"] })];
  const query = { include: "AGENT，claude", exclude: "招聘", sort: "importance", limit: 1 };
  const first = queryLibraryItems(items, query);
  const second = queryLibraryItems(items, { ...query, offset: first.nextOffset });
  assert.equal(first.total, 2);
  assert.deepEqual(first.items.map((item) => item.id), ["a"]);
  assert.deepEqual(second.items.map((item) => item.id), ["b"]);
  assert.equal(second.hasMore, false);
  assert.equal(second.nextOffset, null);
  assert.equal(queryLibraryItems(items, { ...query, offset: 100 }).total, 2);
  assert.equal(queryLibraryItems(items, { include: "[Agent" }).count, 0, "关键词是字面文本，不是正则表达式");
});

test("天数按北京时间日期处理，午夜之前的 UTC 日期不会多算一天", () => {
  const items = [article("today", { date: "2026-11-27" }), article("yesterday")];
  const result = queryLibraryItems(items, { days: 1, now: Date.parse("2026-11-26T17:00:00Z") });
  assert.deepEqual(result.items.map((item) => item.id), ["today"]);
  for (const query of ["offset=1.2", "days=no", "sort=random", "limit=Infinity"]) assert.equal(parseNewsQuery(new URLSearchParams(query)), null);
  assert.equal(getNewsFacets(items).sources[0].count, 2);
});

test("RSS 与 OPML 可被 XML 解析，保留特殊字符与唯一标识；JSON Feed 保留原文和勘误", () => {
  const item = article("special", { title: 'A & B <发布> "新版"', summary: "文本 ]]> & 细节", unverified: true, correction: { note: "旧描述有误 & 已更正", correctedAt: "2026-11-27T00:00:00Z" } });
  const base = "https://daily.example";
  const xml = buildItemRss([item], base, `${base}/feeds/items.xml?q=A&limit=1`);
  assert.equal(XMLValidator.validate(xml), true);
  const parsed = new XMLParser().parse(xml);
  assert.equal(parsed.rss.channel.item.title, item.title);
  assert.equal(parsed.rss.channel.item.link, item.url);
  assert.ok(parsed.rss.channel.item.description.includes(item.correction.note));
  const json = buildJsonFeed([item], base, `${base}/feeds/items.json`);
  assert.equal(json.version, "https://jsonfeed.org/version/1.1");
  assert.equal(json.items[0].id, parsed.rss.channel.item.guid);
  assert.equal(json.items[0].url, item.url);
  assert.ok(json.items[0].content_text.includes(item.correction.note));
  assert.ok(json.items[0].content_text.includes("待核实"));
  assert.equal(json.items[0].date_modified, item.correction.correctedAt);
  assert.equal(XMLValidator.validate(buildOpml(["研究 & 论文"], base)), true);
  const md = itemsMarkdown([item]);
  assert.ok(md.includes(item.url));
  assert.ok(md.includes("更正（2026-11-27）"));
  assert.ok(md.includes("测试来源"));
  assert.ok(md.includes("核实状态：待核实"));
});
