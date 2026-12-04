import type { Locale } from "@/i18n/config";
import type { QuickAction } from "@/lib/assistant-types";

/** All wording used by the engine, in both languages. */
export interface Copy {
  hello: string;
  aboutIntro: string;
  metrics: string; // {books} {citations} {h}
  awards: string; // {n}
  booksIntro: string; // {n}
  researchIntro: string; // {n}
  latestIntro: string;
  areasIntro: string;
  pathIntro: string;
  faqIntro: string;
  found: string; // {q}
  foundBook: string;
  nothing: string;
  more: string;
  noRelated: string;
  readable: string;
  thanks: string;
  actions: Record<QuickAction, string>;
  faq: { q: string; a: string; keys: string }[];
  defaults: string[];
}

export const COPY: Record<Locale, Copy> = {
  en: {
    hello: "Hello — I’m the research assistant for this archive. Ask me about the books, studies, articles and courses, or choose a starting point below.",
    aboutIntro: "Here is a short introduction to the author.",
    metrics: "{books} books, {citations}+ citations and an h-index of {h}.",
    awards: "{n} awards and honours are listed on the site.",
    booksIntro: "The archive holds {n} books. Here they are, newest first.",
    researchIntro: "Most-cited research and studies ({n} shown). Ask about a topic to narrow it down.",
    latestIntro: "The most recent publications and articles.",
    areasIntro: "Six connected lines of inquiry. Tap one to explore related books and papers.",
    pathIntro: "Here is a reading path through the books.",
    faqIntro: "Frequently asked questions — tap one.",
    found: "Here is what I found for “{q}”.",
    foundBook: "This looks like the book you are asking about.",
    nothing: "I could not find that in the archive. Try a topic such as metadata, digital libraries or information retrieval, or pick one of these.",
    more: "Here are more titles related to this one.",
    noRelated: "I do not see closely related titles for this one, but these may interest you.",
    readable: "You can read this book online in the protected reader.",
    thanks: "You are welcome. Ask anything else about the archive.",
    actions: {
      about: "Tell me about the author",
      books: "Explore books",
      research: "Browse research",
      latest: "Latest publications",
      areas: "Knowledge areas",
      path: "Recommended reading path",
      faq: "Frequently asked questions",
    },
    faq: [
      { q: "Can I read the books online?", a: "Yes. Books with a reader open in a protected online reader on their page. They cannot be downloaded, printed or copied.", keys: "read online download print copy pdf reader" },
      { q: "Is the site available in Arabic?", a: "Yes. Use the language switch in the header; the whole site, including this assistant, works in Arabic and English with full right-to-left layout.", keys: "arabic english language translate عربي انجليزي لغه" },
      { q: "How can I contact the author?", a: "Use the contact form at the end of the home page, or the links in the footer.", keys: "contact email reach message consult تواصل" },
      { q: "Where did the author study?", a: "Ph.D. and M.S. at the University of Pittsburgh, and M.A. and B.A. at Cairo University.", keys: "study studied education degree phd university pittsburgh cairo دراسه جامعه" },
      { q: "Where can I find the CV?", a: "A downloadable CV is linked in the header and on the CV page.", keys: "cv resume curriculum download السيره الذاتيه" },
    ],
    defaults: ["Recommend a book on metadata", "What is the semantic web?", "Digital libraries research"],
  },
  ar: {
    hello: "مرحبًا — أنا المساعد البحثي لهذا الأرشيف. اسألني عن الكتب والدراسات والمقالات والمقررات، أو اختر نقطة بداية من الأسفل.",
    aboutIntro: "نبذة موجزة عن المؤلف.",
    metrics: "{books} كتب، وأكثر من {citations} اقتباس، ومعامل هيرش {h}.",
    awards: "يعرض الموقع {n} جوائز وتكريمات.",
    booksIntro: "يضم الأرشيف {n} كتب، مرتبة من الأحدث.",
    researchIntro: "أكثر الأبحاث والدراسات اقتباسًا ({n}). اسأل عن موضوع لتضييق النتائج.",
    latestIntro: "أحدث المنشورات والمقالات.",
    areasIntro: "ستة مجالات بحثية مترابطة. اختر أحدها لاستكشاف الكتب والأبحاث ذات الصلة.",
    pathIntro: "هذا مسار قراءة عبر الكتب.",
    faqIntro: "الأسئلة الشائعة — اختر سؤالًا.",
    found: "هذا ما وجدته عن «{q}».",
    foundBook: "يبدو أن هذا هو الكتاب الذي تقصده.",
    nothing: "لم أجد ذلك في الأرشيف. جرّب موضوعًا مثل الميتاداتا أو المكتبات الرقمية أو استرجاع المعلومات، أو اختر مما يلي.",
    more: "إليك عناوين أخرى ذات صلة بهذا الكتاب.",
    noRelated: "لا أجد عناوين وثيقة الصلة بهذا الكتاب، لكن قد تهمك هذه.",
    readable: "يمكنك قراءة هذا الكتاب عبر الإنترنت في القارئ المحمي.",
    thanks: "عفوًا. اسألني عن أي شيء آخر في الأرشيف.",
    actions: {
      about: "حدثني عن المؤلف",
      books: "استكشف الكتب",
      research: "تصفح الأبحاث",
      latest: "أحدث المنشورات",
      areas: "مجالات المعرفة",
      path: "مسار القراءة المقترح",
      faq: "الأسئلة الشائعة",
    },
    faq: [
      { q: "هل يمكنني قراءة الكتب عبر الإنترنت؟", a: "نعم. الكتب التي لها قارئ تُفتح في قارئ محمي على صفحتها، ولا يمكن تنزيلها أو طباعتها أو نسخها.", keys: "قراءه اونلاين تحميل طباعه نسخ قارئ read online" },
      { q: "هل الموقع متاح بالإنجليزية؟", a: "نعم. استخدم مفتاح اللغة في الأعلى؛ الموقع كله، ومعه هذا المساعد، يعمل بالعربية والإنجليزية.", keys: "عربي انجليزي لغه ترجمه arabic english" },
      { q: "كيف أتواصل مع المؤلف؟", a: "استخدم نموذج التواصل في نهاية الصفحة الرئيسية أو الروابط في التذييل.", keys: "تواصل بريد رساله استشاره contact" },
      { q: "أين درس المؤلف؟", a: "الدكتوراه والماجستير من جامعة بيتسبرج، والماجستير والبكالوريوس من جامعة القاهرة.", keys: "دراسه درس جامعه دكتوراه بيتسبرج القاهره study" },
      { q: "أين أجد السيرة الذاتية؟", a: "رابط تنزيل السيرة الذاتية في الأعلى وفي صفحة السيرة.", keys: "سيره ذاتيه cv تنزيل" },
    ],
    defaults: ["اقترح كتابًا عن الميتاداتا", "ما هو الويب الدلالي؟", "أبحاث المكتبات الرقمية"],
  },
};

/** Words that, on their own, select a quick action. */
export const INTENT_WORDS: Record<QuickAction | "greet" | "thanks" | "more", string> = {
  about: "author biography bio professor who khaled about him عن المؤلف السيره نبذه من خالد الدكتور الاستاذ",
  books: "books book library catalog catalogue titles كتب كتاب مؤلفات",
  research: "research studies study papers paper publications ابحاث بحوث دراسات دراسه بحث",
  latest: "latest recent newest new جديد احدث اخر حديث",
  areas: "areas topics fields expertise knowledge مجالات مجال تخصصات خبرات معرفه",
  path: "path roadmap recommend recommended reading journey مسار اقتراح مقترح",
  faq: "faq questions frequently شائعه اسئله",
  greet: "hi hello hey salam مرحبا اهلا السلام سلام صباح مساء",
  thanks: "thanks thank شكرا شكرًا",
  more: "more related similar else another المزيد مشابه صله اخر",
};
