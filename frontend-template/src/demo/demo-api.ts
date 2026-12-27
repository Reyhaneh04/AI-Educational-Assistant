import type {
  AdminStatsResponse,
  AdminUser,
  AdminUsersResponse,
  AskRequest,
  AskResponse,
  AuthResponse,
  AuthUser,
  DashboardStatsResponse,
  DeleteDocumentResponse,
  EducationalDocument,
  EssayRequest,
  EssayResponse,
  FlashcardsRequest,
  FlashcardsResponse,
  KeyPointsRequest,
  KeyPointsResponse,
  LoginRequest,
  MCQRequest,
  MCQResponse,
  ProcessDocumentResponse,
  RegisterRequest,
  SummaryRequest,
  SummaryResponse,
  UploadedDocumentsResponse,
} from "../lib/api";

const TOKEN_KEY = "ai_educational_assistant_token";
const USER_KEY = "ai_educational_assistant_demo_user";
const STATE_KEY = "ai_educational_assistant_demo_state";

export class ApiError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

interface DemoDocument extends EducationalDocument {
  size_bytes: number;
  status: string;
}

interface DemoState {
  documents: DemoDocument[];
  questions: number;
}

function initialState(): DemoState {
  return {
    documents: [
      {
        document_id: "demo-doc-001",
        filename: "مبانی هوش مصنوعی.pdf",
        chunk_count: 42,
        page_count: 28,
        size_bytes: 1250000,
        status: "processed",
      },
      {
        document_id: "demo-doc-002",
        filename: "یادگیری ماشین.pdf",
        chunk_count: 56,
        page_count: 36,
        size_bytes: 1840000,
        status: "processed",
      },
      {
        document_id: "demo-doc-003",
        filename: "معماری نرم‌افزار.pdf",
        chunk_count: 31,
        page_count: 22,
        size_bytes: 970000,
        status: "processed",
      },
    ],
    questions: 18,
  };
}

let memoryState = initialState();

function readState(): DemoState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return memoryState;

    const parsed = JSON.parse(raw) as DemoState;

    if (!Array.isArray(parsed.documents) || typeof parsed.questions !== "number") {
      return memoryState;
    }

    memoryState = parsed;
    return memoryState;
  } catch {
    return memoryState;
  }
}

function writeState(state: DemoState): void {
  memoryState = state;

  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // The demo remains usable with in-memory data.
  }
}

function makeId(): string {
  return `demo-doc-${Date.now()}`;
}

