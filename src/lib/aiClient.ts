import { auth } from './firebase';

export interface PrivateAIStatusSnapshot {
  provider: string;
  enabled: boolean;
  baseUrl: string;
  model: string;
  timeoutMs: number;
  apiKeyConfigured: boolean;
  allowedHosts: string[];
  updatedAt: string | null;
  updatedByEmail: string | null;
}

export interface PrivateAIConnectivityResult {
  connected: boolean;
  status: 'CONNECTED' | 'BLOCKED_MISSING_KEY' | 'UNAVAILABLE' | 'ERROR';
  endpoint: string;
  model: string;
  latencyMs: number;
  modelAvailable: boolean | null;
  replyPreview: string | null;
  errorCode: string | null;
  messageTh: string;
  checkedAt: string;
}

export interface PrivateAIResponseResult {
  content: string;
  model: string;
  endpoint: string;
  generatedAt: string;
  usage: {
    promptTokens: number | null;
    completionTokens: number | null;
    totalTokens: number | null;
  };
  disclaimerTh: string;
}

export class PrivateAIClientError extends Error {
  readonly code: string;
  readonly retryable: boolean;

  constructor(message: string, code = 'UNEXPECTED_RESPONSE', retryable = false) {
    super(message);
    this.name = 'PrivateAIClientError';
    this.code = code;
    this.retryable = retryable;
  }
}

async function getBearerAuthHeaders(): Promise<Record<string, string>> {
  const user = auth?.currentUser;
  if (!user) {
    throw new PrivateAIClientError(
      'กรุณาเข้าสู่ระบบก่อนใช้งาน Bangkok University Private AI',
      'UNAUTHORIZED_REQUEST',
      false
    );
  }
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
}

async function handleApiResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    throw new PrivateAIClientError(
      'เซิร์ฟเวอร์ตอบกลับในรูปแบบที่ไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง',
      'UNEXPECTED_RESPONSE',
      true
    );
  }

  if (!res.ok) {
    const msg =
      typeof json.error === 'string'
        ? json.error
        : typeof json.messageTh === 'string'
          ? json.messageTh
          : 'ไม่สามารถติดต่อ Bangkok University Private AI API ได้ในขณะนี้';
    const code =
      typeof json.code === 'string'
        ? json.code
        : typeof json.errorCode === 'string'
          ? json.errorCode
          : 'API_UNAVAILABLE';
    const retryable = Boolean(json.retryable);
    throw new PrivateAIClientError(msg, code, retryable);
  }

  return json as unknown as T;
}

export async function getPrivateAIStatus(): Promise<PrivateAIStatusSnapshot> {
  const headers = await getBearerAuthHeaders();
  const res = await fetch('/api/ai/status', { method: 'GET', headers });
  return handleApiResponse<PrivateAIStatusSnapshot>(res);
}

export async function savePrivateAIConfig(params: {
  enabled: boolean;
  baseUrl: string;
  model: string;
  timeoutMs: number;
}): Promise<PrivateAIStatusSnapshot> {
  const headers = await getBearerAuthHeaders();
  const res = await fetch('/api/ai/config', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  return handleApiResponse<PrivateAIStatusSnapshot>(res);
}

export async function testPrivateAIConnection(): Promise<PrivateAIConnectivityResult> {
  const headers = await getBearerAuthHeaders();
  const res = await fetch('/api/ai/test-connection', {
    method: 'POST',
    headers,
  });
  const text = await res.text();
  try {
    return JSON.parse(text) as PrivateAIConnectivityResult;
  } catch {
    throw new PrivateAIClientError(
      'ไม่สามารถอ่านผลทดสอบการเชื่อมต่อ Private AI API ได้',
      'UNEXPECTED_RESPONSE',
      true
    );
  }
}

export async function requestAnalyzeIndicator(payload: {
  indicatorCode: string;
  indicatorName: string;
  description?: string;
  unitName?: string;
  calculationMethod?: string;
  evaluationDirection?: string;
  applicableLevels?: string[];
}): Promise<PrivateAIResponseResult> {
  const headers = await getBearerAuthHeaders();
  const res = await fetch('/api/ai/generate', {
    method: 'POST',
    headers,
    body: JSON.stringify({ task: 'analyze-indicator', payload }),
  });
  return handleApiResponse<PrivateAIResponseResult>(res);
}

export async function requestSummarizePerformance(payload: {
  scopeLabel: string;
  academicYearBE: number;
  level: string;
  metricsSummary: Record<string, unknown>;
  highlights?: Array<{
    indicatorCode: string;
    indicatorName: string;
    actualDisplay: string;
    targetDisplay: string;
    evaluationStatus: string;
    gapDisplay?: string;
  }>;
}): Promise<PrivateAIResponseResult> {
  const headers = await getBearerAuthHeaders();
  const res = await fetch('/api/ai/generate', {
    method: 'POST',
    headers,
    body: JSON.stringify({ task: 'summarize-performance', payload }),
  });
  return handleApiResponse<PrivateAIResponseResult>(res);
}

export async function requestAnalyzeEvidence(payload: {
  documentTitle: string;
  fileName?: string;
  categoryName?: string;
  level?: string;
  academicYearBE?: number;
  description?: string;
  linkedIndicators?: string[];
}): Promise<PrivateAIResponseResult> {
  const headers = await getBearerAuthHeaders();
  const res = await fetch('/api/ai/generate', {
    method: 'POST',
    headers,
    body: JSON.stringify({ task: 'analyze-evidence', payload }),
  });
  return handleApiResponse<PrivateAIResponseResult>(res);
}

export async function requestGenerateReportSummary(payload: {
  reportTitleTh: string;
  reportCode: string;
  academicYearLabel: string;
  scopeSummaryTh: string;
  kpis: Array<{ label: string; value: string; subtext?: string }>;
  sampleRows: Array<{
    code?: string;
    name: string;
    actual?: string;
    target?: string;
    status?: string;
    note?: string;
  }>;
}): Promise<PrivateAIResponseResult> {
  const headers = await getBearerAuthHeaders();
  const res = await fetch('/api/ai/generate', {
    method: 'POST',
    headers,
    body: JSON.stringify({ task: 'report-summary', payload }),
  });
  return handleApiResponse<PrivateAIResponseResult>(res);
}
