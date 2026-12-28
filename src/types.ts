export type SkinPattern =
  | 'solid'
  | 'stripes'
  | 'flag'
  | 'koi'
  | 'tiger'
  | 'lightning'
  | 'spots'
  | 'rainbow'
  | 'galaxy';

export interface Skin {
  id: number;
  name: string;
  group: string;
  pattern: SkinPattern;
  colors: string[];
  vip: boolean;
}

export type Wear = [number, number, number, number];

export interface WearOption {
  name: string;
}

export interface KillMessage {
  id: number;
  name: string;
  group: string;
  vip: boolean;
  colors: string[];
  symbol: string;
}

export interface LocalStats {
  highScore: number;
  bestSurvivalMs: number;
  headshots: number;
  gamesPlayed: number;
  totalPlayMs: number;
}

export interface LocalPlayer {
  id: string;
  google: true;
  name: string;
  googleName: string;
  nickname: string;
  picture: string;
  skin: number;
  wear: Wear;
  km: number;
  level: number;
  xp: number;
  xpLevel: number;
  xpForNext: number;
  registeredAt: string;
  vip: null;
  reserved: string[];
  stats: LocalStats;
}

export interface Settings {
  lang: 'en' | 'ar';
  music: boolean;
  sfx: boolean;
  showNames: boolean;
  showValues: boolean;
}

export interface ServerInfo {
  id: number;
  players: number;
  bots: number;
}

export interface LiveInfo {
  known: boolean;
  live: boolean;
  channel: string;
  url: string;
}

export interface LeaderRow {
  place: number;
  playerId: string;
  name: string;
  picture?: string;
  skin: number;
  wear?: number[];
  level: number;
  xp?: number;
  highScore: number;
  headshots: number;
}

export interface LeadersResponse {
  by: 'level' | 'score' | 'headshots';
  rows: LeaderRow[];
  me: LeaderRow | null;
}

export interface DeathInfo {
  score: number;
  place: number;
  killer?: string;
  headshotBy?: string;
  durationMs: number;
  reason?: string;
  headshots?: number;
}
