import { InjectionToken } from '@angular/core';
import { CrewEvent } from '../data/models';

export interface CheckIn extends CrewEvent {
  readonly name: string;
}

export interface CheckInUpdate {
  readonly checkIns: readonly CheckIn[];
  /** False when this came from memory because the server can't be reached. */
  readonly live: boolean;
}

export interface CheckInConnection {
  /** Shows up in the next update at once; `sent` settles when the server has it. */
  add(name: string, type: CrewEvent['type']): { sent: Promise<void>; undo(): Promise<void> };
  close(): void;
}

/** Follows one night's check-ins. Rejects, or calls `onLost`, when it needs opening again. */
export type OpenCheckIns = (
  night: string,
  onUpdate: (update: CheckInUpdate) => void,
  onLost: () => void,
) => Promise<CheckInConnection>;

/** Null when no shared backend is set up. */
export const OPEN_CHECK_INS = new InjectionToken<OpenCheckIns | null>('OPEN_CHECK_INS');
