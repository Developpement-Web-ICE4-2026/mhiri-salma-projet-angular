import { ProjectColor } from './project.model';

export interface Activity {
  id: number;
  type: string;
  message: string;
  created_at: string;
  project_id: number | null;
  project_name: string | null;
  project_color: ProjectColor | null;
  task_id: number | null;
  user_id: number;
  user_name: string;
  user_avatar: string | null;
}

export interface AppNotification extends Activity {
  activity_id: number;
  is_read: boolean;
}

export interface DashboardStats {
  totals: {
    total: number;
    completed: number;
    in_progress: number;
    overdue: number;
    due_this_week: number;
    assigned_to_me: number;
    projects: number;
    completion_rate: number;
  };
  by_status: { label: string; value: number }[];
  by_priority: { label: string; value: number }[];
  completion_trend: { day: string; value: number }[];
  workload: {
    id: number;
    name: string;
    avatar_url: string | null;
    open_tasks: number;
    completed_tasks: number;
  }[];
}
