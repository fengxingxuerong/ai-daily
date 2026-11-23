import { XMLParser } from "fast-xml-parser";
import { asArray, textOf } from "./utils.mjs";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  removeNSPrefix: true,
  trimValues: true,
  parseTagValue: false,
});

function pickLink(entry) {
  const links = asArray(entry.link);
  for (const link of links) {
    if (typeof link === "string" && link) return link;
    if (link && typeof link === "object") {
      if (!link["@_rel"] || link["@_rel"] === "alternate") {
        if (link["@_href"]) return link["@_href"];
      }
    }
  }
  if (typeof entry.id === "string" && entry.id.startsWith("http")) return entry.id;
  return "";
}

/**
 * Parse RSS 2.0 / Atom into a common shape.
 * @returns {{ title: string, items: Array<{title:string,link:string,description:string,pubDate:string|null,author:string}> }}
 */
export function parseFeed(xml) {
  const doc = parser.parse(xml);
  const channel = doc.rss?.channel || doc.channel;
  const items = [];

  if (channel) {
    for (const item of asArray(channel.item)) {
      const description =
        textOf(item["content:encoded"]) || textOf(item.content) || textOf(item.description) || textOf(item.summary);
      items.push({
        title: textOf(item.title).trim(),
        link: pickLink(item) || textOf(item.guid),
        description,
        pubDate: textOf(item.pubDate) || textOf(item.date) || textOf(item.published) || textOf(item.updated) || null,
        author: textOf(item.author) || textOf(item["dc:creator"]) || "",
      });
    }
    return { title: textOf(channel.title), items };
  }

  if (doc.feed) {
    for (const entry of asArray(doc.feed.entry)) {
      const authorNode = asArray(entry.author)[0];
      items.push({
        title: textOf(entry.title).trim(),
        link: pickLink(entry),
        description: textOf(entry.summary) || textOf(entry.content) || "",
        pubDate: textOf(entry.published) || textOf(entry.updated) || null,
        author: authorNode ? textOf(authorNode.name) : "",
      });
    }
    return { title: textOf(doc.feed.title), items };
  }

  return { title: "", items };
}

export function parseDateSafe(value) {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}
