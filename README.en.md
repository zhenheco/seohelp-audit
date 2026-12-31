# seohelp-audit

[繁體中文](README.md)

This tool checks one web page for SEO problems. It tells you which 3 things to fix first, why they matter and how to fix them. It runs on your own computer. You need no account and no key, and the results are not sent to us.

During a check, your computer reads these directly from the site:

- the page you name
- `/robots.txt`, `/llms.txt` and `/okf/index.md` on the same site
- up to 25 links from the page to the same site, to see whether they open

`robots.txt`, `llms.txt`, `okf/index.md` or a link may redirect to another site. The tool then follows it and reads from that site.

## Install

You can follow these steps even if you have never used a terminal. You only do this once.

### 1. Install Node.js

Open https://nodejs.org and download the version marked LTS. Open the downloaded file and click "Next" or "Continue" until it is done.

You will see a screen saying the installation is complete. If your computer asks for a password or for permission, agree.

### 2. Open the terminal

The terminal is a window where you type commands. Press Enter after each command to run it.

- Windows: press the Windows key, type `cmd` and open "Command Prompt".
- Mac: press Command and Space, type "Terminal" and press Enter.

On Windows, do not use PowerShell. It may refuse to run npm and say that "running scripts is disabled on this system". If each line in the window starts with `PS`, it is PowerShell. Close it and open "Command Prompt".

### 3. Check that Node.js works

Type:

```
node -v
```

You will see a version number such as `v24.11.0`. Version v22.12 or newer is fine.

If you see `not recognized` or `command not found`, close the terminal, open it again and retry. If that does not help, repeat step 1. Also repeat step 1 if the version is older than v22.12.

### 4. Download this tool

Open this address in your browser. It downloads a ZIP file:

https://github.com/zhenheco/seohelp-audit/archive/refs/heads/main.zip

Unzip it. On Windows, right-click the file and choose "Extract All". On a Mac, double-click it. Safari on a Mac may already have unzipped it. Then your Downloads folder contains a folder and there is nothing to unzip.

You will see a folder named `seohelp-audit-main`. On Windows there may be another folder of the same name inside it. Keep opening folders until you see the file `package.json`. The folder that contains `package.json` is the one you need in the next step. If your computer hides file endings, the file is shown as `package`.

### 5. Go into that folder

In the terminal, type `cd` and press the space bar once. Do not press Enter yet. Drag the folder from the last step into the terminal window, and its location is filled in. Now press Enter.

If the folder is on another drive in Windows, such as D:, type `cd /d` instead of `cd`, also followed by a space.

You will see `seohelp-audit-main` in the text before the cursor. If not, repeat this step. A Mac may ask whether Terminal may read your Downloads folder. Click "Allow" or "OK".

### 6. Install the packages it needs

Type:

```
npm install
```

You will see some messages, including a line like `added 62 packages`. The number can differ. It is finished when you can type again. Lines starting with `warn` are reminders and can be ignored.

npm may report some `vulnerabilities`. They concern parsing of deliberately malicious pages and come from a package this tool uses. There is no fixed version yet. Do not run `npm audit fix --force` as npm suggests, because it breaks this tool.

If you see `Could not read package.json`, you are in the wrong folder. Go back to step 5. If you see another `npm error`, check that you are online and run the command again.

### 7. Check your first page

Type:

```
node audit.mjs https://example.com --lang en
```

You will see "Checking", then the report. If it says "This tool is not fully installed yet", repeat step 6.

## Use

