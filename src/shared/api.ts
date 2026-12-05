export type DailyStateResponse = {
  type: 'daily-state';
  dateKey: string;
  puzzleNumber: number;
  username: string;
  completedToday: boolean;
  streak: number;
  bestTimeSeconds: number | null;
  bestMoves: number | null;
  communityEscapes: number;
};

export type DailyCompleteRequest = {
  dateKey: string;
  timeSeconds: number;
  moves: number;
  tweaks: number;
};

export type DailyShareRequest = {
  dateKey: string;
  timeSeconds: number;
  moves: number;
  tweaks: number;
};

export type DailyShareResponse = {
  type: 'daily-share';
  posted: boolean;
  alreadyShared: boolean;
  cardText: string;
  message: string;
};

export type InitResponse = {
  type: 'init';
  postId: string;
  count: number;
  username: string;
};

export type IncrementResponse = {
  type: 'increment';
  postId: string;
  count: number;
};

export type DecrementResponse = {
  type: 'decrement';
  postId: string;
  count: number;
};
