import { Injectable, signal } from '@angular/core';

export interface HttpFailure {
  message: string;
  status: number;
  url: string | null;
}

/** A presentation-neutral place for the host application's error UI to read. */
@Injectable({ providedIn: 'root' })
export class HttpErrorStateService {
  private readonly failureState = signal<HttpFailure | null>(null);
  readonly failure = this.failureState.asReadonly();

  report(failure: HttpFailure): void {
    this.failureState.set(failure);
  }

  clear(): void {
    this.failureState.set(null);
  }
}
