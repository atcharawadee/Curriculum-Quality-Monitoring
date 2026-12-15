import { auth } from './firebase';
import type { IndicatorOrgLevel } from '../types/indicatorTarget';
import {
  DEFAULT_EVIDENCE_CONFIG,
  type EvidenceSystemConfigDoc,
} from '../types/evidence';

export interface UploadedBinaryResult {
  storagePath: string;
  checksum: string;
  fileSize: number;
  mimeType: string;
  fileExtension: string;
}

const BLOCKED_EXECUTABLE_EXTENSIONS = new Set([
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
  '.php',
  '.html',
  '.htm',
  '.svg',
  '.dll',
  '.jar',
  '.com',
  '.vbs',
  '.scr',
  '.pif',
  '.hta',
  '.py',
  '.apk',
]);

export function getFileExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.');
  if (dotIndex < 0) return '';
  return fileName.slice(dotIndex).trim().toLowerCase();
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function isInlinePreviewableExtension(ext: string): boolean {
  const clean = ext.toLowerCase();
  return (
    clean === '.pdf' ||
    clean === '.jpg' ||
    clean === '.jpeg' ||
    clean === '.png' ||
    clean === '.webp' ||
    clean === '.txt' ||
    clean === '.csv'
  );
}

/**
 * Client-side pre-validation before uploading to the Express server.
 * Note: server.ts re-validates extension, MIME type, size, and magic bytes.
 */
export function validateEvidenceFileClient(
  file: File,
  config?: Pick<EvidenceSystemConfigDoc, 'allowedExtensions' | 'maxFileSizeMB'> | null
): { valid: true; extension: string } | { valid: false; errorTh: string } {
  const allowed =
    config?.allowedExtensions && config.allowedExtensions.length > 0
      ? config.allowedExtensions.map((e) => e.toLowerCase())
      : DEFAULT_EVIDENCE_CONFIG.allowedExtensions;
  const maxMB =
    config?.maxFileSizeMB && config.maxFileSizeMB >= 1
      ? config.maxFileSizeMB
      : DEFAULT_EVIDENCE_CONFIG.maxFileSizeMB;

  const ext = getFileExtension(file.name);
  if (!ext) {
    return {
      valid: false,
      errorTh: 'ไม่พบนามสกุลไฟล์ กรุณาอัปโหลดไฟล์ที่มีนามสกุลถูกต้อง',
    };
  }
  if (BLOCKED_EXECUTABLE_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      errorTh: `ไม่อนุญาตไฟล์นามสกุล ${ext} (Executable / Script) เนื่องจากนโยบายความปลอดภัย`,
    };
  }
  if (!allowed.includes(ext)) {
    return {
      valid: false,
      errorTh: `ประเภทไฟล์ ${ext} ไม่ได้รับอนุญาตตาม System Configuration (รองรับ: ${allowed.join(', ')})`,
    };
  }
  if (file.size <= 0) {
    return { valid: false, errorTh: 'ไฟล์มีขนาด 0 ไบต์ ไม่สามารถอัปโหลดได้' };
  }
  if (file.size > maxMB * 1024 * 1024) {
    return {
      valid: false,
      errorTh: `ขนาดไฟล์ (${formatFileSize(file.size)}) เกินขีดจำกัดสูงสุด ${maxMB} MB`,
    };
  }

  return { valid: true, extension: ext };
}

async function getCurrentFirebaseIdToken(): Promise<string> {
  const user = auth?.currentUser;
  if (!user) {
    throw new Error('ไม่พบสถานะการเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่');
  }
  return user.getIdToken();
}

/**
 * Uploads binary file to `/api/evidence/upload` with Firebase Bearer authentication,
 * real progress reporting, and AbortSignal cancellation support.
 */
export async function uploadEvidenceBinaryWithProgress(params: {
  file: File;
  academicYearId: string;
  level: IndicatorOrgLevel;
  evidenceId: string;
  versionId: string;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<UploadedBinaryResult> {
  const idToken = await getCurrentFirebaseIdToken();

  return new Promise<UploadedBinaryResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/evidence/upload', true);
    xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.setRequestHeader('X-Evidence-Year', params.academicYearId);
    xhr.setRequestHeader('X-Evidence-Level', params.level);
    xhr.setRequestHeader('X-Evidence-Id', params.evidenceId);
    xhr.setRequestHeader('X-Version-Id', params.versionId);
    xhr.setRequestHeader('X-File-Name', encodeURIComponent(params.file.name));
    xhr.setRequestHeader(
      'X-Mime-Type',
      params.file.type || 'application/octet-stream'
    );

    const onAbort = () => {
      xhr.abort();
      reject(new Error('ยกเลิกการอัปโหลดโดยผู้ใช้งาน'));
    };

    if (params.signal) {
      if (params.signal.aborted) {
        reject(new Error('ยกเลิกการอัปโหลดโดยผู้ใช้งาน'));
        return;
      }
      params.signal.addEventListener('abort', onAbort, { once: true });
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
        params.onProgress?.(pct);
      }
    };

    xhr.onload = () => {
      params.signal?.removeEventListener('abort', onAbort);
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const parsed = JSON.parse(xhr.responseText) as UploadedBinaryResult;
          params.onProgress?.(100);
          resolve(parsed);
        } catch {
          reject(new Error('ไม่สามารถอ่านผลตอบกลับจากเซิร์ฟเวอร์จัดเก็บไฟล์ได้'));
        }
      } else {
        let errMessage = `การอัปโหลดล้มเหลว (HTTP ${xhr.status})`;
        try {
          const errBody = JSON.parse(xhr.responseText) as { error?: string };
          if (errBody.error) errMessage = errBody.error;
        } catch {
          // keep default message
        }
        reject(new Error(errMessage));
      }
    };

    xhr.onerror = () => {
      params.signal?.removeEventListener('abort', onAbort);
      reject(new Error('ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์จัดเก็บไฟล์ได้'));
    };

    xhr.send(params.file);
  });
}

/**
 * Fetches a protected evidence binary using the caller's Firebase ID Token.
 * Never puts auth tokens in query URLs or exposes unauthenticated file URLs.
 */
export async function fetchProtectedEvidenceBlob(params: {
  evidenceId: string;
  versionId: string;
  disposition: 'inline' | 'attachment';
}): Promise<{ blob: Blob; objectUrl: string; mimeType: string }> {
  const idToken = await getCurrentFirebaseIdToken();
  const url = `/api/evidence/file/${encodeURIComponent(
    params.evidenceId
  )}/${encodeURIComponent(params.versionId)}?disposition=${params.disposition}`;

  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });

  if (!res.ok) {
    let errMsg = `ไม่สามารถเปิดหรือดาวน์โหลดไฟล์ได้ (HTTP ${res.status})`;
    try {
      const json = (await res.json()) as { error?: string };
      if (json.error) errMsg = json.error;
    } catch {
      // ignore non-json error body
    }
    throw new Error(errMsg);
  }

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  return {
    blob,
    objectUrl,
    mimeType: res.headers.get('content-type') || blob.type || 'application/octet-stream',
  };
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
