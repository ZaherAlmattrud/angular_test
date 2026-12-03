import { Component , input } from '@angular/core';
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


}
