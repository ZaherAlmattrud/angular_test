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

}
