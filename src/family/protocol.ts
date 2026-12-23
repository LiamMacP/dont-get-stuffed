import type { Result, Run } from '../engine/chase.ts';
import type { Race } from './standings.ts';
import type { Input } from './replay.ts';

export type Profile = { name: string; look: number; dashboard?: false } | { dashboard: true };
export type Command =
  | ({ type: 'join' | 'edit' } & Profile)
  | { type: 'ready'; value: boolean }
  | { type: 'leave' }
  | { type: 'start'; code?: string }
  | { type: 'input'; round: number; tick: number; action: Input[1] }
  | { type: 'remove'; id: number }
  | { type: 'next'; replay?: boolean };

export type Request =
  | {
      type: 'hello';
      key?: string;
      echo?: number;
      standings?: boolean;
      ticker?: boolean;
      readyList?: boolean;
    }
  | { type: 'ping'; echo?: number }
  | Command;
type Row = [id: number, hp: number, score: number, rank: number, biscuits: number];
export type Message =
  | {
      type: 'welcome';
      now: number;
      echo?: number;
      board: Race;
      joinURL: string;
      me?: number;
      key?: string;
      dashboard?: boolean;
      saved?: boolean;
      log?: Input[];
    }
  | { type: 'pong'; now: number; echo?: number }
  | { type: 'board'; board: Race }
  | { type: 'readyList'; round: number; ids: number[] }
  | { type: 'standings'; round: number; rows: Row[] }
  | { type: 'finish'; result: Result; feats: Run['feats'] }
  | { type: 'left' }
  | { type: 'error'; message: string };
