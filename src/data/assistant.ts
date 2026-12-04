/**
 * Editable assistant content. Reading paths reference book ids; ids that no longer exist are skipped,
 * so removing a book in the admin panel never breaks the assistant.
 */
export interface PathDef {
  id: string;
  titleEn: string;
  titleAr: string;
  introEn: string;
  introAr: string;
  steps: { book: string; noteEn: string; noteAr: string }[];
}

export const READING_PATHS: PathDef[] = [
  {
    id: "foundations",
    titleEn: "From the web to meaning: a reading path",
    titleAr: "من الويب إلى المعنى: مسار قراءة",
    introEn: "Start with how the Internet and metadata organise information, then move to knowledge representation and the semantic web.",
    introAr: "ابدأ بفهم الإنترنت والميتاداتا في تنظيم المعلومات، ثم انتقل إلى تمثيل المعرفة والويب الدلالي.",
    steps: [
      { book: "internet", noteEn: "The technologies and infrastructure everything else builds on.", noteAr: "التقنيات والبنية التي يقوم عليها كل ما بعدها." },
      { book: "metadata", noteEn: "How resources are described so they can be found and reused.", noteAr: "كيف تُوصَف المصادر ليسهل الوصول إليها وإعادة استخدامها." },
      { book: "knowledge-rep", noteEn: "Representing knowledge for digital retrieval.", noteAr: "تمثيل المعرفة لأغراض الاسترجاع الرقمي." },
      { book: "semantic-web", noteEn: "Meaning-aware applications for libraries.", noteAr: "التطبيقات الدلالية في المكتبات." },
    ],
  },
  {
    id: "knowledge",
    titleEn: "Knowledge science and the knowledge economy",
    titleAr: "علوم المعرفة واقتصاد المعرفة",
    introEn: "A path for readers interested in how knowledge is measured, valued and traded.",
    introAr: "مسار للقراء المهتمين بكيفية قياس المعرفة وتقييمها وتداولها.",
    steps: [
      { book: "knowledge-sci", noteEn: "From data to metrics: the core concepts.", noteAr: "من البيانات إلى القياسات: المفاهيم الأساسية." },
      { book: "knowledge-markets", noteEn: "Dynamics, challenges and opportunities in the digital age.", noteAr: "الديناميكيات والتحديات والفرص في العصر الرقمي." },
    ],
  },
  {
    id: "libraries",
    titleEn: "Systems for libraries and researchers",
    titleAr: "نظم المكتبات والباحثين",
    introEn: "Practical reading for librarians, students and early-career researchers.",
    introAr: "قراءات تطبيقية لأمناء المكتبات والطلاب والباحثين الجدد.",
    steps: [
      { book: "advanced-systems", noteEn: "Advanced systems used in libraries and information institutions.", noteAr: "النظم المتطورة في المكتبات ومؤسسات المعلومات." },
      { book: "write-research", noteEn: "How to write and publish a scientific paper.", noteAr: "كيف تكتب بحثًا علميًا وتنشره." },
    ],
  },
];
