import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  input,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { tablerLoader2 } from '@ng-icons/tabler-icons';

/** Native HTML button behavior. Prefer `button` unless the control submits or resets a form. */
export type MoeButtonType = 'button' | 'submit' | 'reset';

/**
 * Visual treatment strength, independent of the selected color family.
 *
 * `primary` is filled, `secondary` is soft, `tertiary` is subtle,
 * `outline` is transparent with a border, and `ghost` is transparent without
 * a resting border.
 */
export type MoeButtonVariant =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'outline'
  | 'ghost';

/**
 * Brand or supportive color family applied to the selected variant.
 *
 * `default` uses Primary / Forest, `secondary` uses Secondary / Wheat,
 * `tertiary` uses Tertiary / Umber, and the remaining values use their
 * corresponding status palettes.
 */
export type MoeButtonTone =
  | 'default'
  | 'secondary'
  | 'tertiary'
  | 'danger'
  | 'success'
  | 'warning'
  | 'info';

/** Supported button dimensions and typography scales. */
export type MoeButtonSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'moe-button',
  standalone: true,
  imports: [NgIcon],
  providers: [
    provideIcons({
      tablerLoader2,
    }),
  ],
  host: {
    'data-moe-component': 'button',
    '[class.moe-button-host--full]': 'fullWidth()',
  },
  templateUrl: './button.html',
  styleUrl: './button.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
/**
 * Accessible action button with independent treatment, color, size, loading,
 * and layout inputs.
 *
 * Content is projected into the default slot. Optional leading and trailing
 * content can use `moeButtonIcon`, `moeButtonPrefix`, and `moeButtonSuffix`.
 */
export class MoeButton {
  /** Native button type. Defaults to `button` to avoid accidental form submission. */
  readonly type = input<MoeButtonType>('button');

  /** Visual treatment: filled, soft, subtle, outline, or ghost. */
  readonly variant = input<MoeButtonVariant>('primary');

  /** Brand or supportive color family. `default` maps to Primary / Forest. */
  readonly tone = input<MoeButtonTone>('default');

  /** Component size. */
  readonly size = input<MoeButtonSize>('sm');

  /** Accessible name override, required when `iconOnly` is true. */
  readonly ariaLabel = input<string | null>(null);

  /** Toggle state. Leave `null` for buttons that are not toggle controls. */
  readonly ariaPressed = input<boolean | null>(null);

  /** Prevents interaction and applies the disabled visual treatment. */
  readonly disabled = input(false, { transform: booleanAttribute });

  /** Shows a spinner, preserves button width, and temporarily disables interaction. */
  readonly loading = input(false, { transform: booleanAttribute });

  /** Expands the host and native button to the available inline width. */
  readonly fullWidth = input(false, { transform: booleanAttribute });

  /** Produces a square icon control and hides ordinary projected text. */
  readonly iconOnly = input(false, { transform: booleanAttribute });
}
