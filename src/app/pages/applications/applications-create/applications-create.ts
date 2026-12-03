import { Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormStep, FormStepConfig } from './form-step/form-step';
import { APPLICATION_STEPS } from './application-steps.config';


@Component({
  imports: [RouterLink, FormStep],
  selector: 'app-applications-create',
  styleUrl: './applications-create.css',
  templateUrl: './applications-create.html',
})
export class ApplicationsCreate {

  protected readonly totalSteps = APPLICATION_STEPS.length;

  // 1. حالة القيم العامة للفورم (القيم فقط)
  protected readonly formValues = signal<Record<string, unknown>>({});

  // 2. حالة ملف الـ PDF الخاصة
  protected readonly pdfFile = signal<File | null>(null);

  protected updateFieldValue(event: { name: string; value: unknown }): void {
    this.formValues.update((current) => ({
      ...current,
      [event.name]: event.value,
    }));
  }

  protected updatePdfFile(file: File | null): void {
    this.pdfFile.set(file);
  }

  protected readonly activeStepConfig = computed<FormStepConfig>(() => {
    return (
      APPLICATION_STEPS.find((step) => step.stepNumber === this.currentStep()) ??
      APPLICATION_STEPS[0]
    );
  });
  protected readonly currentStep = signal(1);
  protected readonly canGoPrevious = computed(() => this.currentStep() > 1);
  protected readonly canGoNext = computed(() => this.currentStep() < this.totalSteps);

  protected nextStep(): void {
    if (this.canGoNext()) {
      this.currentStep.update((step) => step + 1);
    }
  }

  protected prevStep(): void {
    if (this.canGoPrevious()) {
      this.currentStep.update((step) => step - 1);
    }
  }
  protected readonly isCurrentStepValid = computed(() => {
    const values = this.formValues();
    const pdf = this.pdfFile();

    return this.activeStepConfig().fields.every((field) => {
      if (!field.required) {
        return true;
      }

      if (field.type === 'file') {
        return pdf !== null;
      }

      const val = values[field.name];
      if (field.type === 'checkbox') {
        return val === true;
      }

      return typeof val === 'string'
        ? val.trim().length > 0
        : val !== undefined && val !== null && val !== '';
    });
  });

  protected submitApplication(): void {

    if (!this.isCurrentStepValid()) {
      console.log('Invalid application:');
      return;
    }

    const payload = {
      values: this.formValues(),
      pdfFile: this.pdfFile(),
    };

    console.log('Submitted application:', payload);
  }

}
