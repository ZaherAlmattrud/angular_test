import { Component , input , output } from '@angular/core';

export interface StepFieldValueChange {
  name: string;
  value: unknown;
}

export type FormFieldType = 'text' | 'email' | 'tel' | 'number' | 'checkbox' | 'select' | 'file' ;
export interface FormFieldOption {
  label: string;
  value: string;
}
export interface FormFieldConfig {
  name: string;
  label: string;
  type: FormFieldType;
  placeholder?: string;
  required?: boolean;
  accept?: string;
  multiple?: boolean;
  options?: readonly FormFieldOption[];
}

export interface FormStepConfig {
  stepNumber: number;
  title: string;
  description?: string;
  fields: readonly FormFieldConfig[];
}

@Component({
  imports: [],
  selector: 'app-form-step',
  styleUrl: './form-step.css',
  templateUrl: './form-step.html',
})
export class FormStep {

  public readonly config = input.required<FormStepConfig>();

  public readonly values = input<Record<string, unknown>>({});
  public readonly pdfFileName = input<string | null>(null);

  public readonly valueChange = output<StepFieldValueChange>();
  public readonly pdfSelect = output<File | null>();

  protected getStringValue(name: string): string {
    const val = this.values()[name];
    return typeof val === 'string' || typeof val === 'number' ? String(val) : '';
  }

  protected getBooleanValue(name: string): boolean {
    return this.values()[name] === true;
  }

  protected onFieldInput(name: string, event: Event): void {
    const target = event.target as HTMLInputElement | HTMLSelectElement;

    if (target instanceof HTMLInputElement && target.type === 'checkbox') {
      this.valueChange.emit({ name, value: target.checked });
      return;
    }

    if (target instanceof HTMLInputElement && target.type === 'number') {
      const numericValue = target.value === '' ? null : Number(target.value);
      this.valueChange.emit({ name, value: numericValue });
      return;
    }

    this.valueChange.emit({ name, value: target.value });
  }

  protected onPdfChange(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0] ?? null;

    if (!file) {
      this.pdfSelect.emit(null);
      return;
    }

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      inputEl.value = '';
      this.pdfSelect.emit(null);
      return;
    }

    this.pdfSelect.emit(file);
  }


}
