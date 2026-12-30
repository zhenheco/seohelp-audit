import type { WordingLang } from "./rule-titles.js";

export type Wording = Record<WordingLang, string>;

export function wording(zh: string, en: string): Wording {
  return { "zh-TW": zh, en };
}

export interface RuleWording {
  /** What this is and why it is worth changing. */
  why: Wording;
  /** Shown when the issue has no suggestion, or one of `replaces`. */
  howTo: Wording;
  /** Exact suggestions the rules write, which `howTo` says in plainer words. */
  replaces?: readonly string[];
}

export const RULE_WORDING: Record<string, RuleWording> = {
  "meta.description.tooShort": {
    why: wording(
      "這段文字常會出現在搜尋結果的標題下方。寫清楚頁面提供什麼，搜尋的人比較容易決定要不要點進來；不過 Google 有時會自己挑選其他文字。",
      "This text often appears under your title in search results. A clear summary helps people decide whether to click, although Google sometimes picks other text.",
    ),
    howTo: wording(
      "在網站後台的 SEO 設定，用一兩句話寫出這一頁提供什麼、適合誰，至少 50 個字。",
      "In your site's SEO settings, write one or two sentences (at least 50 characters) saying what this page offers and who it is for.",
    ),
  },
  "og.image.missing": {
    why: wording(
      "有人把這一頁分享到 Facebook、LINE 等平台時，會用這張圖當預覽。沒有指定時，平台會自己挑圖，或完全不顯示圖片。",
      "Facebook, LINE and similar apps use this image as the preview when someone shares the page. Without it, they pick an image themselves or show none.",
    ),
    howTo: wording(
      "在網站後台的社群分享設定，為這一頁選一張清楚的橫式圖片（og:image）。",
      "In your site's social sharing settings, choose a clear landscape image for this page (og:image).",
    ),
  },
  "og.title.missing": {
    why: wording(
      "這是頁面被分享到社群或聊天軟體時顯示的標題。沒有指定時，平台會自己決定要顯示什麼。",
      "This is the title shown when the page is shared on social media or in chat apps. Without it, the app decides what to show.",
    ),
    howTo: wording(
      "在網站後台的社群分享設定，為這一頁填一個一看就懂的標題（og:title）。",
      "In your site's social sharing settings, enter a title for this page that is easy to understand (og:title).",
    ),
  },
  "canonical.missing": {
    why: wording(
      "同一頁有時可以從好幾個網址打開。指定正式網址，可以告訴搜尋引擎以哪一個為準，避免把它們當成不同頁面。",
      "The same page can sometimes be opened from several addresses. Stating the official one tells search engines which to use, so they do not treat them as separate pages.",
    ),
    howTo: wording(
      "在 SEO 外掛或佈景主題設定裡，把這一頁的正式網址（canonical）設成它自己的完整網址。",
      "In your SEO plugin or theme settings, set this page's official address (canonical) to its own full URL.",
    ),
  },
  "h1.missing": {
    why: wording(
      "主標題是告訴訪客和搜尋引擎「這一頁在講什麼」的最大標題。沒有主標題，頁面重點比較不容易看懂。",
      "The main heading tells visitors and search engines what the page is about. Without one, the topic is harder to grasp.",
    ),
    howTo: wording(
      "在頁面最上方加一個主標題（H1），直接寫出這一頁的主題或商品名稱。",
      "Add one main heading (H1) near the top of the page that names its topic or product.",
    ),
  },
  "h1.duplicate": {
    why: wording(
      "主標題用來說明整頁的主題。同時有好幾個，訪客和搜尋引擎比較難分辨哪一個才是重點。",
      "The main heading states the topic of the whole page. With several, it is harder for visitors and search engines to tell which one matters.",
    ),
    howTo: wording(
      "保留最能代表這一頁的主標題，其他的改成次標題（H2）。",
      "Keep the main heading that best describes the page and change the others to subheadings (H2).",
    ),
  },
  "heading.hierarchy.skip": {
    why: wording(
      "標題像書的目錄，應該一層一層往下。中間跳號時，使用報讀軟體的人和搜尋引擎比較難理解內容的先後關係。",
      "Headings work like a table of contents and should go down one level at a time. Skipping a level makes the structure harder to follow for screen reader users and search engines.",
    ),
    howTo: wording(
      "調整標題層級，讓主標題下面接次標題，再接小標題，不要跳過中間一層。",
      "Adjust the heading levels so each one follows the level above it without skipping a step.",
    ),
  },
  "heading.empty": {
    why: wording(
      "頁面裡有一個標題，但裡面沒有文字。使用報讀軟體的人會聽到一個沒有內容的標題，不知道這一段在講什麼。",
      "The page has a heading with no text in it. People using a screen reader hear a heading with no content and cannot tell what the section is about.",
    ),
    howTo: wording(
      "刪掉這個空白標題，或補上能說明這一段內容的文字。",
      "Delete the empty heading, or add text that describes the section.",
    ),
    replaces: ["移除空標題，或補上能描述段落主題的文字。"],
  },
  "alt.missing": {
    why: wording(
      "替代文字是用文字描述圖片內容。看不到圖片的人要靠它了解圖片，搜尋引擎也會用它判斷圖片在講什麼。純裝飾的圖片可以留白。",
      "Alt text describes an image in words. People who cannot see the image rely on it, and search engines use it to understand the image. Purely decorative images can leave it blank.",
    ),
    howTo: wording(
      "在圖片設定的「替代文字」欄位，用一句話描述圖片內容，例如「橡木餐椅正面」。",
      "In the image's alt text field, describe what it shows in a short phrase, such as “front view of an oak dining chair”.",
    ),
  },
  "structured-data.missing": {
    why: wording(
      "結構化資料是藏在網頁裡的標記，用固定格式告訴搜尋引擎這是商品、文章還是公司。有了它，搜尋引擎比較容易正確理解頁面，但不保證會有特別的顯示效果。",
      "Structured data is a hidden label that tells search engines, in a fixed format, whether the page is a product, an article or a company. It helps them understand the page, but does not guarantee a special search result.",
    ),
    howTo: wording(
      "用 SEO 外掛或請工程師，依照頁面類型加上資料標記（JSON-LD），例如商品頁用 Product、文章用 Article。",
      "Use an SEO plugin or ask your developer to add labels (JSON-LD) that suit the page, such as Product for a product page or Article for an article.",
    ),
  },
  "sitemap.inconsistent": {
    why: wording(
      "正式網址（canonical）是告訴搜尋引擎「請以這個網址為準」。現在它指向另一個網域，搜尋引擎可能會改收錄那個網址，而不是這一頁。",
      "The official address (canonical) tells search engines which URL to use. It currently points to another domain, so they may list that address instead of this page.",
    ),
    howTo: wording(
      "如果不是刻意設定，請把正式網址（canonical）改回你自己網站上的這一頁。",
      "Unless this is intentional, change the official address (canonical) back to this page on your own site.",
    ),
  },
  "content.missing-topic": {
    why: wording(
      "這一頁列出了這個關鍵字，但頁面上連到部落格文章的連結很少。如果顧客真的會搜尋它，寫一篇專文可以把問題回答得更完整。",
      "This page lists the keyword but links to very few blog articles. If customers do search for it, an article of its own can answer them more fully.",
    ),
    howTo: wording(
      "先確認顧客真的會搜尋這個關鍵字，再寫一篇專文，並從這一頁連過去。",
      "Check that customers really search for this keyword, then write an article about it and link to it from this page.",
    ),
  },
  "readability.too-hard": {
    why: wording(
      "這是依句子長度和單字長度估算的英文閱讀難度。句子太長、用字太難時，一般訪客比較容易看到一半就放棄。",
      "This estimates how hard the English is to read from the length of its sentences and words. Long sentences and difficult words make visitors more likely to give up.",
    ),
    howTo: wording(
      "把長句拆短，改用常見的字，並把太長的段落分開。",
      "Shorten the sentences, use common words and split long paragraphs.",
    ),
    replaces: ["縮短句子、改用常見字，並拆分過長段落。"],
  },
  "readability.cjk.long-paragraph": {
    why: wording(
      "一大段文字在手機上會佔滿整個畫面，訪客不容易抓到重點。",
      "A long block of text can fill a whole phone screen, which makes the main point hard to find.",
    ),
    howTo: wording(
      "把這一段拆成 2 到 3 段，需要時加上小標題。",
      "Split this into 2 or 3 paragraphs and add a subheading where it helps.",
    ),
    replaces: ["將中文長段落拆成 2 到 3 段，並加入小標或轉折句。"],
  },
  "readability.cjk.no-connector": {
    why: wording(
      "「因此」、「另外」這類詞可以交代前後句的關係。整段都沒有時，讀起來可能比較跳。這只是寫作上的提醒，讀起來順就不用改。",
      "Words like “therefore” and “also” show how sentences relate. A long paragraph without any can feel disjointed. This is only a writing tip, so leave it if the text already reads well.",
    ),
    howTo: wording(
      "唸一次這段文字，在不順的地方加上「因此」、「另外」、「但是」等連接詞。",
      "Read the paragraph aloud and add linking words, such as “therefore”, “also” or “however”, where it does not flow.",
    ),
    replaces: ["加入「因此」、「此外」、「然而」等連接詞，改善中文閱讀節奏。"],
  },
  "content.thin": {
    why: wording(
      "這一頁能讀到的文字很少，訪客可能找不到需要的資訊，搜尋引擎也難判斷它在講什麼。",
      "There is very little text to read here. Visitors may not find what they need, and search engines have little to judge the topic by.",
    ),
    howTo: wording(
      "補上顧客需要的內容，例如具體說明、實際案例、常見問題，以及下一步該怎麼做。",
      "Add what customers need, such as a clear description, real examples, common questions and what to do next.",
    ),
    replaces: ["補足可索引主內容，加入具體說明、案例、FAQ 或下一步行動。"],
  },
  "security.missing-csp": {
    why: wording(
      "這是一項網站安全設定，用來限制網頁只能載入你允許的程式。萬一網站被塞入惡意程式，它可以降低造成的傷害。",
      "This security setting limits the page to scripts you allow. If someone manages to insert malicious code, it can reduce the damage.",
    ),
    howTo: wording(
      "請工程師或主機商設定 Content-Security-Policy，至少限制 default-src 與 script-src。先在測試環境確認，設太嚴會讓部分功能失效。",
      "Ask your developer or hosting provider to set Content-Security-Policy, covering at least default-src and script-src. Test it first, because rules that are too strict can break features.",
    ),
    replaces: ["設定 Content-Security-Policy，至少限制 default-src 與 script-src。"],
  },
  "security.mixed-content": {
    why: wording(
      "你的頁面使用安全連線（https），但裡面還有不安全的 http 網址。如果它是頁面要載入的檔案，例如圖片或程式，瀏覽器可能會擋掉它或顯示警告。",
      "Your page uses a secure connection (https) but still contains an insecure http address. If it is a file the page loads, such as an image or script, browsers may block it or show a warning.",
    ),
    howTo: wording(
      "把這個網址從 http:// 改成 https://；如果對方不支援，就換掉或移除它。",
      "Change this address from http:// to https://. If that does not work, replace or remove it.",
    ),
    replaces: ["將資源改為 HTTPS，或移除不安全來源。"],
  },
  "security.missing-hsts": {
    why: wording(
      "這項設定會要求瀏覽器以後都用安全連線（https）打開你的網站，減少連線被攔截的機會。",
      "This setting tells browsers to always open your site over a secure connection (https), which lowers the chance of the connection being intercepted.",
    ),
    howTo: wording(
      "確認全站和所有子網域都能用 https 開啟後，請工程師或主機商設定 Strict-Transport-Security，例如 max-age=31536000; includeSubDomains。",
      "Once the whole site and every subdomain work over https, ask your developer or hosting provider to set Strict-Transport-Security, for example max-age=31536000; includeSubDomains.",
    ),
    replaces: ["設定 HSTS，例如 max-age=31536000; includeSubDomains。"],
  },
  "security.missing-x-frame-options": {
    why: wording(
      "別人可以把你的網頁藏在自己的網站裡，騙訪客點下看不見的按鈕。這項設定可以阻止這種手法。",
      "Someone could hide your page inside their own site and trick visitors into clicking buttons they cannot see. This setting prevents that.",
    ),
    howTo: wording(
      "請工程師或主機商設定 X-Frame-Options: SAMEORIGIN（只允許自己的網站嵌入），或使用 CSP 的 frame-ancestors。",
      "Ask your developer or hosting provider to set X-Frame-Options: SAMEORIGIN (only your own site may embed it), or frame-ancestors in CSP.",
    ),
    replaces: ["設定 X-Frame-Options: DENY、SAMEORIGIN，或 CSP frame-ancestors。"],
  },
  "security.missing-referrer-policy": {
    why: wording(
      "訪客從你的網站點到別的網站時，瀏覽器會告訴對方他從哪裡來。這項設定可以由你明確決定要透露多少，保護網址裡的資訊。",
      "When a visitor follows a link to another site, the browser tells that site where they came from. This setting lets you decide how much is shared and protects details in your addresses.",
    ),
    howTo: wording(
      "請工程師或主機商設定 Referrer-Policy: strict-origin-when-cross-origin。",
      "Ask your developer or hosting provider to set Referrer-Policy: strict-origin-when-cross-origin.",
    ),
    replaces: ["設定 Referrer-Policy: strict-origin-when-cross-origin。"],
  },
  "http.4xx": {
    why: wording(
      "打開這一頁時，網站回應「找不到」或「不允許」。訪客看不到內容，搜尋引擎通常也不會收錄。",
      "When this page is opened, the site answers “not found” or “not allowed”. Visitors cannot see it, and search engines usually will not list it.",
    ),
    howTo: wording(
      "確認網址是否正確。頁面還需要就把內容恢復；已經搬家就轉到新網址，並修正連到這裡的連結。",
      "Check the address. Restore the page if you still need it, or redirect it to its new address, and fix the links that lead here.",
    ),
    replaces: ["修正頁面 URL、內部連結或回復有效內容，避免可索引頁面回傳 4xx。"],
  },
  "http.5xx": {
    why: wording(
      "網站主機在處理這一頁時出錯。訪客看不到內容，如果持續很久，搜尋引擎可能會把這一頁移除。",
      "The server failed while preparing this page. Visitors cannot see it, and if it lasts, search engines may remove the page.",
    ),
    howTo: wording(
      "請主機商或工程師查看錯誤紀錄，修好後確認頁面可以正常打開。",
      "Ask your hosting provider or developer to check the error log, then confirm that the page opens normally.",
    ),
    replaces: ["排除伺服器錯誤，讓搜尋引擎取得穩定的 2xx HTML 回應。"],
  },
  "indexability.noindex": {
    why: wording(
      "這一頁有一個設定，要求部分或全部搜尋引擎不要把它放進搜尋結果。如果你希望顧客搜尋得到這一頁，就必須移除。",
      "A setting on this page asks some or all search engines to keep it out of search results. If you want customers to find it by searching, the setting must go.",
    ),
    howTo: wording(
      "想讓這一頁被搜尋到，就在網站後台關閉「不讓搜尋引擎收錄」（noindex）。購物車、會員頁這類不需要被搜尋到的頁面可以保留。",
      "To let people find this page, turn off the “hide from search engines” (noindex) setting. Pages such as the cart or member area can keep it.",
    ),
    replaces: ["移除 noindex，或確認此頁不需要被搜尋引擎索引。"],
  },
  "indexability.robots-disallow": {
    why: wording(
      "robots.txt 是告訴搜尋引擎哪些地方可以讀的檔案。現在的預設規則不讓它們讀取首頁和一般頁面，這些內容很難正常出現在搜尋結果。個別搜尋引擎可能有自己的規則，部分路徑也可能有開放。",
      "The robots.txt file tells search engines what they may read. The default rule currently keeps them out of your home page and general pages, so that content is unlikely to appear properly in search. Some search engines may have their own rules, and some paths may be open.",
    ),
    howTo: wording(
      "如果網站已經正式上線，請移除 robots.txt 裡的「Disallow: /」，只擋不想公開的路徑。",
      "If your site is live, remove “Disallow: /” from robots.txt and block only the paths you want to keep out.",
    ),
    replaces: ["移除 robots.txt 的全站 Disallow: /，或加入明確 Allow 規則避免封鎖可索引頁面。"],
  },
  "links.broken-rate": {
    why: wording(
      "這一頁有些連結沒有正常打開。訪客點到會看到錯誤，也可能因此離開；搜尋引擎也找不到連結後面的內容。",
      "Some links on this page did not open properly. Visitors who click them see an error and may leave, and search engines cannot reach what is behind them.",
    ),
    howTo: wording(
      "逐一點開檢查，修正或移除打不開的連結，先處理選單和最多人看的頁面。",
      "Check the links one by one and fix or remove those that fail, starting with the menu and your most visited pages.",
    ),
    replaces: ["修正或移除壞掉的內部連結，優先處理導覽、內容主路徑與高流量頁面。"],
  },
  "schema.invalid": {
    why: wording(
      "頁面有給搜尋引擎看的資料標記，但格式有錯，搜尋引擎可能會整段略過。",
      "The page has labels for search engines, but their format is wrong, so search engines may ignore them.",
    ),
    howTo: wording(
      "請工程師或外掛廠商修正資料標記（JSON-LD）的寫法，再用 validator.schema.org 檢查一次。",
      "Ask your developer or plugin provider to correct the labels (JSON-LD), then check them at validator.schema.org.",
    ),
    replaces: ["修正 JSON-LD 語法，並用 Schema.org validator 驗證。"],
  },
  "schema.missing-required-prop": {
    why: wording(
      "給搜尋引擎看的資料標記少了重要欄位，搜尋引擎可能無法完整理解，也就不會使用這份資料。",
      "The labels for search engines lack an important field. Search engines may not understand them fully and so may not use them.",
    ),
    howTo: wording(
      "在 SEO 外掛或資料標記裡補上缺少的欄位，內容要和頁面上看到的一致。",
      "Fill in the missing field in your SEO plugin or labels, matching what the page shows.",
    ),
  },
  "image.legacy-format": {
    why: wording(
      "WebP 和 AVIF 是比較新的圖片格式，畫質相近時檔案通常比較小，頁面可以更快打開，也節省訪客的手機流量。",
      "WebP and AVIF are newer image formats that are usually smaller at similar quality, so pages open faster and visitors use less mobile data.",
    ),
    howTo: wording(
      "用網站的圖片壓縮功能或外掛，把這張圖轉成 WebP 或 AVIF，並保留原圖給舊瀏覽器使用。",
      "Use your site's image tool or a plugin to make a WebP or AVIF version, and keep the original for older browsers.",
    ),
    replaces: ["提供 WebP 或 AVIF 版本，並保留 fallback。"],
  },
  "image.no-lazy": {
    why: wording(
      "延遲載入是等訪客快要捲到圖片時才下載。沒有設定時，看不到的圖片也會一起下載，可能拖慢開頁速度。",
      "Lazy loading waits to download an image until the visitor scrolls near it. Without it, images out of view download too and can slow the page.",
    ),
    howTo: wording(
      "替一開始看不到的圖片開啟延遲載入（loading=\"lazy\"）。頁面最上方的主要圖片不要開。",
      "Turn on lazy loading (loading=\"lazy\") for images that are not visible at first. Leave it off for the main image at the top.",
    ),
    replaces: ['非首屏圖片加上 loading="lazy"。'],
  },
  "image.no-dimensions": {
    why: wording(
      "沒有事先標示圖片大小，瀏覽器就不知道要留多少空間。圖片一出現，下面的文字和按鈕會突然被往下推，容易讓人點錯。",
      "Without a stated size, the browser does not know how much space to keep. When the image appears, the text and buttons below jump down and people may tap the wrong thing.",
    ),
    howTo: wording(
      "在圖片設定裡填上寬度和高度（width 與 height）。",
      "Enter the image's width and height in its settings.",
    ),
    replaces: ["補上 width 與 height，避免 CLS。"],
  },
  "hreflang.mismatch": {
    why: wording(
      "多語言網站要告訴搜尋引擎每個語言版本的網址。設定有錯時，搜尋引擎可能會忽略它，讓顧客看到不是他語言的版本。",
      "A site in several languages should tell search engines the address of each version. If the setting is wrong it may be ignored, and customers may see the wrong language.",
    ),
    howTo: wording(
      "檢查多語言設定（hreflang），每個版本都要有語言代碼和完整網址，也要包含這一頁自己。",
      "Check the language settings (hreflang). Every version needs a language code and a full address, including this page itself.",
    ),
  },
  "hreflang.missing-x-default": {
    why: wording(
      "如果訪客的語言不在你提供的版本裡，搜尋引擎需要知道該給他看哪一頁。指定預設版本可以減少誤判。",
      "When a visitor's language is not one you offer, search engines need to know which page to show. Setting a default reduces wrong guesses.",
    ),
    howTo: wording(
      "在多語言設定加上預設版本（hreflang=\"x-default\"），指向主要語言或選擇語言的頁面。",
      "Add a default version (hreflang=\"x-default\") that points to your main language or a language selection page.",
    ),
    replaces: ['補上 hreflang="x-default" 指向預設語言或語言選擇頁。'],
  },
  "aeo.answer-block.missing": {
    why: wording(
      "很多人帶著問題來。一開頭就用一小段話直接回答，訪客可以馬上得到答案，AI 和搜尋引擎也比較容易引用。",
      "Many people arrive with a question. Answering it in a short opening paragraph helps them at once and makes the page easier for AI tools and search engines to quote.",
    ),
    howTo: wording(
      "在主要內容開頭加一段簡短文字，直接回答訪客最想知道的問題。",
      "Add a short paragraph at the start of the main content that directly answers the question visitors care about most.",
    ),
    replaces: ["在主內容開頭加入一段可直接回答搜尋者問題的精簡答案，讓答案引擎更容易引用。"],
  },
  "aeo.question-headings.missing": {
    why: wording(
      "用顧客會問的話當小標題，訪客可以很快找到想看的段落，AI 和搜尋引擎也比較容易判斷這一段在回答什麼。",
      "Subheadings written as customer questions help visitors find the right section and help AI tools and search engines see what each one answers.",
    ),
    howTo: wording(
      "挑幾個小標題改成顧客會問的問題，例如「如何挑選尺寸？」或「多久會到貨？」。",
      "Rewrite a few subheadings as questions customers ask, such as “How do I choose a size?” or “When will it arrive?”.",
    ),
    replaces: ["加入「如何」、「什麼」、「為什麼」或 how/what/why 等問句型小標，對齊使用者提問。"],
  },
  "aeo.list-structure.missing": {
    why: wording(
      "整頁都是文字時，重點不容易找。步驟、比較和規格用清單或表格呈現，人和 AI 都比較容易看懂。",
      "Key points are hard to find in a page of solid text. Steps, comparisons and specifications are easier for people and AI tools to follow as a list or table.",
    ),
    howTo: wording(
      "把步驟改成編號清單，把規格或方案比較改成表格，重點用條列呈現。",
      "Turn steps into a numbered list, specifications or plans into a table, and key points into bullets.",
    ),
    replaces: ["加入步驟清單、比較表或重點條列，讓答案引擎更容易抽取重點。"],
  },
  "aeo.faq-schema.missing": {
    why: wording(
      "如果這一頁有常見問題或教學步驟，可以加上標記，讓搜尋引擎和 AI 知道哪裡是問題、哪裡是答案。這不保證搜尋結果會有特別樣式；沒有這類內容就不用加。",
      "If this page has common questions or how-to steps, a label tells search engines and AI tools which part is the question and which is the answer. It does not guarantee a special search result, and pages without such content do not need it.",
    ),
    howTo: wording(
      "頁面上真的有問答或教學時，用 SEO 外掛加上對應標記（FAQPage、QAPage 或 HowTo），內容要和頁面一致。",
      "If the page really has questions or steps, add the matching label (FAQPage, QAPage or HowTo) with an SEO plugin, using the same text as the page.",
    ),
    replaces: ["為常見問答、問答頁或教學內容補上對應 JSON-LD，提升答案引擎理解度。"],
  },
  "aeo.semantic-chunks.poor": {
    why: wording(
      "長篇內容如果沒有足夠的小標題，訪客很難快速找到需要的部分，AI 和搜尋引擎也不容易抓出單一重點。",
      "Without enough subheadings, visitors struggle to find what they need in a long page, and AI tools and search engines struggle to pick out a single point.",
    ),
    howTo: wording(
      "依主題把內容分成幾個小節，每一節加上小標題（H2），只講一個重點。",
      "Divide the content into sections by topic, each with a subheading (H2) and one main point.",
    ),
  },
  "geo.ai-crawlers.blocked": {
    why: wording(
      "ChatGPT、Claude、Perplexity 這類服務會派程式讀取網站，才能在回答裡引用。你的網站目前不讓其中一些讀取，它們就比較不可能引用你的內容。",
      "Services such as ChatGPT, Claude and Perplexity read websites so they can cite them in answers. Your site currently keeps some of them out, so they are less likely to cite you.",
    ),
    howTo: wording(
      "如果希望出現在 AI 的回答裡，請修改 robots.txt，不要對這些服務設定「Disallow: /」。",
      "If you want to appear in AI answers, edit robots.txt so these services are not given “Disallow: /”.",
    ),
    replaces: ["若希望內容被 AI 搜尋或引用，請改用更精準的 robots.txt 規則，不要對這些 bot 設定 Disallow: /。"],
  },
  "geo.ai-training-bots.blocked": {
    why: wording(
      "這些程式蒐集網頁內容，用來訓練 AI 模型。要不要開放是你的選擇，擋掉它們不影響一般的 Google 搜尋。",
      "These crawlers collect web content to train AI models. Whether to allow them is your choice, and blocking them does not affect ordinary Google Search.",
    ),
    howTo: wording(
      "不希望內容被拿去訓練 AI，就維持現狀。願意開放的話，再放寬 robots.txt 裡對這些程式的限制。",
      "If you do not want your content used for AI training, leave this as it is. If you are happy to allow it, relax the robots.txt rules for these crawlers.",
    ),
    replaces: ["這可能是站方政策選擇；若希望提升 AI 模型理解與品牌覆蓋，可評估是否放寬訓練 bot 規則。"],
  },
  "geo.llms-txt.missing": {
    why: wording(
      "llms.txt 是一份寫給 AI 工具看的網站摘要。這是選配的加分項目，不是搜尋排名的條件，沒有也不影響網站運作。",
      "llms.txt is a summary of your site written for AI tools. It is an optional extra, not a condition for search ranking, and your site works fine without it.",
    ),
    howTo: wording(
      "有空再做就好：在網站根目錄放一個 llms.txt，列出重要頁面和品牌簡介。",
      "Only if you have time: place an llms.txt file at the root of your site that lists your key pages and introduces your brand.",
    ),
    replaces: ["在網站根目錄提供 llms.txt，整理重要頁面、品牌實體與引用政策，方便 AI 系統理解內容。"],
  },
  "geo.okf.missing": {
    why: wording(
      "OKF 是一種較新的格式，把網站知識整理成 AI 容易讀的檔案。這是選配的加分項目，不影響搜尋排名，沒有也沒關係。",
      "OKF is a newer format that packages your site's knowledge into files AI tools can read easily. It is an optional extra that does not affect search ranking, so it is fine to go without.",
    ),
    howTo: wording(
      "可以先略過。想嘗試的話，請工程師在 /okf/index.md 提供知識包，並在 llms.txt 加一行指向它。",
      "You can skip this. To try it, ask your developer to provide a knowledge pack at /okf/index.md and add a line in llms.txt that points to it.",
    ),
    replaces: ["在 /okf/index.md 提供 OKF 知識包，並在 llms.txt 加一行指向它；這是前瞻性 AI-readiness 提示，非排名因子。"],
  },
  "geo.entity-schema.missing": {
    why: wording(
      "搜尋引擎和 AI 需要知道網站背後是哪家公司或哪個人。把品牌資料和官方社群、公司頁連在一起，可以減少和同名品牌搞混。",
      "Search engines and AI tools need to know which company or person is behind a site. Linking your brand details to your official profiles makes it less likely to be confused with a similar name.",
    ),
    howTo: wording(
      "在 SEO 外掛填好公司或個人資料，並加上官方社群或公司頁網址（Organization 或 Person 的 sameAs 欄位）。",
      "Fill in your company or personal details in your SEO plugin and add your official profile addresses (the sameAs field of Organization or Person).",
    ),
    replaces: ["新增 Organization 或 Person JSON-LD，並用 sameAs 連到品牌、創辦人或官方權威資料頁。"],
  },
  "geo.sameas-low-quality": {
    why: wording(
      "你已經標示了品牌的相關網址，但裡面沒有大家熟知的公開來源。加上一個，可以幫助 AI 和搜尋引擎確認品牌身分。",
      "You already list addresses related to your brand, but none is a widely known public source. Adding one helps AI tools and search engines confirm who you are.",
    ),
    howTo: wording(
      "在品牌資料的相關網址（sameAs）加上一個真實存在的公開頁面，例如公司的 LinkedIn 專頁。",
      "Add a real public page, such as your company's LinkedIn page, to the related addresses (sameAs) in your brand details.",
    ),
    replaces: ["至少補上一個可信第三方或官方權威頁面，強化 AI 對品牌實體的辨識與引用信心。"],
  },
  "geo.stat-density.low": {
    why: wording(
      "具體數字比籠統的說法更有說服力，讀者容易判斷可不可信，AI 引用時也比較有依據。",
      "Concrete figures are more convincing than general statements. Readers can judge them, and AI tools have something solid to cite.",
    ),
    howTo: wording(
      "在適合的地方補上真實數字，例如年份、尺寸、百分比或實際成果，並說明來源。",
      "Where it fits, add real figures such as years, sizes, percentages or actual results, and say where they come from.",
    ),
    replaces: ["補上年份、百分比、樣本數、成效數據或比較數字，降低空泛敘述並提升 AI 引用可信度。"],
  },
  "geo.fact-fluff.high": {
    why: wording(
      "「最強」、「業界領先」這類字眼如果沒有證據，讀者不容易相信，AI 也比較難拿來引用。",
      "Claims like “world-class” or “revolutionary” are hard to believe without evidence, and hard for AI tools to cite.",
    ),
    howTo: wording(
      "把誇飾的形容詞換成可以查證的事實，例如數據、案例或時間。",
      "Replace the marketing adjectives with facts people can check, such as figures, examples or dates.",
    ),
    replaces: ["把「革命性」、「業界領先」這類描述改成可驗證事實、數據、案例或時間脈絡，讓內容更接近百科語氣。"],
  },
  "geo.freshness.missing": {
    why: wording(
      "標出日期，訪客、搜尋引擎和 AI 才知道內容是新的還是舊的。這對文章、價格和規定特別重要。",
      "A date tells visitors, search engines and AI tools whether the content is current. This matters most for articles, prices and rules.",
    ),
    howTo: wording(
      "在文章或主要內容標出發布日和更新日，並請工程師或 SEO 外掛一併寫進資料標記。",
      "Show the publish and update dates on the article or main content, and have your developer or SEO plugin include them in the page's labels.",
    ),
    replaces: ["為文章或主要內容補上發布日與更新日，讓 AI 系統判斷資訊新鮮度。"],
  },
  "geo.semantic-html.missing": {
    why: wording(
      "網頁可以標示哪一塊是主要內容，哪些是選單或頁尾。有標示時，報讀軟體、搜尋引擎和 AI 比較容易直接找到重點。",
      "A page can mark which part is the main content and which is the menu or footer. This helps screen readers, search engines and AI tools go straight to what matters.",
    ),
    howTo: wording(
      "請工程師或佈景主題廠商用 <main> 包住主要內容；獨立的文章可以用 <article>。",
      "Ask your developer or theme provider to wrap the main content in <main>, or a standalone article in <article>.",
    ),
    replaces: ["用 <main> 包住主要內容，或用 <article> 標示可獨立引用的文章/指南內容。"],
  },
};

export const OTHER_WORDING: RuleWording = {
  why: wording(
    "這是排查時發現、可以改善的項目。",
    "This is something the audit found that could be improved.",
  ),
  howTo: wording(
    "把下方的技術資訊交給工程師確認。",
    "Share the technical details below with your developer.",
  ),
};
