export interface Profile {
  id: string;
  username: string;
  display_name: string;
  cf_handle: string;
  bio: string;
  start_date: string;
  created_at?: string;
  updated_at?: string;
}

export interface ProgressRecord {
  problem_id: string;
  day: number;
  source: 'striver' | 'codeforces';
  completed: boolean;
  completed_at: string | null;
  cf_problem_name: string;
  cf_problem_url: string;
  notes: string;
}

export interface LeaderboardEntry {
  user_id: string;
  username: string;
  display_name: string;
  cf_handle: string;
  total_solved: number;
  striver_solved: number;
  cf_solved: number;
  days_completed: number;
  current_streak: number;
  last_active: string | null;
}

export type NoteRequestStatus = 'pending' | 'accepted' | 'rejected';

export interface NoteRequest {
  id: string;
  requester_id: string;
  owner_id: string;
  status: NoteRequestStatus;
  created_at: string;
  updated_at: string;
}

export interface SharedNote {
  problem_id: string;
  day: number;
  source: 'striver' | 'codeforces';
  cf_problem_name: string;
  cf_problem_url: string;
  notes: string;
  updated_at: string;
}

export interface PublicUserProfileData {
  profile: {
    id: string;
    username: string;
    display_name: string;
    cf_handle: string;
    bio: string;
    start_date: string;
    created_at: string;
  };
  stats: {
    total_solved: number;
    striver_solved: number;
    cf_solved: number;
    days_completed: number;
    current_streak: number;
    max_streak: number;
    total_active_days: number;
    last_active: string | null;
    rank: number;
  };
  heatmap: Array<{ date: string; count: number }>;
  day_progress: Array<{ day: number; solved: number }>;
  recent_activity: Array<{
    problem_id: string;
    day: number;
    source: 'striver' | 'codeforces';
    completed_at: string;
  }>;
}
