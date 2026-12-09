import { ProjectColor } from './project.model';

export type TaskStatus = 'To Do' | 'In Progress' | 'In Review' | 'Completed';
export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export const TASK_STATUSES: TaskStatus[] = ['To Do', 'In Progress', 'In Review', 'Completed'];
export const TASK_PRIORITIES: TaskPriority[] = ['Urgent', 'High', 'Medium', 'Low'];

export interface Task {
  id: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  position: number;
  due_date: string | null;
  completed_at: string | null;
  project_id: number | null;
  project_name: string | null;
  project_color: ProjectColor | null;
  user_id: number;
  creator_name: string;
  assignee_id: number | null;
  assignee_name: string | null;
  assignee_avatar: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskPayload {
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  project_id: number | null;
  assignee_id: number | null;
}

export type DueFilter = '' | 'overdue' | 'today' | 'week' | 'none';

export interface TaskFilters {
  project_id?: number | null;
  status?: TaskStatus | '';
  priority?: TaskPriority | '';
  assignee?: string;
  search?: string;
  due?: DueFilter;
  sort?: 'position' | 'due' | 'priority' | 'recent';
}

/** Classe CSS dérivée d'un statut ou d'une priorité : "In Progress" -> "in-progress" */
export const slug = (value: string): string => value.toLowerCase().replace(/\s+/g, '-');
