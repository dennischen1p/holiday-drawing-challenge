export type Phase = "submitting" | "voting" | "closed";

export interface Player {
  name: string;
  email: string;
}

export interface MySubmission {
  id: number;
  imageUrl: string;
  title: string;
  createdAt: string;
}

export interface GalleryItem {
  id: number;
  /** "Drawing N" label, stable for the whole game. */
  number: number;
  imageUrl: string;
  title: string;
  isMine: boolean;
  /** Only filled in after voting closes. */
  name: string | null;
  /** Only filled in after voting closes. */
  votes: number | null;
}

export interface LeaderboardEntry {
  id: number;
  number: number;
  votes: number;
  title: string;
  isMine: boolean;
  /** Only filled in after voting closes. */
  name: string | null;
}

export interface WinnerInfo {
  id: number;
  number: number;
  imageUrl: string;
  title: string;
  name: string;
  votes: number;
}

export interface PublicState {
  ok: true;
  phase: Phase;
  prompt: string;
  blobReady: boolean;
  submissionCount: number;
  mySubmission: MySubmission | null;
  myVote: number | null;
  gallery: GalleryItem[];
  leaderboard: LeaderboardEntry[];
  winner: WinnerInfo | null;
}

export interface ConfigErrorResponse {
  ok: false;
  configError: true;
  missing: string[];
  message: string;
}

export interface ErrorResponse {
  ok: false;
  configError?: false;
  error: string;
}

export type StateResponse = PublicState | ConfigErrorResponse | ErrorResponse;

export interface AdminEntry {
  id: number;
  number: number | null;
  name: string;
  email: string;
  title: string;
  imageUrl: string;
  votes: number;
  createdAt: string;
}

export interface AdminWinner {
  id: number;
  name: string;
  email: string;
  title: string;
  votes: number;
  imageUrl: string;
  bonuslySent: boolean;
  bonuslyMessage: string;
}

export interface AdminStatus {
  ok: true;
  phase: Phase;
  prompt: string;
  blobReady: boolean;
  players: number;
  submissions: number;
  votes: number;
  winner: AdminWinner | null;
  entries: AdminEntry[];
}

export type AdminResponse = AdminStatus | ConfigErrorResponse | ErrorResponse;