Put in the address of your own page. Open the page in your browser first and copy the full address from the address bar. This avoids a false finding caused by redirects (see [Limits](#limits)). Reports are in Chinese unless you add `--lang en`:

```
node audit.mjs https://your-address --lang en
```

If the address contains `&` or `?`, put double quotes around it:

```
node audit.mjs "https://example.com/shop?id=1&page=2" --lang en
```

Chinese report:

```
node audit.mjs https://example.com
```

Save the report to a file. The file is put in the same folder and replaces any file with the same name:

```
node audit.mjs https://example.com --lang en > report.txt
```

On Windows, save the file from Command Prompt, not PowerShell. Open it by double-clicking it, which uses Notepad, not with the `type` command. Otherwise Chinese and other non-English text becomes garbled.

JSON, for other programs or an AI assistant:

```
node audit.mjs https://example.com --lang en --json > report.json
```

Next time, open the terminal, go into the folder as in step 5, and run `node audit.mjs` with an address. You do not need to install it again.

To update, download it again as in step 4, replace the old folder with the new one, and repeat steps 5 and 6. Move any saved reports out of the old folder first.

## Sample report

This is the real result of `node audit.mjs https://example.com --lang en`. The last part is left out.

```
SEOHelp page report
Address: https://example.com/

== Fix these 3 things first ==

1. The description for search results is missing or too short
   What was found: No description is set.
   Why it matters: This text often appears under your title in search results. A clear summary helps people decide whether to click, although Google sometimes picks other text.
   How to fix it: In your site's SEO settings, write one or two sentences (at least 50 characters) saying what this page offers and who it is for.

2. The page has no main heading (H1)
   What was found: This page has no main heading.
   Why it matters: The main heading tells visitors and search engines what the page is about. Without one, the topic is harder to grasp.
   How to fix it: Add one main heading (H1) near the top of the page that names its topic or product.

3. No preview image is set for social sharing
   What was found: No preview image is set.
   Why it matters: Facebook, LINE and similar apps use this image as the preview when someone shares the page. Without it, they pick an image themselves or show none.
   How to fix it: In your site's social sharing settings, choose a clear landscape image for this page (og:image).

== Overall score: 68 / 100 ==
This tool does not measure loading speed, so the overall score is at most 89.

Scores by area (out of 100)
- Page basics (headings, indexing, internal links, structured data): 55
- Text content and sharing settings: 45
- Image alt text: 100
- Security settings and insecure http addresses: 76
- Easy to quote (opening answer, question headings, sections): 80
- Image settings (format, size, lazy loading): 100
- Language version settings (hreflang): 100
- Information for AI services: 82
On a page without images or language versions, those areas show 100, meaning no problem was found.

== Other findings ==

Worth fixing (9)

*  No title is set for social sharing
   What was found: No sharing title is set.
   How to fix it: In your site's social sharing settings, enter a title for this page that is easy to understand (og:title).

*  The page does not state its official address (canonical)
   What was found: No official address is set.
   How to fix it: In your SEO plugin or theme settings, set this page's official address (canonical) to its own full URL.

(the other 13 findings are left out here)
```

## What is checked

| Area | Checks |
| --- | --- |
| Page basics | Whether there is a main heading (H1), and only one; skipped or empty headings; whether an official address (canonical) is set and points to another domain; whether the page or robots.txt keeps search engines out; whether internal links open; whether there is structured data, and whether its form and required fields are right |
| Text content and sharing settings | The description for search results; the title and image for social sharing; too little main content; English that is hard to read; Chinese paragraphs that are too long or have no linking words; article ideas from the page's keywords (meta keywords) |
| Image alt text | Whether each image has a text description (alt) |
| Security settings and insecure http addresses | Four settings: CSP, HSTS, X-Frame-Options and Referrer-Policy; http addresses in an https page |
| Easy to quote | A paragraph near the top that answers directly; subheadings that ask a question; lists or tables and clear sections in long text; structured data for questions or how-to content |
| Image settings | Whether WebP or AVIF could be used; whether width and height are set; lazy loading from the second image on |
| Language version settings | Whether the addresses and language codes of the versions are right; whether this page itself is included; whether there is a default version |
| Information for AI services | Whether robots.txt blocks AI search or AI training crawlers; llms.txt and an OKF knowledge pack (both optional); brand or person identity; concrete figures compared with marketing adjectives; publish or update date; whether the main content is marked |

Findings are sorted by severity, then by impact. A problem that occurs many times is one entry with at most 3 examples.

## Limits

- It checks one page at a time, not a whole site.
- It does not measure loading speed, so the overall score is at most 89.
- It does not run JavaScript. A page built in the browser looks empty here, and the report will say that headings or content are missing.
- Some sites block automated tools, often with error code 403. You get no report then. If a site only blocks the link checks, working internal links may be reported as broken.
- Pages that are not in UTF-8, such as old Big5 pages, may show garbled text.
- Pages over 5 MB cannot be checked. The tool also stops if the page has not been read within 10 seconds.
- The score is guidance. It does not promise a search ranking.

In three cases the report counts a normal setting as a problem:

- When the page is opened over https and contains a `<link>` tag whose address starts with `http://`, that address is counted as insecure. A common example on WordPress sites is `<link rel="profile" href="http://gmpg.org/xfn/11">`, which you can ignore. The official address (canonical) is also a `<link>` tag, so it is included, although browsers do not load it and it is no security risk. If your site already uses https, changing the official address to https is still a good idea.
- When the page contains a `<link rel="alternate">` tag without a language code (hreflang), it is counted as a language version error. RSS feed links use this tag, and WordPress sites often have several. If the link is for RSS or another format, you can ignore this item.
- When the address you typed redirects to another domain (for example `example.com` to `www.example.com`) and the page's official address (canonical) correctly names the final domain, the report says the official address points to another domain. To avoid this, open the page in your browser first and copy the full address from the address bar.

## Problems

Open an issue at https://github.com/zhenheco/seohelp-audit/issues with the command you typed, the address you checked and the text on the screen. That page is public, so first remove personal details, passwords and addresses you do not want to share.

## For developers

```
npm test
npm run typecheck
npm run build
```

`bash scripts/ci.sh` runs the Linux CI checks. It needs gitleaks. On Windows, after `npm install`, `node scripts/windows-check.mjs` runs the Windows check.

Exit codes: 0 means the page was checked, whatever was found. 1 means it could not be checked.

The shape of `--json`. Standard output contains only JSON:

```
{
  "topFixes": [up to 3 entries, the same as the first 3 in issues],
  "url": "the address you gave",
  "finalUrl": "the address after redirects",
  "checkedAt": "ISO 8601 time",
  "score": 0 to 89,
  "scores": {
    "pageBasics", "contentAndSharing", "imageAltText", "security",
    "answerFormat", "imageSettings", "languageVersions", "aiInfo": 0 to 100
  },
  "issues": [{
    "ruleId": "rule name",
    "severity": "critical | warning | info",
    "impact": "high | medium | low",
    "title", "explanation": "text in the --lang language",
    "found": "the first example",
    "howToFix": "the fix; several are separated by line breaks",
    "count": number of places,
    "examples": [up to 3 different examples],
    "selectors": [up to 3 CSS selectors, may be empty]
  }]
}
```

Control characters are removed from text taken from the page. Text over 300 characters is cut and ends in `...`.

If the page cannot be checked, the output is `{"error":{"code","message","httpStatus"},"url"}`. `httpStatus` is present only when `code` is `http_error`. The other codes are `dns_not_found`, `connection_failed`, `certificate`, `timeout`, `too_large`, `redirect_loop`, `not_html` and `unknown`. A mistyped command prints help to standard error and no JSON.

License: [MIT](LICENSE). Third-party package: [cheerio](https://github.com/cheeriojs/cheerio) (MIT).
