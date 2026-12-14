import { useQuery } from '@tanstack/react-query';

import type { StudentCv } from '@shared/types/cv';
import { fetchCv } from '@/api/cv.api';
import { queryClient } from '@/lib/queryClient';

const CV_KEY = ['cv'] as const;

/** The student's CV — saved, or a draft the server fills in from the profile. */
export function useCv() {
  return useQuery({ queryKey: CV_KEY, queryFn: fetchCv });
}

/** Replace the cached CV with what a save, upload or switch returned. */
export function setCvData(update: (cv: StudentCv) => StudentCv): void {
  queryClient.setQueryData<StudentCv>(CV_KEY, (cv) => (cv ? update(cv) : cv));
}
