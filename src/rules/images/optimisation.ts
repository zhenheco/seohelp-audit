import type { AuditIssue } from "../../types.js";
import type { Rule } from "../types.js";

const LEGACY_IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".gif"] as const;

function imagePath(src: string): string {
  try {
    return new URL(src, "https://example.com").pathname.toLowerCase();
  } catch {
    return src.toLowerCase();
  }
}

function isLegacyFormat(src: string): boolean {
  if (src.startsWith("data:")) {
    return false;
  }

  const path = imagePath(src);
  return LEGACY_IMAGE_EXTENSIONS.some((extension) => path.endsWith(extension));
}

function selectorForImage(src: string, index: number): string {
  return src ? `img[src="${src.replaceAll('"', '\\"')}"]` : `img:nth-of-type(${index + 1})`;
}

export const imageOptimisationRule: Rule = {
  id: "image.legacy-format",
  category: "ux",
  defaultSeverity: "info",
  run(ctx) {
    const issues: AuditIssue[] = [];

    // Everything around a WebP source, collected once instead of once per image.
    const aroundWebp = new Set<unknown>();
    ctx.$("source").each((_index, source) => {
      if (ctx.$(source).attr("type")?.trim().toLowerCase() !== "image/webp") return;
      for (let node = source.parent; node && !aroundWebp.has(node); node = node.parent) {
        aroundWebp.add(node);
      }
    });

    ctx.$("img").each((index, element) => {
      const image = ctx.$(element);
      const src = image.attr("src")?.trim() ?? "";
      const selector = selectorForImage(src, index);
      const picture = image.parent("picture");
      const hasWebpSource = picture.length > 0 && aroundWebp.has(picture[0]);

      if (src && isLegacyFormat(src) && !hasWebpSource) {
        issues.push({
          ruleId: "image.legacy-format",
          severity: "info",
          riskLevel: "low",
          page: ctx.pageUrl,
          selector,
          current: src,
          suggested: "提供 WebP 或 AVIF 版本，並保留 fallback。",
          source: "image",
          estimatedImpact: "medium",
        });
      }

      if (index > 0 && image.attr("loading") !== "lazy") {
        issues.push({
          ruleId: "image.no-lazy",
          severity: "info",
          riskLevel: "low",
          page: ctx.pageUrl,
          selector,
          current: image.attr("loading") ?? "",
          suggested: '非首屏圖片加上 loading="lazy"。',
          source: "image",
          estimatedImpact: "low",
        });
      }

      if (!image.attr("width") || !image.attr("height")) {
        issues.push({
          ruleId: "image.no-dimensions",
          severity: "warning",
          riskLevel: "medium",
          page: ctx.pageUrl,
          selector,
          current: "missing width or height",
          suggested: "補上 width 與 height，避免 CLS。",
          source: "image",
          estimatedImpact: "medium",
        });
      }
    });

    return issues;
  },
};
