import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';

import { fetchCv, fetchCvLayout } from '@/api/cv.api';
import { toCvPayload, type StudentCvValues } from '@shared/schemas/cv';
import type { CvLayout, StudentCv, StudentCvPayload } from '@shared/types/cv';

export const cvQueryKey = ['student', 'cv'] as const;

/**
 * The student's CV, or the draft built from their profile. Fetched once per
 * visit and not refetched on focus: the form copies it on load, and a refetch
 * underneath a half-edited CV would change nothing on screen anyway.
 */
export function useCv() {
  return useQuery({
    queryKey: cvQueryKey,
    queryFn: fetchCv,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
}

/** How long typing must pause before the server is asked for the pages. */
const LAYOUT_DELAY_MS = 700;

/**
 * Where the PDF's pages break for the CV exactly as it stands in the form —
 * asked of the server, whose renderer makes the download, so the preview's
 * pages are the PDF's pages rather than a browser's guess at them.
 *
 * Asked once typing pauses, and the last answer stays on screen while the next
 * is on its way, so pages don't jump while a student types. A CV that fails
 * validation mid-edit (a half-typed date) gets no answer: `null`, and the
 * preview keeps its own estimate until the form is valid again.
 */
export function useCvLayout(values: StudentCvValues): CvLayout | null {
  // The payload as text: one string to compare, key the cache by, and send.
  const current = useMemo(() => JSON.stringify(toCvPayload(values)), [values]);
  const [settled, setSettled] = useState(current);

  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(current), LAYOUT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [current]);

  const query = useQuery({
    queryKey: [...cvQueryKey, 'layout', settled],
    queryFn: ({ signal }) => fetchCvLayout(JSON.parse(settled) as StudentCvPayload, signal),
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    gcTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });

  return query.data ?? null;
}

export function useSetCv() {
  const queryClient = useQueryClient();

  return (update: (cv: StudentCv) => StudentCv) =>
    queryClient.setQueryData<StudentCv>(cvQueryKey, (old) => (old ? update(old) : old));
}
