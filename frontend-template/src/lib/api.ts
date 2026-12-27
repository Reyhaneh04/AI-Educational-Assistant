const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

const AUTH_TOKEN_KEY = "ai_educational_assistant_token";
export class ApiError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getAuthToken(): string | null {
  return sessionStorage.getItem(AUTH_TOKEN_KEY);
}

export function logout(): void {
  sessionStorage.removeItem(AUTH_TOKEN_KEY);
  clearAuthUserCache();
}

function saveAuthToken(token: string): void {
  if (!token || typeof token !== "string") {
    throw new Error("Invalid authentication token.");
  }

  sessionStorage.setItem(AUTH_TOKEN_KEY, token);
}

export interface AuthUser {
  user_id: string;
  email: string;
  username: string;
  first_name: string | null;
  last_name: string | null;
  role: "admin" | "user";
}

type CachedUserRequest = {
  token: string;
  promise: Promise<AuthUser>;
};

let currentUserCache: {
  token: string;
  user: AuthUser;
} | null = null;

let currentUserRequest: CachedUserRequest | null = null;

function clearAuthUserCache(): void {
  currentUserCache = null;
  currentUserRequest = null;
}

function setAuthUserCache(token: string, user: AuthUser): void {
  currentUserCache = { token, user };
  currentUserRequest = null;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: AuthUser;
}

export interface RegisterRequest {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export function register(data: RegisterRequest): Promise<AuthResponse> {
  return request<AuthResponse>("/auth/register", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  }).then((result) => {
    saveAuthToken(result.access_token);
    setAuthUserCache(result.access_token, result.user);
    return result;
  });
}

export function login(data: LoginRequest): Promise<AuthResponse> {
  return request<AuthResponse>("/auth/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  }).then((result) => {
    saveAuthToken(result.access_token);
    setAuthUserCache(result.access_token, result.user);
    return result;
  });
}

export function getCurrentUser(): Promise<AuthUser> {
  const token = getAuthToken();

  if (!token) {
    clearAuthUserCache();
    return Promise.reject(new ApiError("Authentication required.", 401));
  }

  if (currentUserCache?.token === token) {
    return Promise.resolve(currentUserCache.user);
  }

  if (currentUserRequest?.token === token) {
    return currentUserRequest.promise;
  }

  let requestPromise: Promise<AuthUser>;

  requestPromise = request<AuthUser>("/auth/me")
    .then((user) => {
      if (getAuthToken() === token) {
        setAuthUserCache(token, user);
      }

      return user;
    })
    .finally(() => {
      if (currentUserRequest?.promise === requestPromise) {
        currentUserRequest = null;
      }
    });

  currentUserRequest = {
    token,
    promise: requestPromise,
  };

  return requestPromise;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  const token = getAuthToken();

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorMessage = `API Error: ${response.status}`;

    try {
      const errorData = await response.json();
      errorMessage = errorData.detail || errorData.message || errorMessage;
    } catch {
      // Keep the default error message.
    }

    throw new ApiError(errorMessage, response.status);
  }

  return response.json() as Promise<T>;
}

export interface UploadedDocument {
  document_id: string;
  filename: string;
  size_bytes: number;
  status: string;
}

export interface UploadedDocumentsResponse {
  documents: UploadedDocument[];
  count: number;
  message: string;
}

export function getUploadedDocuments(): Promise<UploadedDocumentsResponse> {
  return request<UploadedDocumentsResponse>("/documents");
}

export interface ProcessDocumentResponse {
  document_id: string;
  filename: string;
  saved_as: string;
  chunk_count: number;
  stored_count: number;
  is_duplicate: boolean;
  message: string;
}

export interface AskRequest {
  question: string;
  top_k?: number;
  document_id?: string;
  conversation_id?: string;
  language: "fa" | "en";
}

export interface AskSource {
  source?: string;
  filename?: string;
  page?: number;
  chunk_number?: number;
}

export interface AskResponse {
  answer: string;
  context: string;
  prompt: string;
  sources: AskSource[];
  retrieved_count: number;
  conversation_id: string;
  message?: string;
}

export interface DashboardStatsResponse {
  questions: number;
}

export interface EducationalDocument {
  document_id: string;
  filename: string;
  chunk_count: number;
  page_count: number;
}

export function processDocument(
  file: File,
): Promise<ProcessDocumentResponse> {
  const formData = new FormData();
  formData.append("file", file);

  return request<ProcessDocumentResponse>("/documents/process", {
    method: "POST",
    body: formData,
  });
}

