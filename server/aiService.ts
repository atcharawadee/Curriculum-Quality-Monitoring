import fs from 'fs';
import OpenAI from 'openai';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const DEFAULT_BU_AI_BASE_URL = 'https://model.bu.ac.th/v1';
export const DEFAULT_BU_AI_MODEL = 'bu-nai/gemma-4-31b-it';
export const DEFAULT_BU_AI_TIMEOUT_MS = 30_000;

const AI_CONFIG_PATH = path.resolve(__dirname, '..', 'storage', 'ai-config.json');

// Permanently disallowed public external AI hosts (policy: never route to public providers)
const DISALLOWED_EXTERNAL_HOSTS = new Set([
  'api.openai.com',
  'api.anthropic.com',
  'generativelanguage.googleapis.com',
  'openrouter.ai',
  'api.groq.com',
  'api.together.xyz',
  'api.mistral.ai',
  'api.cohere.ai',
]);

export type PrivateAIErrorCode =
  | 'AI_DISABLED'
  | 'MISSING_API_KEY'
  | 'INVALID_API_KEY'
  | 'UNAUTHORIZED_REQUEST'
  | 'API_UNAVAILABLE'
  | 'NETWORK_TIMEOUT'
  | 'RATE_LIMIT_EXCEEDED'
  | 'INVALID_MODEL'
  | 'INVALID_REQUEST_FORMAT'
  | 'EMPTY_RESPONSE'
  | 'UNEXPECTED_RESPONSE'
  | 'DISALLOWED_ENDPOINT';

export class PrivateAIError extends Error {
  readonly code: PrivateAIErrorCode;
  readonly httpStatus: number;
  readonly userMessageTh: string;
  readonly retryable: boolean;

  constructor(params: {
    code: PrivateAIErrorCode;
    httpStatus: number;
    userMessageTh: string;
    technicalMessage: string;
    retryable: boolean;
  }) {
    super(redactSecrets(params.technicalMessage));
    this.name = 'PrivateAIError';
    this.code = params.code;
    this.httpStatus = params.httpStatus;
    this.userMessageTh = params.userMessageTh;
    this.retryable = params.retryable;
  }
}

export interface PrivateAINonSecretConfig {
  enabled: boolean;
  baseUrl: string;
  model: string;
  timeoutMs: number;
  updatedAt: string | null;
  updatedByEmail: string | null;
}

