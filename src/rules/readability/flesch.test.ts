import * as cheerio from "cheerio";
import { describe, expect, it } from "vitest";
import type { AuditIssue } from "../../types.js";
import { countSyllables, fleschReadabilityRule } from "./flesch.js";

function run(text: string, surround = ""): AuditIssue[] {
  const html = `<html><body>${surround}<main>${text}</main></body></html>`;
  const $ = cheerio.load(html);
  return fleschReadabilityRule.run({
    pageUrl: "https://example.com",
    html,
    $,
  }) as AuditIssue[];
}

describe("fleschReadabilityRule", () => {
  it("flags English text above grade 14", () => {
    const hard =
      "The implementation of multidimensional architectural interoperability necessitates comprehensive consideration of heterogeneous institutional constraints.";
    const issues = run(`${hard} ${hard} ${hard} ${hard} ${hard}`);

    expect(issues[0]?.ruleId).toBe("readability.too-hard");
    expect(issues[0]?.severity).toBe("info");
  });

  it("does not flag simple English text", () => {
    const simple =
      "This guide is easy to read. It helps teams fix SEO. Use short words. Make each step clear. Write for people first. Keep every idea simple. Help readers move fast. Give them useful next steps. " +
      "Show what matters most. Put one idea in each line. Remove vague words. Help every reader finish the task.";
    const issues = run(simple);

    expect(issues).toEqual([]);
  });

  it("does not flag pages with too few English words to score", () => {
    const issues = run("SEO OK.");

    expect(issues).toEqual([]);
  });

  it("scores main body text without nav, footer, header, script, or style text", () => {
    const hard =
      "The implementation of multidimensional architectural interoperability necessitates comprehensive consideration of heterogeneous institutional constraints.";
    const surround =
      "<header>Read this simple helpful guide now.</header><nav>Easy page links help users.</nav>" +
      "<footer>Short support text stays clear.</footer><script>const inaccessible = 'architectural interoperability';</script>" +
      "<style>.x{content:'institutional constraints'}</style>";
    const issues = run(`${hard} ${hard} ${hard} ${hard} ${hard}`, surround);

    expect(issues[0]?.ruleId).toBe("readability.too-hard");
  });

  it("counts leading vowels, silent trailing e, and uppercase words", () => {
    expect(countSyllables("Apple")).toBe(2);
    expect(countSyllables("MAKE")).toBe(1);
    expect(countSyllables("QUEUE")).toBe(1);
  });
});
