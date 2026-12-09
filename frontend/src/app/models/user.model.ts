export interface User {
  id: number;
  name: string;
  email: string;
  avatar_url?: string | null;
  job_title?: string | null;
  created_at?: string;
}

export interface RegisterDTO {
  name: string;
  email: string;
  password: string;
}

export interface LoginDTO {
  email: string;
  password: string;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  token: string;
  user: User;
}

export interface ProfileStats {
  projects: number;
  assigned: number;
  completed: number;
  overdue: number;
}

export interface ProfileOverview {
  user: User;
  stats: ProfileStats;
}

export interface ProfileUpdate {
  name?: string;
  email?: string;
  job_title?: string | null;
}
