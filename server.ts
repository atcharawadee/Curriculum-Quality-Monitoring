import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  analyzeEvidence,
  analyzeIndicator,
  checkAIConnectivity,
  generateAIResponse,
  generateReportSummary,
  getPublicAIConfigStatus,
  PrivateAIError,
  redactSecrets,
  saveNonSecretAIConfig,
  summarizePerformance,
} from './server/aiService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const STORAGE_ROOT = path.resolve(__dirname, 'storage', 'evidence');
const BOOTSTRAP_ADMIN_EMAIL = 'atcharawadee.j@bu.ac.th';

// Load Firebase project configuration (public web config from firebase-applet-config.json)
interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId: string;
  storageBucket?: string;
}

const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
const firebaseConfig: FirebaseAppletConfig = JSON.parse(
  fs.readFileSync(firebaseConfigPath, 'utf8')
) as FirebaseAppletConfig;

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const DEFAULT_ALLOWED_EXTENSIONS = [
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.txt',
  '.csv',
];

const DEFAULT_MAX_FILE_SIZE_MB = 25;

// Permanently blocked dangerous / executable extensions regardless of config
const BLOCKED_DANGEROUS_EXTENSIONS = new Set([
  '.exe',
  '.msi',
  '.bat',
  '.cmd',
  '.sh',
  '.bash',
  '.ps1',
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.php',
  '.phtml',
  '.html',
  '.htm',
  '.xhtml',
  '.svg',
  '.dll',
  '.so',
  '.dylib',
  '.jar',
  '.war',
  '.com',
  '.vbs',
  '.vbe',
  '.wsf',
  '.scr',
  '.pif',
  '.hta',
  '.py',
  '.rb',
  '.pl',
  '.apk',
  '.dmg',
  '.app',
  '.reg',
]);

// Canonical MIME mapping per safe extension
const ALLOWED_MIME_BY_EXT: Record<string, string[]> = {
  '.pdf': ['application/pdf'],
  '.doc': ['application/msword', 'application/octet-stream'],
  '.docx': [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip',
    'application/octet-stream',
  ],
  '.xls': ['application/vnd.ms-excel', 'application/octet-stream'],
  '.xlsx': [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/zip',
    'application/octet-stream',
  ],
  '.ppt': ['application/vnd.ms-powerpoint', 'application/octet-stream'],
  '.pptx': [
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/zip',
    'application/octet-stream',
  ],
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.png': ['image/png'],
  '.webp': ['image/webp'],
  '.txt': ['text/plain'],
  '.csv': [
    'text/csv',
    'text/plain',
    'application/csv',
    'application/vnd.ms-excel',
  ],
};

const INLINE_PREVIEWABLE_EXTS = new Set([
  '.pdf',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.txt',
  '.csv',
]);

// ==================== FIREBASE ID TOKEN VERIFICATION ====================

interface CachedCerts {
  certs: Record<string, string>;
  expiresAt: number;
}

let certCache: CachedCerts | null = null;

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache && certCache.expiresAt > now) {
    return certCache.certs;
  }

  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new Error('Failed to fetch Firebase public signing certificates');
  }
  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 300_000;
  certCache = { certs, expiresAt: now + Math.max(60_000, ttlMs - 30_000) };
  return certs;
}

function base64UrlToBuffer(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  rawToken: string;
}

async function verifyFirebaseBearerToken(
  req: Request
): Promise<VerifiedFirebaseToken | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(base64UrlToBuffer(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(base64UrlToBuffer(parts[1]).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };

    if (header.alg !== 'RS256' || !header.kid) return null;
    if (payload.aud !== firebaseConfig.projectId) return null;
    if (
      payload.iss !==
      `https://securetoken.google.com/${firebaseConfig.projectId}`
    ) {
      return null;
    }
    if (!payload.sub || typeof payload.sub !== 'string') return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
      return null;
    }

    const certs = await fetchGooglePublicCerts();
    const certPem = certs[header.kid];
    if (!certPem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const signatureBuf = base64UrlToBuffer(parts[2]);
    if (!verifier.verify(certPem, signatureBuf)) {
      return null;
    }

    if (!payload.email || payload.email_verified !== true) {
      return null;
    }

    return {
      uid: payload.sub,
      email: payload.email.toLowerCase(),
      emailVerified: true,
      rawToken: token,
    };
  } catch {
    return null;
  }
}

// ==================== FIRESTORE REST API HELPER (CALLER-SCOPED) ====================

