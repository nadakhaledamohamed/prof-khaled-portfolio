import type { Locale } from "@/i18n/config";

export interface UiStrings {
  open: string;
  close: string;
  title: string;
  subtitle: string;
  placeholder: string;
  send: string;
  thinking: string;
  error: string;
  limited: string;
  retry: string;
  newChat: string;
  history: string;
  saved: string;
  noHistory: string;
  noSaved: string;
  delete: string;
  clear: string;
  copy: string;
  copied: string;
  share: string;
  save: string;
  unsave: string;
  sources: string;
  read: string;
  details: string;
  related: string;
  step: string;
  welcomeTitle: string;
  welcomeBody: string;
  suggested: string;
  back: string;
  disclaimer: string;
  kinds: Record<string, string>;
}

export const UI: Record<Locale, UiStrings> = {
  en: {
    open: "Open research assistant",
    close: "Close research assistant",
    title: "Research Assistant",
    subtitle: "Books · research · knowledge",
    placeholder: "Ask about a book, topic or study…",
    send: "Send message",
    thinking: "Searching the archive",
    error: "Something went wrong. Please try again.",
    limited: "Too many questions in a short time. Please wait a few minutes.",
    retry: "Retry",
    newChat: "New conversation",
    history: "History",
    saved: "Saved",
    noHistory: "Your conversations will appear here.",
    noSaved: "Bookmark books and publications to find them here.",
    delete: "Delete",
    clear: "Clear all",
    copy: "Copy",
    copied: "Copied",
    share: "Share",
    save: "Save",
    unsave: "Remove from saved",
    sources: "Sources",
    read: "Read online",
    details: "Details",
    related: "Related",
    step: "Step",
    welcomeTitle: "Ask the archive",
    welcomeBody: "Search every book, study and article, get a reading path, or explore the author’s fields.",
    suggested: "Suggested",
    back: "Back",
    disclaimer: "Answers come from the published archive.",
    kinds: { book: "Book", paper: "Paper", study: "Study", article: "Article", course: "Course", talk: "Talk", video: "Video", area: "Field", page: "Page" },
  },
  ar: {
    open: "افتح المساعد البحثي",
    close: "أغلق المساعد البحثي",
    title: "المساعد البحثي",
    subtitle: "الكتب · الأبحاث · المعرفة",
    placeholder: "اسأل عن كتاب أو موضوع أو دراسة…",
    send: "إرسال",
    thinking: "جارٍ البحث في الأرشيف",
    error: "حدث خطأ. حاول مرة أخرى.",
    limited: "أسئلة كثيرة في وقت قصير. يرجى الانتظار بضع دقائق.",
    retry: "إعادة المحاولة",
    newChat: "محادثة جديدة",
    history: "السجل",
    saved: "المحفوظات",
    noHistory: "ستظهر محادثاتك هنا.",
    noSaved: "احفظ الكتب والمنشورات لتجدها هنا.",
    delete: "حذف",
    clear: "مسح الكل",
    copy: "نسخ",
    copied: "تم النسخ",
    share: "مشاركة",
    save: "حفظ",
    unsave: "إزالة من المحفوظات",
    sources: "المصادر",
    read: "اقرأ على الإنترنت",
    details: "التفاصيل",
    related: "ذات صلة",
    step: "الخطوة",
    welcomeTitle: "اسأل الأرشيف",
    welcomeBody: "ابحث في كل كتاب ودراسة ومقال، واحصل على مسار قراءة، أو استكشف مجالات المؤلف.",
    suggested: "مقترحات",
    back: "رجوع",
    disclaimer: "الإجابات مستمدة من الأرشيف المنشور.",
    kinds: { book: "كتاب", paper: "بحث", study: "دراسة", article: "مقال", course: "مقرر", talk: "محاضرة", video: "فيديو", area: "مجال", page: "صفحة" },
  },
};
