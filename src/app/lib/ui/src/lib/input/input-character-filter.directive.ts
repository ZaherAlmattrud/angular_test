import {
  Directive,
  ElementRef,
  HostListener,
  inject,
  Input,
  booleanAttribute,
} from '@angular/core';
import { MoeInput } from './input';

/** Filters disallowed characters from shared text inputs as the user types or pastes. */
@Directive({
  selector: '[moeArabicOnly], [moeDigitsOnly], [moeDecimalOnly]',
  standalone: true,
})
export class MoeInputCharacterFilterDirective {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly input = inject(MoeInput, { host: true });

  @Input({ transform: booleanAttribute }) moeArabicOnly = false;
  @Input({ transform: booleanAttribute }) moeDigitsOnly = false;
  @Input({ transform: booleanAttribute }) moeDecimalOnly = false;

  @HostListener('input', ['$event'])
  onInput(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || !this.host.nativeElement.contains(target)) {
      return;
    }

    const filtered = this.filter(target.value);
    if (filtered === target.value) return;

    const caret = target.selectionStart ?? filtered.length;
    const prefix = target.value.slice(0, caret);
    const filteredPrefix = this.filter(prefix);
    target.value = filtered;
    this.input.acceptInputValue(filtered);
    target.setSelectionRange(filteredPrefix.length, filteredPrefix.length);
  }

  private filter(value: string): string {
    if (this.moeArabicOnly) {
      return value.replace(/[^\p{Script=Arabic}\p{Mark} ]/gu, '');
    }

    if (this.moeDigitsOnly) {
      return value.replace(/[^0-9]/g, '');
    }

    if (this.moeDecimalOnly) {
      const digitsAndSeparator = value.replace(/[^0-9.]/g, '');
      const [integer = '', ...fractionParts] = digitsAndSeparator.split('.');
      return fractionParts.length ? `${integer}.${fractionParts.join('')}` : integer;
    }

    return value;
  }
}