interface FirestoreRestValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  nullValue?: null;
  arrayValue?: { values?: FirestoreRestValue[] };
  mapValue?: { fields?: Record<string, FirestoreRestValue> };
}

function decodeFirestoreValue(val?: FirestoreRestValue): unknown {
  if (!val) return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue?.values ?? []).map((v) => decodeFirestoreValue(v));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue?.fields ?? {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

async function fetchFirestoreDocAsCaller(
  collectionName: string,
  docId: string,
  idToken: string
): Promise<{ status: number; data: Record<string, unknown> | null }> {
  const safeCol = encodeURIComponent(collectionName);
  const safeDoc = encodeURIComponent(docId);
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(
    firebaseConfig.firestoreDatabaseId
  )}/documents/${safeCol}/${safeDoc}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${idToken}`,
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    return { status: res.status, data: null };
  }

  const json = (await res.json()) as {
    fields?: Record<string, FirestoreRestValue>;
  };
  const decoded: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(json.fields ?? {})) {
    decoded[k] = decodeFirestoreValue(v);
  }
  return { status: 200, data: decoded };
}

async function isVerifiedAdminCaller(
  caller: VerifiedFirebaseToken
): Promise<boolean> {
  if (caller.email === BOOTSTRAP_ADMIN_EMAIL && caller.emailVerified) {
    return true;
  }
  const userRes = await fetchFirestoreDocAsCaller(
    'users',
    caller.uid,
    caller.rawToken
  );
  if (userRes.status !== 200 || !userRes.data) return false;
  return userRes.data.isActive === true && userRes.data.role === 'admin';
}

async function isVerifiedActiveUserCaller(
  caller: VerifiedFirebaseToken
): Promise<boolean> {
  if (caller.email === BOOTSTRAP_ADMIN_EMAIL && caller.emailVerified) {
    return true;
  }
  const userRes = await fetchFirestoreDocAsCaller(
    'users',
    caller.uid,
    caller.rawToken
  );
  if (userRes.status !== 200 || !userRes.data) return false;
  return userRes.data.isActive === true;
}

// ==================== FILE SIGNATURE & SAFETY VALIDATION ====================

const SAFE_SEGMENT_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const SAFE_YEAR_REGEX = /^[0-9]{4}$/;
const ALLOWED_LEVELS = new Set(['UNIVERSITY', 'FACULTY', 'CURRICULUM']);

function hasExecutableSignature(buf: Buffer): boolean {
  if (buf.length < 2) return false;
  // Windows PE / DOS MZ executable
  if (buf[0] === 0x4d && buf[1] === 0x5a) return true;
  // Linux ELF binary
  if (
    buf.length >= 4 &&
    buf[0] === 0x7f &&
    buf[1] === 0x45 &&
    buf[2] === 0x4c &&
    buf[3] === 0x46
  ) {
    return true;
  }
  // Shell script shebang
  if (buf[0] === 0x23 && buf[1] === 0x21) return true;
  // Mach-O binary
  if (
    buf.length >= 4 &&
    ((buf[0] === 0xfe && buf[1] === 0xed && buf[2] === 0xfa && (buf[3] === 0xce || buf[3] === 0xcf)) ||
      (buf[0] === 0xcf && buf[1] === 0xfa && buf[2] === 0xed && buf[3] === 0xfe))
  ) {
    return true;
  }
  return false;
}

function validateMagicBytes(buf: Buffer, ext: string): string | null {
  if (buf.length === 0) {
    return 'ไฟล์มีขนาด 0 ไบต์ ไม่สามารถอัปโหลดไฟล์ว่างได้';
  }
  if (hasExecutableSignature(buf)) {
    return 'ตรวจพบโครงสร้างไฟล์ Executable ที่เป็นอันตราย ระบบปฏิเสธการอัปโหลด';
  }

  if (ext === '.pdf') {
    const head = buf.subarray(0, 5).toString('ascii');
    if (head !== '%PDF-') {
      return 'เนื้อหาไฟล์ไม่ตรงกับรูปแบบ PDF (%PDF-)';
    }
  } else if (ext === '.png') {
    if (
      buf.length < 8 ||
      buf[0] !== 0x89 ||
      buf[1] !== 0x50 ||
      buf[2] !== 0x4e ||
      buf[3] !== 0x47
    ) {
      return 'เนื้อหาไฟล์ไม่ตรงกับรูปแบบรูปภาพ PNG';
    }
  } else if (ext === '.jpg' || ext === '.jpeg') {
    if (buf.length < 3 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) {
      return 'เนื้อหาไฟล์ไม่ตรงกับรูปแบบรูปภาพ JPEG';
    }
  } else if (ext === '.webp') {
    if (
      buf.length < 12 ||
      buf.subarray(0, 4).toString('ascii') !== 'RIFF' ||
      buf.subarray(8, 12).toString('ascii') !== 'WEBP'
    ) {
      return 'เนื้อหาไฟล์ไม่ตรงกับรูปแบบรูปภาพ WEBP';
    }
  } else if (ext === '.docx' || ext === '.xlsx' || ext === '.pptx') {
    if (buf.length < 4 || buf[0] !== 0x50 || buf[1] !== 0x4b) {
      return `เนื้อหาไฟล์ไม่ตรงกับรูปแบบเอกสาร Microsoft Office (${ext})`;
    }
  } else if (ext === '.doc' || ext === '.xls' || ext === '.ppt') {
    // Legacy OLE2 Compound Document or OOXML zip
    const isOle2 =
      buf.length >= 4 &&
      buf[0] === 0xd0 &&
      buf[1] === 0xcf &&
      buf[2] === 0x11 &&
      buf[3] === 0xe0;
    const isZip = buf.length >= 2 && buf[0] === 0x50 && buf[1] === 0x4b;
    const isRtf = buf.subarray(0, 5).toString('ascii') === '{\\rtf';
    if (!isOle2 && !isZip && !isRtf) {
      return `เนื้อหาไฟล์ไม่ตรงกับรูปแบบเอกสาร ${ext}`;
    }
  }

  return null;
}

function resolveConfinedStoragePath(relativeStoragePath: string): string | null {
  const normalized = relativeStoragePath.replace(/^evidence\//, '');
  const resolved = path.resolve(STORAGE_ROOT, normalized);
  if (!resolved.startsWith(STORAGE_ROOT + path.sep)) {
    return null;
  }
  return resolved;
}

// ==================== EXPRESS APPLICATION ====================

async function startServer() {
  fs.mkdirSync(STORAGE_ROOT, { recursive: true });

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Health endpoint (no sensitive info)
  app.get('/api/evidence/health', (_req: Request, res: Response) => {
    res.json({ ok: true, storageMode: 'authenticated-vault' });
  });

  // Protected Binary Evidence Upload Endpoint
  app.post(
    '/api/evidence/upload',
    express.raw({ type: 'application/octet-stream', limit: '55mb' }),
    async (req: Request, res: Response) => {
      try {
        const caller = await verifyFirebaseBearerToken(req);
        if (!caller) {
          res.status(401).json({
            error: 'กรุณาเข้าสู่ระบบด้วยบัญชีที่ยืนยันตัวตนแล้วก่อนอัปโหลดไฟล์',
          });
          return;
        }

        const isAdmin = await isVerifiedAdminCaller(caller);
        if (!isAdmin) {
          res.status(403).json({
            error: 'ไม่มีสิทธิ์อัปโหลดเอกสารหลักฐาน (สงวนสิทธิ์เฉพาะผู้ดูแลระบบ)',
          });
          return;
        }

        const academicYearId = String(req.headers['x-evidence-year'] ?? '').trim();
        const level = String(req.headers['x-evidence-level'] ?? '')
          .trim()
          .toUpperCase();
        const evidenceId = String(req.headers['x-evidence-id'] ?? '').trim();
        const versionId = String(req.headers['x-version-id'] ?? '').trim();
        const encodedFileName = String(req.headers['x-file-name'] ?? '').trim();
        const mimeType = String(req.headers['x-mime-type'] ?? '')
          .trim()
          .toLowerCase();

        if (!SAFE_YEAR_REGEX.test(academicYearId)) {
          res.status(400).json({ error: 'รหัสปีการศึกษาไม่ถูกต้อง' });
          return;
        }
        if (!ALLOWED_LEVELS.has(level)) {
          res.status(400).json({ error: 'ระดับองค์กรไม่ถูกต้อง' });
          return;
        }
        if (
          !SAFE_SEGMENT_REGEX.test(evidenceId) ||
          !SAFE_SEGMENT_REGEX.test(versionId)
        ) {
          res.status(400).json({ error: 'รหัสอ้างอิงเอกสารหรือเวอร์ชันไม่ถูกต้อง' });
          return;
        }

        let originalFileName = '';
        try {
          originalFileName = decodeURIComponent(encodedFileName).trim();
        } catch {
          res.status(400).json({ error: 'ชื่อไฟล์ไม่ถูกต้อง' });
          return;
        }

        if (!originalFileName || originalFileName.length > 240) {
          res.status(400).json({ error: 'ชื่อไฟล์ต้องมีความยาว 1–240 ตัวอักษร' });
          return;
        }

        const ext = path.extname(originalFileName).toLowerCase();
        if (!ext || BLOCKED_DANGEROUS_EXTENSIONS.has(ext)) {
          res.status(400).json({
            error: `ไม่อนุญาตให้อัปโหลดไฟล์นามสกุล "${ext || '(ไม่ระบุ)'}" เนื่องจากเหตุผลด้านความปลอดภัย`,
          });
          return;
        }

        // Load System Configuration from Firestore (if configured)
        let allowedExts = DEFAULT_ALLOWED_EXTENSIONS;
        let maxFileSizeMB = DEFAULT_MAX_FILE_SIZE_MB;
        try {
          const cfgRes = await fetchFirestoreDocAsCaller(
            'evidence_system_config',
            'default',
            caller.rawToken
          );
          if (cfgRes.status === 200 && cfgRes.data) {
            if (Array.isArray(cfgRes.data.allowedExtensions)) {
              const cleaned = cfgRes.data.allowedExtensions
                .filter((x): x is string => typeof x === 'string')
                .map((x) => x.trim().toLowerCase())
                .filter(
                  (x) =>
                    x.startsWith('.') &&
                    !BLOCKED_DANGEROUS_EXTENSIONS.has(x) &&
                    x in ALLOWED_MIME_BY_EXT
                );
              if (cleaned.length > 0) allowedExts = cleaned;
            }
            if (
              typeof cfgRes.data.maxFileSizeMB === 'number' &&
              cfgRes.data.maxFileSizeMB >= 1 &&
              cfgRes.data.maxFileSizeMB <= 50
            ) {
              maxFileSizeMB = cfgRes.data.maxFileSizeMB;
            }
          }
        } catch {
          // Use safe defaults
        }

        if (!allowedExts.includes(ext)) {
          res.status(400).json({
            error: `ประเภทไฟล์ "${ext}" ไม่ได้รับอนุญาตตาม System Configuration (รองรับ: ${allowedExts.join(', ')})`,
          });
          return;
        }

        const expectedMimes = ALLOWED_MIME_BY_EXT[ext] ?? [];
        if (
          mimeType &&
          mimeType !== 'application/octet-stream' &&
          !expectedMimes.includes(mimeType)
        ) {
          res.status(400).json({
            error: `MIME Type "${mimeType}" ไม่สอดคล้องกับนามสกุลไฟล์ ${ext}`,
          });
          return;
        }

        if (!Buffer.isBuffer(req.body)) {
          res.status(400).json({ error: 'ไม่พบข้อมูลไฟล์ที่ส่งมา' });
          return;
        }

        const fileBuffer = req.body;
        const maxBytes = maxFileSizeMB * 1024 * 1024;
        if (fileBuffer.length > maxBytes) {
          res.status(413).json({
            error: `ขนาดไฟล์เกินกำหนด (สูงสุด ${maxFileSizeMB} MB)`,
          });
          return;
        }

        const magicErr = validateMagicBytes(fileBuffer, ext);
        if (magicErr) {
          res.status(400).json({ error: magicErr });
          return;
        }

        const relativeStoragePath = `evidence/${academicYearId}/${level}/${evidenceId}/${versionId}${ext}`;
        const absoluteTargetPath = resolveConfinedStoragePath(relativeStoragePath);
        if (!absoluteTargetPath) {
          res.status(400).json({ error: 'ตำแหน่งจัดเก็บไฟล์ไม่ถูกต้อง' });
          return;
        }

        fs.mkdirSync(path.dirname(absoluteTargetPath), { recursive: true });
        try {
          // Exclusive create ('wx'): NEVER overwrite an existing version binary
          fs.writeFileSync(absoluteTargetPath, fileBuffer, { flag: 'wx' });
        } catch (fsErr) {
          if ((fsErr as NodeJS.ErrnoException).code === 'EEXIST') {
            res.status(409).json({
              error: 'ไฟล์เวอร์ชันนี้มีอยู่แล้ว ระบบไม่อนุญาตให้เขียนทับไฟล์เดิม',
            });
            return;
          }
          throw fsErr;
        }

        const checksum = crypto
          .createHash('sha256')
          .update(fileBuffer)
          .digest('hex');

        const canonicalMime =
          mimeType && expectedMimes.includes(mimeType)
            ? mimeType
            : expectedMimes[0] ?? 'application/octet-stream';

        res.status(201).json({
          storagePath: relativeStoragePath,
          checksum,
          fileSize: fileBuffer.length,
          mimeType: canonicalMime,
          fileExtension: ext,
        });
      } catch (err) {
        console.error('Evidence upload error:', err);
        res.status(500).json({
          error: 'เกิดข้อผิดพลาดระหว่างจัดเก็บไฟล์หลักฐานบนเซิร์ฟเวอร์',
        });
      }
    }
  );

  // Protected Binary Evidence Download & Inline Preview Endpoint
  app.get(
    '/api/evidence/file/:evidenceId/:versionId',
    async (req: Request, res: Response) => {
      try {
        const caller = await verifyFirebaseBearerToken(req);
        if (!caller) {
          res.status(401).json({
            error: 'กรุณาเข้าสู่ระบบก่อนดาวน์โหลดหรือดูตัวอย่างเอกสาร',
          });
          return;
        }

        const evidenceId = String(req.params.evidenceId ?? '').trim();
        const versionId = String(req.params.versionId ?? '').trim();
        if (
          !SAFE_SEGMENT_REGEX.test(evidenceId) ||
          !SAFE_SEGMENT_REGEX.test(versionId)
        ) {
          res.status(400).json({ error: 'รหัสเอกสารหรือเวอร์ชันไม่ถูกต้อง' });
          return;
        }

        // Enforce Firestore RBAC Rules directly using the caller's Firebase ID Token!
        const [docRes, verRes] = await Promise.all([
          fetchFirestoreDocAsCaller(
            'evidence_documents',
            evidenceId,
            caller.rawToken
          ),
          fetchFirestoreDocAsCaller(
            'evidence_versions',
            versionId,
            caller.rawToken
          ),
        ]);

        if (docRes.status === 403 || verRes.status === 403) {
          res.status(403).json({
            error: 'ท่านไม่มีสิทธิ์เข้าถึงหรือดาวน์โหลดเอกสารหลักฐานฉบับนี้ตามนโยบาย RBAC',
          });
          return;
        }
        if (
          docRes.status !== 200 ||
          !docRes.data ||
          verRes.status !== 200 ||
          !verRes.data
        ) {
          res.status(404).json({ error: 'ไม่พบข้อมูลเอกสารหลักฐานหรือเวอร์ชันที่ร้องขอ' });
          return;
        }

        if (verRes.data.evidenceId !== evidenceId) {
          res.status(403).json({ error: 'เวอร์ชันที่ระบุไม่ตรงกับเอกสารหลักฐาน' });
          return;
        }

        const storagePath = String(verRes.data.storagePath ?? '');
        const fileName = String(verRes.data.fileName ?? `${versionId}`);
        const ext = String(verRes.data.fileExtension ?? '').toLowerCase();
        const mimeType =
          String(verRes.data.mimeType ?? '') || 'application/octet-stream';

        const absoluteFilePath = resolveConfinedStoragePath(storagePath);
        if (!absoluteFilePath || !fs.existsSync(absoluteFilePath)) {
          res.status(404).json({
            error: 'ไม่พบไฟล์ต้นฉบับในพื้นที่จัดเก็บไฟล์',
          });
          return;
        }

        const requestedDisp = String(req.query.disposition ?? 'attachment');
        const safeDisposition =
          requestedDisp === 'inline' && INLINE_PREVIEWABLE_EXTS.has(ext)
            ? 'inline'
            : 'attachment';

        const asciiFallback = fileName.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
        const encodedUtf8Name = encodeURIComponent(fileName);

        res.setHeader('Content-Type', mimeType);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'private, no-store');
        res.setHeader(
          'Content-Disposition',
          `${safeDisposition}; filename="${asciiFallback}"; filename*=UTF-8''${encodedUtf8Name}`
        );

        fs.createReadStream(absoluteFilePath).pipe(res);
      } catch (err) {
        console.error('Evidence file retrieval error:', err);
        res.status(500).json({
          error: 'ไม่สามารถดึงไฟล์เอกสารหลักฐานได้ในขณะนี้',
        });
      }
    }
  );

  // Helper: safely walk STORAGE_ROOT without traversing symlinks or escaping STORAGE_ROOT
  const walkConfinedEvidenceStorage = (
    computeHashes: boolean
  ): {
    exists: boolean;
    fileCount: number;
    totalBytes: number;
    files: Array<{
      relativePath: string;
      sizeBytes: number;
      modifiedAt: string;
      sha256: string | null;
    }>;
  } => {
    if (!fs.existsSync(STORAGE_ROOT)) {
      return { exists: false, fileCount: 0, totalBytes: 0, files: [] };
    }
    const files: Array<{
      relativePath: string;
      sizeBytes: number;
      modifiedAt: string;
      sha256: string | null;
    }> = [];
    let totalBytes = 0;

    const visit = (dirPath: string) => {
      const entries = fs.readdirSync(dirPath, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.resolve(dirPath, entry.name);
        if (
          fullPath !== STORAGE_ROOT &&
          !fullPath.startsWith(`${STORAGE_ROOT}${path.sep}`)
        ) {
          continue;
        }
        const stat = fs.lstatSync(fullPath);
        if (stat.isSymbolicLink()) continue;
        if (stat.isDirectory()) {
          visit(fullPath);
        } else if (stat.isFile()) {
          totalBytes += stat.size;
          const relFromStorage = path
            .relative(STORAGE_ROOT, fullPath)
            .split(path.sep)
            .join('/');
          let sha256: string | null = null;
          if (computeHashes && stat.size <= 30 * 1024 * 1024) {
            const hash = crypto.createHash('sha256');
            hash.update(fs.readFileSync(fullPath));
            sha256 = hash.digest('hex');
          }
          files.push({
            relativePath: `evidence/${relFromStorage}`,
            sizeBytes: stat.size,
            modifiedAt: stat.mtime.toISOString(),
            sha256,
          });
        }
      }
    };

    visit(STORAGE_ROOT);
    return {
      exists: true,
      fileCount: files.length,
      totalBytes,
      files,
    };
  };

  // Module 8 Admin Health Endpoint (Admin-only, no secrets exposed, real runtime metrics only)
  app.get('/api/admin/health', async (req: Request, res: Response) => {
    try {
      const caller = await verifyFirebaseBearerToken(req);
      if (!caller) {
        res.status(401).json({ error: 'Unauthorized: valid Firebase token required' });
        return;
      }
      const isAdminCaller = await isVerifiedAdminCaller(caller);
      if (!isAdminCaller) {
        res.status(403).json({ error: 'Forbidden: System Administrator role required' });
        return;
      }

      let appVersion = 'Unavailable';
      try {
        const pkgPath = path.resolve(__dirname, 'package.json');
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
          version?: string;
        };
        if (pkg.version) appVersion = pkg.version;
      } catch {
        appVersion = 'Unavailable';
      }

      const storageSummary = walkConfinedEvidenceStorage(false);
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.json({
        status: 'ok',
        appVersion,
        uptimeSeconds: Math.floor(process.uptime()),
        nodeVersion: process.version,
        storage: {
          exists: storageSummary.exists,
          fileCount: storageSummary.fileCount,
          totalBytes: storageSummary.totalBytes,
        },
        checkedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Admin health check error:', err);
      res.status(500).json({ error: 'Unable to retrieve system health status' });
    }
  });

  // Module 8 Admin Evidence Storage Inventory Endpoint (Admin-only, for backup verification)
  app.get('/api/admin/storage-inventory', async (req: Request, res: Response) => {
    try {
      const caller = await verifyFirebaseBearerToken(req);
      if (!caller) {
        res.status(401).json({ error: 'Unauthorized: valid Firebase token required' });
        return;
      }
      const isAdminCaller = await isVerifiedAdminCaller(caller);
      if (!isAdminCaller) {
        res.status(403).json({ error: 'Forbidden: System Administrator role required' });
        return;
      }

      const inventory = walkConfinedEvidenceStorage(true);
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.json({
        exists: inventory.exists,
        fileCount: inventory.fileCount,
        totalBytes: inventory.totalBytes,
        files: inventory.files,
        checkedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Admin storage inventory error:', err);
      res.status(500).json({ error: 'Unable to inventory evidence storage' });
    }
  });

  // ==================== BANGKOK UNIVERSITY PRIVATE AI API ROUTES ====================

  const aiJsonParser = express.json({ limit: '512kb' });

  // GET /api/ai/status — Authenticated active users can view non-secret Private AI configuration status
  app.get('/api/ai/status', async (req: Request, res: Response) => {
    try {
      const caller = await verifyFirebaseBearerToken(req);
      if (!caller) {
        res.status(401).json({ error: 'Unauthorized: valid Firebase token required' });
        return;
      }
      const isActive = await isVerifiedActiveUserCaller(caller);
      if (!isActive) {
        res.status(403).json({ error: 'Forbidden: active authorized account required' });
        return;
      }

      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.json(getPublicAIConfigStatus());
    } catch (err) {
      console.error('Private AI status error:', redactSecrets(String(err)));
      res.status(500).json({ error: 'Unable to retrieve Private AI status' });
    }
  });

  // POST /api/ai/config — Admin-only non-secret endpoint/model/timeout configuration (NEVER accepts API keys)
  app.post('/api/ai/config', aiJsonParser, async (req: Request, res: Response) => {
    try {
      const caller = await verifyFirebaseBearerToken(req);
      if (!caller) {
        res.status(401).json({ error: 'Unauthorized: valid Firebase token required' });
        return;
      }
      const isAdminCaller = await isVerifiedAdminCaller(caller);
      if (!isAdminCaller) {
        res.status(403).json({ error: 'Forbidden: System Administrator role required' });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      if ('apiKey' in body || 'BU_AI_API_KEY' in body) {
        res.status(400).json({
          code: 'INVALID_REQUEST_FORMAT',
          error:
            'ไม่อนุญาตให้ส่งหรือบันทึก API Key ผ่านเบราว์เซอร์ กรุณาตั้งค่า BU_AI_API_KEY ใน Environment Variables หรือ Secret Manager ของเซิร์ฟเวอร์เท่านั้น',
        });
        return;
      }

      const saved = saveNonSecretAIConfig({
        enabled: typeof body.enabled === 'boolean' ? body.enabled : true,
        baseUrl: String(body.baseUrl ?? ''),
        model: String(body.model ?? ''),
        timeoutMs: Number(body.timeoutMs ?? 30_000),
        actorEmail: caller.email,
      });

      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.json({
        ...getPublicAIConfigStatus(),
        updatedAt: saved.updatedAt,
        updatedByEmail: saved.updatedByEmail,
      });
    } catch (err) {
      if (err instanceof PrivateAIError) {
        res.status(err.httpStatus).json({
          code: err.code,
          error: err.userMessageTh,
          retryable: err.retryable,
        });
        return;
      }
      console.error('Private AI config error:', redactSecrets(String(err)));
      res.status(500).json({ error: 'ไม่สามารถบันทึกการตั้งค่า Private AI ได้' });
    }
  });

  // POST /api/ai/test-connection — Admin-only live connectivity & Chat Completions test
  app.post('/api/ai/test-connection', async (req: Request, res: Response) => {
    try {
      const caller = await verifyFirebaseBearerToken(req);
      if (!caller) {
        res.status(401).json({ error: 'Unauthorized: valid Firebase token required' });
        return;
      }
      const isAdminCaller = await isVerifiedAdminCaller(caller);
      if (!isAdminCaller) {
        res.status(403).json({ error: 'Forbidden: System Administrator role required' });
        return;
      }

      const result = await checkAIConnectivity();
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(result.connected ? 200 : 503).json(result);
    } catch (err) {
      console.error('Private AI connectivity check error:', redactSecrets(String(err)));
      res.status(500).json({
        connected: false,
        status: 'ERROR',
        errorCode: 'UNEXPECTED_RESPONSE',
        messageTh: 'เกิดข้อผิดพลาดระหว่างทดสอบการเชื่อมต่อ Private AI API',
      });
    }
  });

  // POST /api/ai/generate — Authenticated active users invoke centralized Private AI tasks
  app.post('/api/ai/generate', aiJsonParser, async (req: Request, res: Response) => {
    try {
      const caller = await verifyFirebaseBearerToken(req);
      if (!caller) {
        res.status(401).json({ error: 'Unauthorized: valid Firebase token required' });
        return;
      }
      const isActive = await isVerifiedActiveUserCaller(caller);
      if (!isActive) {
        res.status(403).json({ error: 'Forbidden: active authorized account required' });
        return;
      }

      const body = (req.body ?? {}) as {
        task?: string;
        payload?: Record<string, unknown>;
      };
      const task = String(body.task ?? '').trim();
      const payload =
        body.payload && typeof body.payload === 'object' ? body.payload : {};

      let result;
      if (task === 'analyze-indicator') {
        result = await analyzeIndicator({
          indicatorCode: String(payload.indicatorCode ?? ''),
          indicatorName: String(payload.indicatorName ?? ''),
          description:
            typeof payload.description === 'string' ? payload.description : undefined,
          unitName: typeof payload.unitName === 'string' ? payload.unitName : undefined,
          calculationMethod:
            typeof payload.calculationMethod === 'string'
              ? payload.calculationMethod
              : undefined,
          evaluationDirection:
            typeof payload.evaluationDirection === 'string'
              ? payload.evaluationDirection
              : undefined,
          applicableLevels: Array.isArray(payload.applicableLevels)
            ? payload.applicableLevels.map(String)
            : undefined,
        });
      } else if (task === 'summarize-performance') {
        result = await summarizePerformance({
          scopeLabel: String(payload.scopeLabel ?? ''),
          academicYearBE: Number(payload.academicYearBE ?? 0),
          level: String(payload.level ?? ''),
          metricsSummary:
            payload.metricsSummary && typeof payload.metricsSummary === 'object'
              ? (payload.metricsSummary as Record<string, unknown>)
              : {},
          highlights: Array.isArray(payload.highlights)
            ? (payload.highlights as Array<{
                indicatorCode: string;
                indicatorName: string;
                actualDisplay: string;
                targetDisplay: string;
                evaluationStatus: string;
                gapDisplay?: string;
              }>)
            : undefined,
        });
      } else if (task === 'analyze-evidence') {
        result = await analyzeEvidence({
          documentTitle: String(payload.documentTitle ?? ''),
          fileName: typeof payload.fileName === 'string' ? payload.fileName : undefined,
          categoryName:
            typeof payload.categoryName === 'string' ? payload.categoryName : undefined,
          level: typeof payload.level === 'string' ? payload.level : undefined,
          academicYearBE:
            typeof payload.academicYearBE === 'number'
              ? payload.academicYearBE
              : undefined,
          description:
            typeof payload.description === 'string' ? payload.description : undefined,
          linkedIndicators: Array.isArray(payload.linkedIndicators)
            ? payload.linkedIndicators.map(String)
            : undefined,
        });
      } else if (task === 'report-summary') {
        result = await generateReportSummary({
          reportTitleTh: String(payload.reportTitleTh ?? ''),
          reportCode: String(payload.reportCode ?? ''),
          academicYearLabel: String(payload.academicYearLabel ?? ''),
          scopeSummaryTh: String(payload.scopeSummaryTh ?? ''),
          kpis: Array.isArray(payload.kpis)
            ? (payload.kpis as Array<{
                label: string;
                value: string;
                subtext?: string;
              }>)
            : [],
          sampleRows: Array.isArray(payload.sampleRows)
            ? (payload.sampleRows as Array<{
                code?: string;
                name: string;
                actual?: string;
                target?: string;
                status?: string;
                note?: string;
              }>)
            : [],
        });
      } else if (task === 'chat') {
        result = await generateAIResponse({
          prompt: String(payload.prompt ?? ''),
          systemInstruction:
            typeof payload.systemInstruction === 'string'
              ? payload.systemInstruction
              : undefined,
        });
      } else {
        res.status(400).json({
          code: 'INVALID_REQUEST_FORMAT',
          error:
            'ประเภทคำขอ AI ไม่ถูกต้อง (รองรับ: analyze-indicator, summarize-performance, analyze-evidence, report-summary, chat)',
          retryable: false,
        });
        return;
      }

      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.json(result);
    } catch (err) {
      if (err instanceof PrivateAIError) {
        console.error(
          `Private AI error [${err.code}]:`,
          redactSecrets(err.message)
        );
        res.status(err.httpStatus).json({
          code: err.code,
          error: err.userMessageTh,
          retryable: err.retryable,
        });
        return;
      }
      console.error('Private AI generate error:', redactSecrets(String(err)));
      res.status(500).json({
        code: 'UNEXPECTED_RESPONSE',
        error: 'เกิดข้อผิดพลาดระหว่างเรียกใช้งาน Bangkok University Private AI API',
        retryable: true,
      });
    }
  });

  // Mount Vite dev middleware in development or static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Curriculum Quality Monitoring server listening on port ${PORT}`);
  });
}

void startServer();
