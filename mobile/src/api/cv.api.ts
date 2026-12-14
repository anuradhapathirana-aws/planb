import type { ApiResource } from '@shared/types/api';
import type { StudentCv, StudentCvPayload } from '@shared/types/cv';
import type { StudentCvSource } from '@shared/types/student';

import { apiClient } from './client';

/**
 * The CV Builder — the same endpoints the website's portal uses. Always the
 * signed-in student's own CV: there is no id to pass.
 */

/** A short-lived signed link, opened in a browser tab. */
export interface SignedLink {
  url: string;
  expires_at: string;
}

export async function fetchCv(): Promise<StudentCv> {
  const { data } = await apiClient.get<ApiResource<StudentCv>>('/student/cv');

  return data.data;
}

export async function saveCv(payload: StudentCvPayload): Promise<StudentCv> {
  const { data } = await apiClient.put<ApiResource<StudentCv>>('/student/cv', payload);

  return data.data;
}

/**
 * A ready-made PDF instead of — or as well as — the built CV. The server makes
 * the newest upload or save the one in use.
 *
 * Multipart, so the shared client's JSON Content-Type is replaced; React
 * Native's fetch reads this `{ uri, name, type }` shape natively.
 */
export async function uploadCvFile(file: { uri: string; name: string }): Promise<StudentCv> {
  const form = new FormData();
  const name = file.name.toLowerCase().endsWith('.pdf') ? file.name : `${file.name || 'CV'}.pdf`;

  form.append('cv', { uri: file.uri, name, type: 'application/pdf' } as unknown as Blob);

  const { data } = await apiClient.post<ApiResource<StudentCv>>('/student/cv/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    // Up to 5 MB on a mobile connection.
    timeout: 60_000,
  });

  return data.data;
}

export async function removeCvFile(): Promise<StudentCv> {
  const { data } = await apiClient.delete<ApiResource<StudentCv>>('/student/cv/upload');

  return data.data;
}

/** Which of the two — the uploaded PDF or the built CV — is the student's CV. */
export async function chooseCv(source: StudentCvSource): Promise<StudentCv> {
  const { data } = await apiClient.put<ApiResource<StudentCv>>('/student/cv/active', { source });

  return data.data;
}

/**
 * Where the built CV's PDF can be opened. A browser tab carries no Bearer
 * token, so the server signs a link instead; it renders the CV as last saved.
 */
export async function fetchCvPdfLink(): Promise<SignedLink> {
  const { data } = await apiClient.get<ApiResource<SignedLink>>('/student/cv/pdf/link');

  return data.data;
}

/** The same for the student's uploaded PDF. */
export async function fetchCvUploadLink(): Promise<SignedLink> {
  const { data } = await apiClient.get<ApiResource<SignedLink>>('/student/cv/upload/link');

  return data.data;
}