function currentUser(): AuthUser | null {
  try {
    const raw = sessionStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

function saveUser(user: AuthUser, token: string): void {
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

function makeUser(
  email: string,
  firstName: string | null = null,
  lastName: string | null = null,
): AuthUser {
  const normalized = email.trim().toLowerCase();
  const username = normalized.split("@")[0] || "demo";

  return {
    user_id: `demo-user-${username}`,
    email: normalized,
    username,
    first_name: firstName,
    last_name: lastName,
    role: normalized.startsWith("admin@") ? "admin" : "user",
  };
}

function authResult(user: AuthUser): AuthResponse {
  const token = `demo-token-${user.user_id}`;
  saveUser(user, token);

  return {
    access_token: token,
    token_type: "bearer",
    user,
  };
}

export function getAuthToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function logout(): void {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  } catch {
    // Ignore unavailable session storage.
  }
}

export async function login(data: LoginRequest): Promise<AuthResponse> {
  if (!data.email?.trim() || !data.password?.trim()) {
    throw new ApiError("Email and password are required.", 400);
  }

  return authResult(makeUser(data.email));
}

export async function register(data: RegisterRequest): Promise<AuthResponse> {
  if (!data.email?.trim() || !data.password?.trim()) {
    throw new ApiError("Email and password are required.", 400);
  }

  return authResult(makeUser(data.email, data.first_name, data.last_name));
}

export async function getCurrentUser(): Promise<AuthUser> {
  if (!getAuthToken()) {
    throw new ApiError("Authentication required.", 401);
  }

  const user = currentUser();

  if (!user) {
    throw new ApiError("Demo session not found. Please sign in again.", 401);
  }

  return user;
}

export async function getUploadedDocuments(): Promise<UploadedDocumentsResponse> {
  const documents = readState().documents.map((doc) => ({
    document_id: doc.document_id,
    filename: doc.filename,
    size_bytes: doc.size_bytes,
    status: doc.status,
  }));

  return {
    documents,
    count: documents.length,
    message: "Demo sample documents",
  };
}

export async function getProcessedDocuments(): Promise<EducationalDocument[]> {
  return readState().documents.map(
    ({ document_id, filename, chunk_count, page_count }) => ({
      document_id,
      filename,
      chunk_count,
      page_count,
    }),
  );
}

export async function processDocument(file: File): Promise<ProcessDocumentResponse> {
  if (!file || !file.name.toLowerCase().endsWith(".pdf")) {
    throw new ApiError("Please select a PDF file.", 400);
  }

  const state = readState();
  const existing = state.documents.find((doc) => doc.filename === file.name);

  if (existing) {
    return {
      document_id: existing.document_id,
      filename: existing.filename,
      saved_as: existing.filename,
      chunk_count: existing.chunk_count,
      stored_count: existing.chunk_count,
      is_duplicate: true,
      message: "This sample file is already in the demo list.",
    };
  }

  const doc: DemoDocument = {
    document_id: makeId(),
    filename: file.name,
    chunk_count: 12,
    page_count: 8,
    size_bytes: file.size,
    status: "processed",
  };

  state.documents.unshift(doc);
  writeState(state);

  return {
    document_id: doc.document_id,
    filename: doc.filename,
    saved_as: doc.filename,
    chunk_count: doc.chunk_count,
    stored_count: doc.chunk_count,
    is_duplicate: false,
    message: "Demo upload completed. No PDF was sent to a server or processed by an AI model.",
  };
}

export async function deleteDocument(
  documentId: string,
): Promise<DeleteDocumentResponse> {
  const state = readState();
  const exists = state.documents.some((doc) => doc.document_id === documentId);

  if (!exists) {
    throw new ApiError("Document not found in demo data.", 404);
  }

  state.documents = state.documents.filter(
    (doc) => doc.document_id !== documentId,
  );
  writeState(state);

  return {
    success: true,
    message: "Demo document removed from this browser.",
    document_id: documentId,
    deletion_status: "completed",
    stage: "completed",
    attempts: 1,
    already_requested: false,
  };
}

export async function getDashboardStats(): Promise<DashboardStatsResponse> {
  return { questions: readState().questions };
}

export async function askQuestion(data: AskRequest): Promise<AskResponse> {
  const state = readState();
  state.questions += 1;
  writeState(state);

  const fa = data.language === "fa";
  const selected = state.documents.find(
    (doc) => doc.document_id === data.document_id,
  ) ?? state.documents[0];

  const answer = fa
    ? "این یک پاسخ نمونه در نسخهٔ نمایشی است. در نسخهٔ اصلی، پاسخ با بازیابی بخش‌های مرتبط از اسناد و استفاده از مدل زبانی تولید می‌شود. برای مشاهدهٔ عملکرد واقعی RAG باید Backend پروژه اجرا شود."
    : "This is a sample answer in the interactive demo. In the full application, relevant document chunks are retrieved and passed to a language model. Run the project backend to use the real RAG pipeline.";

  return {
    answer,
    context: fa
      ? "متن نمونه برای نمایش بخش بازیابی‌شده از سند."
      : "Sample context for demonstrating retrieved document content.",
    prompt: data.question,
    sources: selected
      ? [{
          source: selected.filename,
          filename: selected.filename,
          page: 3,
          chunk_number: 2,
        }]
      : [],
    retrieved_count: selected ? 1 : 0,
    conversation_id: "demo-conversation-001",
    message: "Demo response",
  };
}

export async function summarizeDocument(
  data: SummaryRequest,
): Promise<SummaryResponse> {
  const doc = readState().documents.find(
    (item) => item.document_id === data.document_id,
  );

  if (!doc) throw new ApiError("Document not found.", 404);

  return {
    document_id: doc.document_id,
    chunk_count: doc.chunk_count,
    summary_length: data.summary_length,
    summary: data.language === "fa"
      ? "این خلاصهٔ نمونه برای نمایش رابط ابزار آموزشی است. در نسخهٔ اصلی، محتوای سند با استفاده از مدل زبانی تحلیل و خلاصه می‌شود. مفاهیم اصلی، ارتباط میان موضوعات و نکات مهم سند در این بخش نمایش داده می‌شوند."
      : "This is a sample summary for demonstrating the educational tools interface. In the full application, the document is analyzed by a language model to identify its central ideas, important concepts, and relationships.",
    success: true,
    message: "Sample output",
  };
}

export async function extractKeyPoints(
  data: KeyPointsRequest,
): Promise<KeyPointsResponse> {
  const doc = readState().documents.find(
    (item) => item.document_id === data.document_id,
  );

  if (!doc) throw new ApiError("Document not found.", 404);

  const points = data.language === "fa"
    ? [
        "هوش مصنوعی به ساخت سامانه‌های هوشمند می‌پردازد.",
        "یادگیری ماشین یکی از شاخه‌های مهم هوش مصنوعی است.",
        "داده و الگوریتم در عملکرد مدل‌ها نقش اساسی دارند.",
        "ارزیابی مدل برای سنجش کیفیت نتایج ضروری است.",
        "استفاده از منابع معتبر باعث افزایش اعتمادپذیری می‌شود.",
      ]
    : [
        "Artificial intelligence focuses on intelligent systems.",
        "Machine learning is an important branch of AI.",
        "Data and algorithms shape model behavior.",
        "Model evaluation is essential for measuring quality.",
        "Reliable sources improve the trustworthiness of results.",
      ];

  return {
    document_id: doc.document_id,
    chunk_count: doc.chunk_count,
    points_count: Math.min(data.points_count, points.length),
    key_points: points.slice(0, data.points_count).map((p, i) => `${i + 1}. ${p}`).join("\n"),
  };
}

export async function generateMCQ(data: MCQRequest): Promise<MCQResponse> {
  const doc = readState().documents.find(
    (item) => item.document_id === data.document_id,
  );

  if (!doc) throw new ApiError("Document not found.", 404);

  const fa = data.language === "fa";
  const questions = Array.from(
    { length: Math.min(Math.max(data.question_count, 1), 10) },
    (_, index) => ({
      question: fa
        ? `سؤال نمونه شمارهٔ ${index + 1}: کدام گزینه دربارهٔ مفاهیم هوش مصنوعی درست است؟`
        : `Sample question ${index + 1}: Which statement about AI concepts is correct?`,
      options: fa
        ? {
            A: "تحلیل داده و یادگیری الگوها",
            B: "حذف کامل داده‌ها",
            C: "جایگزینی همهٔ الگوریتم‌ها با سخت‌افزار",
            D: "عدم نیاز به ارزیابی",
          }
        : {
            A: "Analyzing data and learning patterns",
            B: "Removing all data",
            C: "Replacing all algorithms with hardware",
            D: "Avoiding evaluation",
          },
      correct_answer: "A",
      explanation: fa
        ? "این پاسخ نمونه برای نمایش قالب آزمون است."
        : "This is a sample explanation for the quiz interface.",
    }),
  );

  return {
    document_id: doc.document_id,
    chunk_count: doc.chunk_count,
    requested_question_count: data.question_count,
    generated_question_count: questions.length,
    difficulty: data.difficulty,
    questions,
    success: true,
    message: "Sample quiz",
  };
}

export async function generateEssayQuestions(
  data: EssayRequest,
): Promise<EssayResponse> {
  const doc = readState().documents.find(
    (item) => item.document_id === data.document_id,
  );

  if (!doc) throw new ApiError("Document not found.", 404);

  const fa = data.language === "fa";
  const questions = Array.from(
    { length: Math.min(Math.max(data.question_count, 1), 10) },
    (_, index) => ({
      question: fa
        ? `سؤال تشریحی نمونه ${index + 1}: نقش داده‌ها در توسعهٔ سامانه‌های هوشمند را توضیح دهید.`
        : `Sample essay ${index + 1}: Explain the role of data in intelligent systems.`,
      suggested_answer: fa
        ? "داده‌ها مبنای تحلیل، یادگیری الگوها و ارزیابی عملکرد سامانه‌های هوشمند هستند."
        : "Data supports analysis, pattern learning, and performance evaluation in intelligent systems.",
      key_points: fa
        ? ["کیفیت داده", "یادگیری الگو", "ارزیابی"]
        : ["Data quality", "Pattern learning", "Evaluation"],
      difficulty: data.difficulty,
    }),
  );

  return {
    document_id: doc.document_id,
    chunk_count: doc.chunk_count,
    requested_question_count: data.question_count,
    generated_question_count: questions.length,
    difficulty: data.difficulty,
    questions,
    success: true,
    message: "Sample essay questions",
  };
}

export async function generateFlashcards(
  data: FlashcardsRequest,
): Promise<FlashcardsResponse> {
  const doc = readState().documents.find(
    (item) => item.document_id === data.document_id,
  );

  if (!doc) throw new ApiError("Document not found.", 404);

  const fa = data.language === "fa";
  const cards = Array.from(
    { length: Math.min(Math.max(data.card_count, 1), 10) },
    (_, index) => ({
      front: fa
        ? `مفهوم نمونه ${index + 1} چیست؟`
        : `What is sample concept ${index + 1}?`,
      back: fa
        ? "این پاسخ نمونه برای نمایش فلش‌کارت است."
        : "This is a sample answer for the flashcard interface.",
    }),
  );

  return {
    document_id: doc.document_id,
    chunk_count: doc.chunk_count,
    requested_card_count: data.card_count,
    generated_card_count: cards.length,
    difficulty: data.difficulty,
    flashcards: cards,
    success: true,
    message: "Sample flashcards",
  };
}

export async function getAdminStats(): Promise<AdminStatsResponse> {
  const docs = readState().documents;

  return {
    users: { total: 12 },
    documents: {
      total: docs.length + 8,
      uploaded: docs.length + 8,
      processing: 0,
      processed: docs.length + 8,
      by_status: {
        uploaded: 0,
        processing: 0,
        processed: docs.length + 8,
      },
    },
    conversations: { total: 24 },
    messages: { total: 86 },
  };
}

const sampleUsers: AdminUser[] = [
  {
    user_id: "demo-admin-001",
    username: "admin",
    email: "admin@demo.local",
    first_name: "Demo",
    last_name: "Admin",
    role: "admin",
    created_at: "2026-01-10T09:00:00Z",
  },
  {
    user_id: "demo-user-001",
    username: "student1",
    email: "student1@demo.local",
    first_name: "Sara",
    last_name: "Ahmadi",
    role: "user",
    created_at: "2026-02-14T10:30:00Z",
  },
  {
    user_id: "demo-user-002",
    username: "student2",
    email: "student2@demo.local",
    first_name: "Ali",
    last_name: "Karimi",
    role: "user",
    created_at: "2026-03-02T12:15:00Z",
  },
];

export async function getAdminUsers(
  skip = 0,
  limit = 10,
): Promise<AdminUsersResponse> {
  return {
    total: sampleUsers.length,
    skip,
    limit,
    users: sampleUsers.slice(skip, skip + limit),
  };
}
