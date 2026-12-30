import * as cheerio from "cheerio/slim";

type AnyNode = Exclude<Parameters<typeof cheerio.load>[0], string | Buffer | unknown[]>;
type Element = Extract<AnyNode, { tagName: string }>;

/**
 * Loads a page with everything inside one extra element. A cheerio query compares all
 * top-level nodes with each other, which takes minutes on a page with many of them.
 */
export function loadPage(html: string): cheerio.CheerioAPI {
  const $ = cheerio.load(html);
  const root = $.root()[0]!;
  const page = $("<page></page>")[0] as Element;
  page.children = root.children;
  for (const child of page.children) child.parent = page;
  page.parent = root;
  root.children = [page];
  return $;
}

/** Like `container.find(tag)`, which is slow in the same way for a container's children. */
export function findByTag(container: ArrayLike<AnyNode>, tag: string): Element[] {
  const found: Element[] = [];
  const stack = Array.from(container).reverse();
  for (let node = stack.pop(); node; node = stack.pop()) {
    if (!("children" in node)) continue;
    for (let index = node.children.length - 1; index >= 0; index -= 1) {
      stack.push(node.children[index]!);
    }
    if ("tagName" in node && node.tagName === tag) found.push(node);
  }
  return found;
}

/** The text below a node without the parts inside the given tags. */
export function textWithout(node: AnyNode, tags: ReadonlySet<string>): string {
  if (node.type === "text") return node.data;
  if (!("children" in node) || ("tagName" in node && tags.has(node.tagName))) return "";
  return node.children.map((child) => textWithout(child, tags)).join("");
}
