import { Observable, Subject, firstValueFrom } from 'rxjs';
import { ToastResult } from './toast.types';

export class ToastRef {
  private readonly closedSubject = new Subject<ToastResult>();
  private closed = false;

  constructor(readonly id: string) {}

  afterClosed(): Observable<ToastResult> {
    return this.closedSubject.asObservable();
  }

  closedAsPromise(): Promise<ToastResult> {
    return firstValueFrom(this.afterClosed());
  }

  close(result: ToastResult = 'dismiss'): void {
    if (this.closed) {
      return;
    }

    this.closed = true;
    this.closedSubject.next(result);
    this.closedSubject.complete();
  }
}
