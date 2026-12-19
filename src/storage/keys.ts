/**
 * Exact localStorage keys from legacy `overclock_exams.html` (L2156).
 * Preserved 1:1 so existing user data is seamlessly loaded without loss.
 */
export const STORAGE_KEYS = {
  sessions: 'oc_sessions',
  subjects: 'oc_subjects',
  settings: 'oc_settings',
  notes: 'oc_notes',
  stats: 'oc_stats',
  achievements: 'oc_achievements',
  exams: 'oc_exams',
  examNotes: 'oc_exam_notes',
  music: 'oc_music',
  todos: 'oc_todos',
} as const;

export type StorageKeyName = keyof typeof STORAGE_KEYS;
