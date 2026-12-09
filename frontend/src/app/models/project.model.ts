export type ProjectColor = 'sage' | 'sand' | 'slate' | 'clay' | 'plum' | 'ink';
export type ProjectRole = 'owner' | 'member';

export const PROJECT_COLORS: ProjectColor[] = ['sage', 'sand', 'slate', 'clay', 'plum', 'ink'];

export interface ProjectMember {
  id: number;
  project_id: number;
  name: string;
  email: string;
  avatar_url: string | null;
  job_title: string | null;
  role: ProjectRole;
  joined_at: string;
}

export interface Project {
  id: number;
  name: string;
  description: string | null;
  color: ProjectColor;
  due_date: string | null;
  user_id: number;
  owner_name: string;
  my_role: ProjectRole;
  task_count: number;
  completed_count: number;
  overdue_count: number;
  member_count: number;
  progress: number;
  members: ProjectMember[];
  created_at: string;
  updated_at: string;
}

export interface ProjectPayload {
  name: string;
  description: string | null;
  color: ProjectColor;
  due_date: string | null;
}
