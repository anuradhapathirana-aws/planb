import type { StudentCvSource } from '@shared/types/student';

/** Short names for where a student's one CV comes from, as admin badges show them. */
export const CV_SOURCE_LABELS: Record<StudentCvSource, string> = {
  uploaded: 'Uploaded',
  built: 'Built',
};
