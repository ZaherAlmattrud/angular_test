import {
  ChangeDetectionStrategy,
  Component,
} from '@angular/core';

@Component({
  selector: 'app-footer',
  standalone: true,
  templateUrl: './footer.html',
  styleUrl: './footer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'contentinfo',
    class: 'relative flex w-full shrink-0',
  },
})
export class Footer {
  protected readonly currentYear = new Date().getFullYear();
}
