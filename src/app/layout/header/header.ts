import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { tablerMenu2 } from '@ng-icons/tabler-icons';

@Component({
  selector: 'app-header',
  imports: [RouterLink, NgIcon],
  providers: [provideIcons({ tablerMenu2 })],
  templateUrl: './header.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'relative z-30 flex h-[var(--app-header-height)] w-full ' +
      'shrink-0 items-stretch border-b border-border-subtle ' +
      'bg-surface-elevated backdrop-blur-xl backdrop-saturate-150 shadow-sm',
  },
})
export class Header {
  readonly drawerOpen = input(false);
  readonly openDrawer = output<void>();
}
