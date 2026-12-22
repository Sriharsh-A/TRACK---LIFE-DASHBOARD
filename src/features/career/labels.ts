import type { ProjectStatus } from './domain/types';

export const PROJECT_STATUS: Record<ProjectStatus, string> = { idea: 'Not started', in_progress: 'In progress', completed: 'Finished', published: 'Published', skipped: 'Left out' };
