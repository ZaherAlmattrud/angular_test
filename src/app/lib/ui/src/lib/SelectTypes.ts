// select.types.ts

export type MoeSelectSize = 'sm' | 'md' | 'lg';

export type MoeSelectValue = string | number;

export interface MoeSelectOption {
  readonly label: string;
  readonly value: MoeSelectValue;
  readonly disabled?: boolean;
  readonly hidden?: boolean;
  readonly wrapLabel?: boolean;
}

export interface MoeSelectOptionGroup {
  readonly label: string;
  readonly options: readonly MoeSelectOption[];
  readonly disabled?: boolean;
}
