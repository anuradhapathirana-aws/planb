import { apiClient, ensureCsrfCookie } from '@/api/client';
import type { ApiResource } from '@shared/types/api';
import type { CvLayout, StudentCv, StudentCvPayload } from '@shared/types/cv';
import type { StudentCvSource } from '@shared/types/student';

/**
 * The CV Builder — the same endpoints the mobile app will use. Always the
 * signed-in student's own CV: there is no id to pass.
 */

export async function fetchCv(): Promise<StudentCv> {
  const { data } = await apiClient.get<ApiResource<StudentCv>>('/student/cv');

  return data.data;
}

export async function saveCv(payload: StudentCvPayload): Promise<StudentCv> {
  await ensureCsrfCookie();

  const { data } = await apiClient.put<ApiResource<StudentCv>>('/student/cv', payload);

  return data.data;
}

/**
 * A ready-made PDF instead of — or as well as — the built CV. The student has
 * one CV; the server makes the newest upload or save the one in use.
 */
export async function uploadCvFile(file: File): Promise<StudentCv> {
  await ensureCsrfCookie();

  const body = new FormData();
  body.append('cv', file);
  const { data } = await apiClient.post<ApiResource<StudentCv>>('/student/cv/upload', body, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60_000,
  });

  return data.data;
}

export async function removeCvFile(): Promise<StudentCv> {
  await ensureCsrfCookie();

  const { data } = await apiClient.delete<ApiResource<StudentCv>>('/student/cv/upload');

  return data.data;
}

/** Which of the two — the uploaded PDF or the built CV — is the student's CV. */
export async function chooseCv(source: StudentCvSource): Promise<StudentCv> {
  await ensureCsrfCookie();

  const { data } = await apiClient.put<ApiResource<StudentCv>>('/student/cv/active', { source });

  return data.data;
}

/** The student's own uploaded PDF, saved as a download — it has no URL of its own. */
export async function downloadCvFile(): Promise<void> {
  const response = await apiClient.get<Blob>('/student/cv/upload/file', { responseType: 'blob', timeout: 60_000 });

  saveBlob(response.data, fileNameOf(response.headers['content-disposition'], 'CV.pdf'));
}

/** Where the PDF's pages would break for this CV, saved or not. Writes nothing. */
export async function fetchCvLayout(payload: StudentCvPayload, signal?: AbortSignal): Promise<CvLayout> {
  await ensureCsrfCookie();

  const { data } = await apiClient.post<ApiResource<CvLayout>>('/student/cv/layout', payload, { signal });

  return data.data;
}

/**
 * Fetches the PDF through the session (the file has no URL of its own) and
 * hands it to the browser as a download. The name comes from the server's
 * `Content-Disposition`, so it matches what the app and the admin panel save.
 */
export async function downloadCvPdf(): Promise<void> {
  const response = await apiClient.get<Blob>('/student/cv/pdf', { responseType: 'blob', timeout: 60_000 });

  saveBlob(response.data, fileNameOf(response.headers['content-disposition'], 'CV.pdf'));
}

function fileNameOf(disposition: unknown, fallback: string): string {
  return /filename="?([^";]+)"?/i.exec(String(disposition ?? ''))?.[1] ?? fallback;
}

function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();

  // Revoked on the next tick: some browsers start the download asynchronously.
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
