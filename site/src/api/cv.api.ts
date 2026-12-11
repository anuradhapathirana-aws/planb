import { apiClient, ensureCsrfCookie } from '@/api/client';
import type { ApiResource } from '@shared/types/api';
import type { CvLayout, StudentCv, StudentCvPayload } from '@shared/types/cv';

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

  const disposition = String(response.headers['content-disposition'] ?? '');
  const fileName = /filename="?([^";]+)"?/i.exec(disposition)?.[1] ?? 'CV.pdf';

  const url = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();

  // Revoked on the next tick: some browsers start the download asynchronously.
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