export function askQuestion(data: AskRequest): Promise<AskResponse> {
  return request<AskResponse>("/ask", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
}

export interface ProcessedDocumentsResponse {
  documents: EducationalDocument[];
  count: number;
  message: string;
}

export async function getProcessedDocuments(): Promise<EducationalDocument[]> {
  const response = await request<ProcessedDocumentsResponse>(
    "/documents/processed",
  );

  return response.documents;
}

export interface DeleteDocumentResponse {
  success: boolean;
  message: string;
  document_id: string;
  deletion_status: string;
  stage: string;
  attempts: number;
  already_requested: boolean;
}

export function deleteDocument(
  documentId: string,
): Promise<DeleteDocumentResponse> {
  return request<DeleteDocumentResponse>(
    `/documents/${encodeURIComponent(documentId)}`,
    { method: "DELETE" },
  );
}

export function getDashboardStats(): Promise<DashboardStatsResponse> {
  return request<DashboardStatsResponse>("/dashboard/stats");
}

export interface KeyPointsRequest {
  document_id: string;
  points_count: number;
    language: "fa" | "en";
}

export interface KeyPointsResponse {
  document_id: string;
  chunk_count: number;
  points_count: number;
  key_points: string;
}

export function extractKeyPoints(
  data: KeyPointsRequest,
): Promise<KeyPointsResponse> {
  return request<KeyPointsResponse>("/documents/key-points", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
}

// ==========================================
// EDUCATIONAL TOOLS API
// ==========================================

export interface SummaryRequest {
  document_id: string;
  summary_length: "short" | "medium" | "long";
    language: "fa" | "en";
}

export interface SummaryResponse {
  document_id: string;
  chunk_count: number;
  summary_length: string;
  summary: string;
  success?: boolean;
  message?: string;
}

export function summarizeDocument(
  data: SummaryRequest,
): Promise<SummaryResponse> {
  return request<SummaryResponse>("/documents/summarize", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
}

export interface MCQRequest {
  document_id: string;
  question_count: number;
  difficulty: "easy" | "medium" | "hard";
    language: "fa" | "en";
}

export interface MCQQuestion {
  question: string;
  options: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  correct_answer: string;
  explanation: string;
}

export interface MCQResponse {
  document_id: string;
  chunk_count: number;
  requested_question_count: number;
  generated_question_count: number;
  difficulty: string;
  questions: MCQQuestion[];
  success?: boolean;
  message?: string;
}

export function generateMCQ(data: MCQRequest): Promise<MCQResponse> {
  return request<MCQResponse>("/documents/generate-mcq", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
}

export interface EssayRequest {
  document_id: string;
  question_count: number;
  difficulty: "easy" | "medium" | "hard";
    language: "fa" | "en";
}

export interface EssayQuestion {
  question: string;
  suggested_answer: string;
  key_points: string[];
  difficulty: string;
}

export interface EssayResponse {
  document_id: string;
  chunk_count: number;
  requested_question_count: number;
  generated_question_count: number;
  difficulty: string;
  questions: EssayQuestion[];
  success?: boolean;
  message?: string;
}

export function generateEssayQuestions(
  data: EssayRequest,
): Promise<EssayResponse> {
  return request<EssayResponse>("/documents/essay-questions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
}

export interface FlashcardsRequest {
  document_id: string;
  card_count: number;
  difficulty: "easy" | "medium" | "hard";
    language: "fa" | "en";
}

export interface Flashcard {
  front: string;
  back: string;
}

export interface FlashcardsResponse {
  document_id: string;
  chunk_count: number;
  requested_card_count: number;
  generated_card_count: number;
  difficulty: string;
  flashcards: Flashcard[];
  success?: boolean;
  message?: string;
}

export function generateFlashcards(
  data: FlashcardsRequest,
): Promise<FlashcardsResponse> {
  return request<FlashcardsResponse>("/documents/generate-flashcards", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
}




// ============================================================
// ADMIN API
// ============================================================

export interface AdminStatsResponse {
  users: {
    total: number;
  };
  documents: {
    total: number;
    uploaded: number;
    processing: number;
    processed: number;
    by_status: Record<string, number>;
  };
  conversations: {
    total: number;
  };
  messages: {
    total: number;
  };
}

export interface AdminUser {
  user_id: string;
  username: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  role: "admin" | "user";
  created_at: string;
}

export interface AdminUsersResponse {
  total: number;
  skip: number;
  limit: number;
  users: AdminUser[];
}

export function getAdminStats(): Promise<AdminStatsResponse> {
  return request<AdminStatsResponse>("/admin/stats");
}

export function getAdminUsers(
  skip = 0,
  limit = 10,
): Promise<AdminUsersResponse> {
  const params = new URLSearchParams({
    skip: String(skip),
    limit: String(limit),
  });

  return request<AdminUsersResponse>(
    `/admin/users?${params.toString()}`,
  );
}