export interface PublicAIStatusSnapshot {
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

export interface AIUsageSummary {
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
}

export interface AIResponseResult {
  content: string;
  model: string;
  endpoint: string;
  generatedAt: string;
  usage: AIUsageSummary;
  disclaimerTh: string;
}

export interface AIConnectivityResult {
  connected: boolean;
  status: 'CONNECTED' | 'BLOCKED_MISSING_KEY' | 'UNAVAILABLE' | 'ERROR';
  endpoint: string;
  model: string;
  latencyMs: number;
  modelAvailable: boolean | null;
  replyPreview: string | null;
  errorCode: PrivateAIErrorCode | null;
  messageTh: string;
  checkedAt: string;
}

// ==================== SECRET REDACTION & ENDPOINT VALIDATION ====================

export function redactSecrets(input: string): string {
  let out = String(input ?? '');
  const envKey = process.env.BU_AI_API_KEY?.trim();
  if (envKey && envKey.length >= 6) {
    out = out.split(envKey).join('[REDACTED_API_KEY]');
  }
  out = out.replace(/Bearer\s+[A-Za-z0-9._\-+/=]{8,}/gi, 'Bearer [REDACTED]');
  out = out.replace(/\b(sk|bu|key)-[A-Za-z0-9_\-]{8,}\b/gi, '[REDACTED_KEY]');
  return out;
}

function getAllowedHosts(): string[] {
  const hosts = new Set<string>(['model.bu.ac.th']);
  const extra = process.env.BU_AI_ALLOWED_HOSTS?.trim();
  if (extra) {
    for (const raw of extra.split(',')) {
      const h = raw.trim().toLowerCase();
      if (h && !DISALLOWED_EXTERNAL_HOSTS.has(h)) {
        hosts.add(h);
      }
    }
  }
  return Array.from(hosts);
}

export function validatePrivateAIBaseUrl(rawUrl: string): string {
  const trimmed = String(rawUrl ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) {
    throw new PrivateAIError({
      code: 'DISALLOWED_ENDPOINT',
      httpStatus: 400,
      userMessageTh: 'กรุณาระบุ Base URL ของ Bangkok University Private AI API',
      technicalMessage: 'Empty BU AI base URL',
      retryable: false,
    });
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new PrivateAIError({
      code: 'DISALLOWED_ENDPOINT',
      httpStatus: 400,
      userMessageTh: 'รูปแบบ Base URL ของ Private AI API ไม่ถูกต้อง',
      technicalMessage: 'Invalid URL syntax for BU AI base URL',
      retryable: false,
    });
  }

  if (parsed.protocol !== 'https:') {
    throw new PrivateAIError({
      code: 'DISALLOWED_ENDPOINT',
      httpStatus: 400,
      userMessageTh: 'Private AI API ต้องเชื่อมต่อผ่าน HTTPS เท่านั้น',
      technicalMessage: `Disallowed protocol: ${parsed.protocol}`,
      retryable: false,
    });
  }

  if (parsed.username || parsed.password) {
    throw new PrivateAIError({
      code: 'DISALLOWED_ENDPOINT',
      httpStatus: 400,
      userMessageTh: 'ห้ามระบุข้อมูลรับรอง (Credentials) ใน URL ของ Private AI API',
      technicalMessage: 'Credentials embedded in URL are forbidden',
      retryable: false,
    });
  }

  const host = parsed.hostname.toLowerCase();
  if (DISALLOWED_EXTERNAL_HOSTS.has(host)) {
    throw new PrivateAIError({
      code: 'DISALLOWED_ENDPOINT',
      httpStatus: 400,
      userMessageTh:
        'ระบบไม่อนุญาตให้เชื่อมต่อผู้ให้บริการ AI สาธารณะภายนอก ต้องใช้ Bangkok University Private AI API เท่านั้น',
      technicalMessage: `Public external AI host rejected: ${host}`,
      retryable: false,
    });
  }

  const allowedHosts = getAllowedHosts();
  if (!allowedHosts.includes(host)) {
    throw new PrivateAIError({
      code: 'DISALLOWED_ENDPOINT',
      httpStatus: 400,
      userMessageTh: `โดเมน "${host}" ไม่อยู่ในรายการที่อนุญาตของ Bangkok University Private AI API (อนุญาต: ${allowedHosts.join(', ')})`,
      technicalMessage: `Host not in BU Private AI allowlist: ${host}`,
      retryable: false,
    });
  }

  return parsed.toString().replace(/\/+$/, '');
}

// ==================== CONFIGURATION MANAGEMENT (NON-SECRET ONLY) ====================

function loadPersistedNonSecretConfig(): Partial<PrivateAINonSecretConfig> {
  try {
    if (!fs.existsSync(AI_CONFIG_PATH)) return {};
    const raw = JSON.parse(fs.readFileSync(AI_CONFIG_PATH, 'utf8')) as Partial<
      PrivateAINonSecretConfig
    >;
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

export function getEffectiveAIConfig(): PrivateAINonSecretConfig {
  const persisted = loadPersistedNonSecretConfig();
  const envBaseUrl = process.env.BU_AI_BASE_URL?.trim();
  const envModel = process.env.BU_AI_MODEL?.trim();
  const envTimeout = Number(process.env.BU_AI_TIMEOUT_MS);

  const rawBaseUrl =
    (typeof persisted.baseUrl === 'string' && persisted.baseUrl.trim()) ||
    envBaseUrl ||
    DEFAULT_BU_AI_BASE_URL;

  let safeBaseUrl = DEFAULT_BU_AI_BASE_URL;
  try {
    safeBaseUrl = validatePrivateAIBaseUrl(rawBaseUrl);
  } catch {
    safeBaseUrl = DEFAULT_BU_AI_BASE_URL;
  }

  const model =
    (typeof persisted.model === 'string' && persisted.model.trim()) ||
    envModel ||
    DEFAULT_BU_AI_MODEL;

  const rawTimeout =
    typeof persisted.timeoutMs === 'number' && Number.isFinite(persisted.timeoutMs)
      ? persisted.timeoutMs
      : Number.isFinite(envTimeout) && envTimeout > 0
        ? envTimeout
        : DEFAULT_BU_AI_TIMEOUT_MS;

  const timeoutMs = Math.min(120_000, Math.max(5_000, Math.floor(rawTimeout)));

  return {
    enabled: typeof persisted.enabled === 'boolean' ? persisted.enabled : true,
    baseUrl: safeBaseUrl,
    model,
    timeoutMs,
    updatedAt: typeof persisted.updatedAt === 'string' ? persisted.updatedAt : null,
    updatedByEmail:
      typeof persisted.updatedByEmail === 'string' ? persisted.updatedByEmail : null,
  };
}

export function saveNonSecretAIConfig(params: {
  enabled: boolean;
  baseUrl: string;
  model: string;
  timeoutMs: number;
  actorEmail: string;
}): PrivateAINonSecretConfig {
  const safeBaseUrl = validatePrivateAIBaseUrl(params.baseUrl);
  const safeModel = String(params.model ?? '').trim();
  if (!safeModel || safeModel.length > 120 || !/^[A-Za-z0-9._:/-]+$/.test(safeModel)) {
    throw new PrivateAIError({
      code: 'INVALID_MODEL',
      httpStatus: 400,
      userMessageTh: 'ชื่อโมเดล AI ไม่ถูกต้อง (ตัวอย่างที่ถูกต้อง: bu-nai/gemma-4-31b-it)',
      technicalMessage: 'Invalid model identifier format',
      retryable: false,
    });
  }

  const safeTimeout = Math.min(
    120_000,
    Math.max(5_000, Math.floor(Number(params.timeoutMs) || DEFAULT_BU_AI_TIMEOUT_MS))
  );

  // Strictly non-secret fields only — API key is NEVER stored here
  const nextConfig: PrivateAINonSecretConfig = {
    enabled: Boolean(params.enabled),
    baseUrl: safeBaseUrl,
    model: safeModel,
    timeoutMs: safeTimeout,
    updatedAt: new Date().toISOString(),
    updatedByEmail: params.actorEmail,
  };

  fs.mkdirSync(path.dirname(AI_CONFIG_PATH), { recursive: true });
  fs.writeFileSync(AI_CONFIG_PATH, JSON.stringify(nextConfig, null, 2), 'utf8');
  return nextConfig;
}

export function isPrivateAIApiKeyConfigured(): boolean {
  const key = process.env.BU_AI_API_KEY?.trim() ?? '';
  return key.length > 0 && key !== 'YOUR_SECRET_KEY';
}

export function getPublicAIConfigStatus(): PublicAIStatusSnapshot {
  const cfg = getEffectiveAIConfig();
  return {
    provider: 'Bangkok University Private AI API',
    enabled: cfg.enabled,
    baseUrl: cfg.baseUrl,
    model: cfg.model,
    timeoutMs: cfg.timeoutMs,
    apiKeyConfigured: isPrivateAIApiKeyConfigured(),
    allowedHosts: getAllowedHosts(),
    updatedAt: cfg.updatedAt,
    updatedByEmail: cfg.updatedByEmail,
  };
}

// ==================== CENTRALIZED OPENAI-COMPATIBLE CLIENT ====================

export function getAIClient(override?: {
  baseUrl?: string;
  timeoutMs?: number;
}): { client: OpenAI; config: PrivateAINonSecretConfig } {
  const cfg = getEffectiveAIConfig();
  const baseUrl = override?.baseUrl
    ? validatePrivateAIBaseUrl(override.baseUrl)
    : cfg.baseUrl;
  const timeoutMs = override?.timeoutMs ?? cfg.timeoutMs;

  if (!isPrivateAIApiKeyConfigured()) {
    throw new PrivateAIError({
      code: 'MISSING_API_KEY',
      httpStatus: 503,
      userMessageTh:
        'ยังไม่ได้ตั้งค่า BU_AI_API_KEY ในสภาพแวดล้อมของเซิร์ฟเวอร์ กรุณาให้ผู้ดูแลระบบตั้งค่าคีย์ใน Environment Variables หรือ Secret Manager ก่อนใช้งาน AI',
      technicalMessage: 'Server environment variable BU_AI_API_KEY is not configured',
      retryable: false,
    });
  }

  const apiKey = process.env.BU_AI_API_KEY!.trim();

  // Disable automatic SDK retries so timeout & error taxonomy stay explicit and deterministic
  const client = new OpenAI({
    apiKey,
    baseURL: baseUrl,
    timeout: timeoutMs,
    maxRetries: 0,
  });

  return {
    client,
    config: {
      ...cfg,
      baseUrl,
      timeoutMs,
    },
  };
}

// ==================== ERROR MAPPING ====================

export function mapOpenAIErrorToPrivateAIError(err: unknown): PrivateAIError {
  if (err instanceof PrivateAIError) {
    return err;
  }

  const anyErr = err as {
    status?: number;
    code?: string;
    name?: string;
    message?: string;
    cause?: { code?: string; message?: string };
  };

  const status = typeof anyErr?.status === 'number' ? anyErr.status : undefined;
  const errCode = String(anyErr?.code ?? anyErr?.cause?.code ?? '').toUpperCase();
  const errName = String(anyErr?.name ?? '');
  const rawMsg = redactSecrets(String(anyErr?.message ?? 'Unknown AI error'));

  if (
    errName === 'APIConnectionTimeoutError' ||
    errName === 'AbortError' ||
    errCode === 'ETIMEDOUT' ||
    errCode === 'UND_ERR_CONNECT_TIMEOUT' ||
    /timeout|timed out/i.test(rawMsg)
  ) {
    return new PrivateAIError({
      code: 'NETWORK_TIMEOUT',
      httpStatus: 504,
      userMessageTh:
        'การเชื่อมต่อ Bangkok University Private AI API หมดเวลา (Timeout) กรุณาลองใหม่อีกครั้ง',
      technicalMessage: `Timeout calling BU Private AI API: ${rawMsg}`,
      retryable: true,
    });
  }

  if (status === 401) {
    return new PrivateAIError({
      code: 'INVALID_API_KEY',
      httpStatus: 502,
      userMessageTh:
        'การยืนยันตัวตนกับ Bangkok University Private AI API ไม่ผ่าน (API Key ไม่ถูกต้องหรือหมดอายุ) กรุณาตรวจสอบค่า BU_AI_API_KEY บนเซิร์ฟเวอร์',
      technicalMessage: `401 from BU Private AI API: ${rawMsg}`,
      retryable: false,
    });
  }

  if (status === 403) {
    return new PrivateAIError({
      code: 'UNAUTHORIZED_REQUEST',
      httpStatus: 502,
      userMessageTh:
        'บัญชีหรือสิทธิ์ของเซิร์ฟเวอร์ไม่ได้รับอนุญาตให้เรียกใช้งาน Bangkok University Private AI API',
      technicalMessage: `403 from BU Private AI API: ${rawMsg}`,
      retryable: false,
    });
  }

  if (status === 404 || /model.*not.*found|unknown model/i.test(rawMsg)) {
    return new PrivateAIError({
      code: 'INVALID_MODEL',
      httpStatus: 502,
      userMessageTh:
        'ไม่พบโมเดลที่กำหนด (bu-nai/gemma-4-31b-it) บน Bangkok University Private AI API กรุณาตรวจสอบการตั้งค่าโมเดล',
      technicalMessage: `Model error from BU Private AI API: ${rawMsg}`,
      retryable: false,
    });
  }

  if (status === 429) {
    return new PrivateAIError({
      code: 'RATE_LIMIT_EXCEEDED',
      httpStatus: 429,
      userMessageTh:
        'เกินขีดจำกัดการเรียกใช้งาน Bangkok University Private AI API ชั่วคราว กรุณารอสักครู่แล้วลองใหม่',
      technicalMessage: `429 rate limit from BU Private AI API: ${rawMsg}`,
      retryable: true,
    });
  }

  if (status === 400 || status === 422) {
    return new PrivateAIError({
      code: 'INVALID_REQUEST_FORMAT',
      httpStatus: 400,
      userMessageTh: 'รูปแบบคำขอที่ส่งไปยัง Private AI API ไม่ถูกต้อง กรุณาตรวจสอบข้อมูลและลองใหม่',
      technicalMessage: `${status} invalid request to BU Private AI API: ${rawMsg}`,
      retryable: false,
    });
  }

  if (
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    errName === 'APIConnectionError' ||
    errCode === 'ECONNREFUSED' ||
    errCode === 'ENOTFOUND' ||
    errCode === 'EAI_AGAIN' ||
    errCode === 'ECONNRESET' ||
    /fetch failed|connection error|ECONNREFUSED|ENOTFOUND/i.test(rawMsg)
  ) {
    return new PrivateAIError({
      code: 'API_UNAVAILABLE',
      httpStatus: 503,
      userMessageTh:
        'ไม่สามารถติดต่อ Bangkok University Private AI API (https://model.bu.ac.th/v1) ได้ในขณะนี้ ระบบจะไม่สลับไปยังผู้ให้บริการภายนอกโดยอัตโนมัติ กรุณาลองใหม่ภายหลัง',
      technicalMessage: `BU Private AI API unavailable (${status ?? errCode}): ${rawMsg}`,
      retryable: true,
    });
  }

  return new PrivateAIError({
    code: 'UNEXPECTED_RESPONSE',
    httpStatus: 502,
    userMessageTh:
      'ได้รับการตอบกลับที่ไม่คาดคิดจาก Bangkok University Private AI API กรุณาลองใหม่อีกครั้ง',
    technicalMessage: `Unexpected BU Private AI error: ${rawMsg}`,
    retryable: true,
  });
}

// ==================== CORE CHAT COMPLETIONS WRAPPER ====================

const SYSTEM_GOVERNANCE_RULES = [
  'คุณคือผู้ช่วยวิเคราะห์คุณภาพหลักสูตรสำหรับระบบ Curriculum Quality Monitoring ของมหาวิทยาลัยกรุงเทพ',
  'ข้อบังคับสำคัญ:',
  '1. ห้ามแต่งเติมหรือคาดเดาตัวเลขผลงานจริง (Actual), ค่าเป้าหมาย (Target), สถานะบรรลุผล, หรือจำนวนผลงานตีพิมพ์ที่ไม่มีอยู่ในข้อมูลที่ได้รับ',
  '2. หากข้อมูลใดระบุว่า "ไม่มีข้อมูล" (Pending) หรือ "ยังไม่กำหนดเป้าหมาย" (Target Not Set) ให้ระบุตรงตามความจริง ห้ามตีความเป็น 0',
  '3. รักษาการแยกข้อมูลระดับมหาวิทยาลัย (University), คณะ (Faculty), และหลักสูตร (Curriculum) ห้ามนำค่าของหลักสูตรมารวมเป็นค่ามหาวิทยาลัยเอง',
  '4. เนื้อหาทั้งหมดเป็น "ฉบับร่างเพื่อช่วยวิเคราะห์" ที่ผู้ใช้งานต้องตรวจสอบและยืนยันก่อนนำไปใช้เป็นข้อมูลทางการ',
  '5. ตอบเป็นภาษาไทยที่กระชับ เป็นทางการ ชัดเจน และอ้างอิงเฉพาะข้อมูลจริงที่ได้รับเท่านั้น',
].join('\n');

const DRAFT_DISCLAIMER_TH =
  'เนื้อหานี้สร้างเป็นฉบับร่างโดย Bangkok University Private AI (bu-nai/gemma-4-31b-it) เพื่อช่วยสรุปและวิเคราะห์เท่านั้น ไม่ได้แก้ไขข้อมูลจริงในระบบ ผู้ใช้งานต้องตรวจสอบความถูกต้องก่อนนำไปใช้งานทางการ';

export async function generateAIResponse(params: {
  prompt: string;
  systemInstruction?: string;
  temperature?: number;
  maxTokens?: number;
}): Promise<AIResponseResult> {
  const cfg = getEffectiveAIConfig();
  if (!cfg.enabled) {
    throw new PrivateAIError({
      code: 'AI_DISABLED',
      httpStatus: 503,
      userMessageTh: 'ผู้ดูแลระบบได้ปิดใช้งานบริการ Private AI ชั่วคราว',
      technicalMessage: 'Private AI integration disabled in admin config',
      retryable: false,
    });
  }

  const prompt = String(params.prompt ?? '').trim();
  if (!prompt || prompt.length > 24_000) {
    throw new PrivateAIError({
      code: 'INVALID_REQUEST_FORMAT',
      httpStatus: 400,
      userMessageTh: 'ข้อความคำขอต้องมีความยาวระหว่าง 1 ถึง 24,000 ตัวอักษร',
      technicalMessage: `Prompt length out of bounds: ${prompt.length}`,
      retryable: false,
    });
  }

  const { client, config } = getAIClient();
  const systemContent = params.systemInstruction
    ? `${SYSTEM_GOVERNANCE_RULES}\n\n${params.systemInstruction}`
    : SYSTEM_GOVERNANCE_RULES;

  try {
    const completion = await client.chat.completions.create({
      model: config.model,
      temperature:
        typeof params.temperature === 'number'
          ? Math.min(1, Math.max(0, params.temperature))
          : 0.2,
      max_tokens:
        typeof params.maxTokens === 'number'
          ? Math.min(2048, Math.max(64, Math.floor(params.maxTokens)))
          : 1024,
      messages: [
        { role: 'system', content: systemContent },
        { role: 'user', content: prompt },
      ],
    });

    const content = completion?.choices?.[0]?.message?.content?.trim() ?? '';
    if (!content) {
      throw new PrivateAIError({
        code: 'EMPTY_RESPONSE',
        httpStatus: 502,
        userMessageTh:
          'Bangkok University Private AI API ตอบกลับเป็นค่าว่าง กรุณาลองส่งคำขอใหม่อีกครั้ง',
        technicalMessage: 'Private AI API returned empty choices[0].message.content',
        retryable: true,
      });
    }

    return {
      content,
      model: completion.model || config.model,
      endpoint: config.baseUrl,
      generatedAt: new Date().toISOString(),
      usage: {
        promptTokens: completion.usage?.prompt_tokens ?? null,
        completionTokens: completion.usage?.completion_tokens ?? null,
        totalTokens: completion.usage?.total_tokens ?? null,
      },
      disclaimerTh: DRAFT_DISCLAIMER_TH,
    };
  } catch (err) {
    throw mapOpenAIErrorToPrivateAIError(err);
  }
}

// ==================== DOMAIN-SPECIFIC CENTRALIZED AI FUNCTIONS ====================

export async function analyzeIndicator(input: {
  indicatorCode: string;
  indicatorName: string;
  description?: string;
  unitName?: string;
  calculationMethod?: string;
  evaluationDirection?: string;
  applicableLevels?: string[];
}): Promise<AIResponseResult> {
  const prompt = [
    'โปรดวิเคราะห์คำนิยามและความชัดเจนของตัวชี้วัดต่อไปนี้ (ห้ามเปลี่ยนสูตรหรือกฎการคำนวณของระบบ):',
    `- รหัสตัวชี้วัด: ${input.indicatorCode}`,
    `- ชื่อตัวชี้วัด: ${input.indicatorName}`,
    `- คำอธิบาย: ${input.description || 'ไม่ระบุ'}`,
    `- หน่วยวัด: ${input.unitName || 'ไม่ระบุ'}`,
    `- วิธีการคำนวณ: ${input.calculationMethod || 'ไม่ระบุ'}`,
    `- ทิศทางการประเมิน: ${input.evaluationDirection || 'ไม่ระบุ'}`,
    `- ระดับที่ใช้ประเมิน: ${(input.applicableLevels ?? []).join(', ') || 'ไม่ระบุ'}`,
    '',
    'กรุณาสรุปเป็น 3 หัวข้อสั้น ๆ: (1) จุดแข็งของนิยามตัวชี้วัด (2) ประเด็นที่ควรระบุให้ชัดเจนเพิ่มเติมสำหรับผู้กรอกข้อมูล (3) ข้อแนะนำด้านหลักฐานประกอบที่เหมาะสม',
  ].join('\n');

  return generateAIResponse({
    prompt,
    systemInstruction:
      'วิเคราะห์ตัวชี้วัดระดับอุดมศึกษา (Module 4) โดยให้ข้อเสนอแนะเชิงคุณภาพเพื่อช่วยผู้ดูแลระบบตรวจสอบความชัดเจน',
    temperature: 0.2,
    maxTokens: 700,
  });
}

export async function summarizePerformance(input: {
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
}): Promise<AIResponseResult> {
  const rowsText = (input.highlights ?? [])
    .slice(0, 30)
    .map(
      (h, idx) =>
        `${idx + 1}. [${h.indicatorCode}] ${h.indicatorName} | ผลจริง: ${h.actualDisplay} | เป้าหมาย: ${h.targetDisplay} | สถานะ: ${h.evaluationStatus}${h.gapDisplay ? ` | ส่วนต่าง: ${h.gapDisplay}` : ''}`
    )
    .join('\n');

  const prompt = [
    `โปรดสรุปผลการดำเนินงานฉบับร่างสำหรับ: ${input.scopeLabel} (ปีการศึกษา ${input.academicYearBE}, ระดับ ${input.level})`,
    `สรุปตัวเลขเชิงปริมาณจากระบบ (ห้ามคำนวณใหม่หรือแก้ไขตัวเลข): ${JSON.stringify(input.metricsSummary)}`,
    rowsText ? `\nรายการตัวชี้วัดจากระบบ:\n${rowsText}` : '',
    '',
    'กรุณาเขียนสรุปผู้บริหารภาษาไทย 3 ส่วน: (1) ภาพรวมผลการดำเนินงานตามข้อมูลจริง (2) จุดเด่นที่บรรลุเป้าหมาย (3) ประเด็นที่ยังไม่บรรลุเป้าหมายหรือยังขาดข้อมูล/เป้าหมายที่ควรติดตาม',
  ].join('\n');

  return generateAIResponse({
    prompt,
    systemInstruction:
      'สรุปผลการดำเนินงานจากตัวเลขจริงที่ระบบคำนวณแล้ว (Module 5/7) ห้ามแต่งเติมตัวเลขใหม่และห้ามแทนที่ค่า Pending ด้วย 0',
    temperature: 0.2,
    maxTokens: 900,
  });
}

export async function analyzeEvidence(input: {
  documentTitle: string;
  fileName?: string;
  categoryName?: string;
  level?: string;
  academicYearBE?: number;
  description?: string;
  linkedIndicators?: string[];
}): Promise<AIResponseResult> {
  const prompt = [
    'โปรดช่วยสรุปและเสนอแนะการจัดหมวดหมู่สำหรับเอกสารหลักฐานต่อไปนี้ (เพื่อช่วยผู้ตรวจสอบพิจารณาเท่านั้น):',
    `- ชื่อเอกสาร: ${input.documentTitle}`,
    `- ชื่อไฟล์: ${input.fileName || 'ไม่ระบุ'}`,
    `- หมวดหมู่ปัจจุบัน: ${input.categoryName || 'ไม่ระบุ'}`,
    `- ระดับองค์กร: ${input.level || 'ไม่ระบุ'} | ปีการศึกษา: ${input.academicYearBE ?? 'ไม่ระบุ'}`,
    `- รายละเอียดเพิ่มเติม: ${input.description || 'ไม่ระบุ'}`,
    `- ตัวชี้วัดที่เชื่อมโยง: ${(input.linkedIndicators ?? []).join(', ') || 'ยังไม่ได้เชื่อมโยง'}`,
    '',
    'กรุณาสรุป: (1) สรุปใจความสำคัญของเอกสารหลักฐานจากข้อมูลเมตาที่ระบุ (2) คำสำคัญ/แท็กแนะนำสำหรับการสืบค้น (3) รายการตรวจสอบความครบถ้วนก่อนอนุมัติ (Verify)',
  ].join('\n');

  return generateAIResponse({
    prompt,
    systemInstruction:
      'ช่วยสรุปและจัดหมวดหมู่หลักฐานประกอบการประกันคุณภาพ (Module 6) ห้ามอนุมัติเอกสารแทนผู้ตรวจสอบ',
    temperature: 0.2,
    maxTokens: 600,
  });
}

export async function generateReportSummary(input: {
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
}): Promise<AIResponseResult> {
  const kpiLines = input.kpis
    .slice(0, 12)
    .map((k) => `- ${k.label}: ${k.value}${k.subtext ? ` (${k.subtext})` : ''}`)
    .join('\n');

  const rowLines = input.sampleRows
    .slice(0, 25)
    .map(
      (r, idx) =>
        `${idx + 1}. ${r.code ? `[${r.code}] ` : ''}${r.name}` +
        (r.actual !== undefined ? ` | ผลจริง: ${r.actual}` : '') +
        (r.target !== undefined ? ` | เป้าหมาย: ${r.target}` : '') +
        (r.status ? ` | สถานะ: ${r.status}` : '') +
        (r.note ? ` | หมายเหตุ: ${r.note}` : '')
    )
    .join('\n');

  const prompt = [
    `โปรดร่าง "บทสรุปผู้บริหาร (Executive Narrative Draft)" สำหรับรายงานทางการต่อไปนี้:`,
    `- ชื่อรายงาน: ${input.reportTitleTh} (${input.reportCode})`,
    `- ปีการศึกษา: ${input.academicYearLabel}`,
    `- ขอบเขตข้อมูล: ${input.scopeSummaryTh}`,
    '',
    'ตัวชี้วัดสรุปจริงจากระบบ (KPIs):',
    kpiLines || '- ไม่มีข้อมูล KPI',
    '',
    'รายการข้อมูลสำคัญในรายงาน:',
    rowLines || '- ไม่มีรายการข้อมูลในขอบเขตที่เลือก',
    '',
    'กรุณาจัดทำบทสรุปผู้บริหารภาษาไทยที่เป็นทางการ แบ่งเป็น 3 ย่อหน้าสั้น ๆ: (1) บทสรุปภาพรวม (2) ข้อค้นพบสำคัญจากข้อมูลจริง (3) ข้อเสนอแนะเชิงบริหารและประเด็นที่ควรติดตาม โดยอ้างอิงเฉพาะตัวเลขที่ปรากฏข้างต้นเท่านั้น',
  ].join('\n');

  return generateAIResponse({
    prompt,
    systemInstruction:
      'จัดทำบทสรุปผู้บริหารฉบับร่างสำหรับรายงานใน Module 8 โดยใช้เฉพาะข้อมูลจริงจากรายงาน ห้ามสร้างตัวเลขใหม่หรือคำนวณคะแนนรวมเอง',
    temperature: 0.2,
    maxTokens: 1000,
  });
}

// ==================== LIVE CONNECTIVITY & AUTH VERIFICATION ====================

export async function checkAIConnectivity(): Promise<AIConnectivityResult> {
  const startedAt = Date.now();
  const cfg = getEffectiveAIConfig();
  const checkedAt = new Date().toISOString();

  if (!isPrivateAIApiKeyConfigured()) {
    return {
      connected: false,
      status: 'BLOCKED_MISSING_KEY',
      endpoint: cfg.baseUrl,
      model: cfg.model,
      latencyMs: Date.now() - startedAt,
      modelAvailable: null,
      replyPreview: null,
      errorCode: 'MISSING_API_KEY',
      messageTh:
        'ยังไม่สามารถทดสอบการเชื่อมต่อได้ เนื่องจากยังไม่ได้ตั้งค่า BU_AI_API_KEY ในสภาพแวดล้อมของเซิร์ฟเวอร์ (Blocked)',
      checkedAt,
    };
  }

  try {
    const { client, config } = getAIClient();

    let modelAvailable: boolean | null = null;
    try {
      const modelsPage = await client.models.list();
      const ids = modelsPage.data.map((m) => m.id);
      if (ids.length > 0) {
        modelAvailable = ids.includes(config.model);
      }
    } catch {
      // Some OpenAI-compatible gateways restrict /models; proceed to Chat Completions check
      modelAvailable = null;
    }

    const completion = await client.chat.completions.create({
      model: config.model,
      max_tokens: 32,
      temperature: 0,
      messages: [
        {
          role: 'user',
          content: 'Respond with OK only.',
        },
      ],
    });

    const reply = completion?.choices?.[0]?.message?.content?.trim() ?? '';
    if (!reply) {
      throw new PrivateAIError({
        code: 'EMPTY_RESPONSE',
        httpStatus: 502,
        userMessageTh: 'เชื่อมต่อปลายทางได้แต่โมเดลตอบกลับเป็นค่าว่าง',
        technicalMessage: 'Empty content from connectivity check',
        retryable: true,
      });
    }

    return {
      connected: true,
      status: 'CONNECTED',
      endpoint: config.baseUrl,
      model: completion.model || config.model,
      latencyMs: Date.now() - startedAt,
      modelAvailable: modelAvailable ?? true,
      replyPreview: reply.slice(0, 80),
      errorCode: null,
      messageTh: `เชื่อมต่อ Bangkok University Private AI API (${config.model}) สำเร็จ`,
      checkedAt,
    };
  } catch (err) {
    const mapped = mapOpenAIErrorToPrivateAIError(err);
    return {
      connected: false,
      status:
        mapped.code === 'API_UNAVAILABLE' || mapped.code === 'NETWORK_TIMEOUT'
          ? 'UNAVAILABLE'
          : 'ERROR',
      endpoint: cfg.baseUrl,
      model: cfg.model,
      latencyMs: Date.now() - startedAt,
      modelAvailable: mapped.code === 'INVALID_MODEL' ? false : null,
      replyPreview: null,
      errorCode: mapped.code,
      messageTh: mapped.userMessageTh,
      checkedAt,
    };
  }
}
