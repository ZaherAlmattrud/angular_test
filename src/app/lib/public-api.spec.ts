import { FormControl } from '@angular/forms';
import { MoeActionMenu, MoeButton } from '@moe/shared/ui/actions';
import { MoeDropdown, MoeInput, type MoeDropdownItem } from '@moe/shared/ui/forms';
import { MoeDialog, MoeTooltip } from '@moe/shared/ui/overlays';
import { MoeBreadcrumb } from '@moe/shared/ui/navigation';
import { ScrollRevealDirective } from '@moe/shared/ui/motion';
import { ToastService } from '@moe/shared/ui/feedback';
import { MoeMoneyFormatPipe } from '@moe/shared/ui';
import { AppValidators, VALIDATION_MESSAGES } from '@moe/shared/validation';
import { ThemeService } from '@moe/shared/theme';
import { ApiClientService, provideAppCore } from '@moe/core';

describe('starter public imports', () => {
  it('resolves the reusable Angular controls and services through their documented aliases', () => {
    expect([
      MoeActionMenu, MoeButton, MoeDropdown, MoeInput, MoeDialog, MoeTooltip,
      MoeBreadcrumb, ScrollRevealDirective, ToastService, ThemeService, ApiClientService,
      provideAppCore,
    ].every(Boolean)).toBe(true);
  });

  it('exposes working validation, dropdown types, and money formatting', () => {
    const control = new FormControl('  ', AppValidators.notBlank());
    const item: MoeDropdownItem = { id: 'one', label: 'One', value: 1 };
    expect(control.hasError('notBlank')).toBe(true);
    expect(VALIDATION_MESSAGES['notBlank']).toBeTruthy();
    expect(item.value).toBe(1);
    expect(new MoeMoneyFormatPipe().transform('1234.50 USD')).toBe('1,234.50 USD');
  });
});
