import { Component , computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormStep } from './form-step/form-step';


@Component({
  imports: [RouterLink ,  FormStep],
  selector: 'app-applications-create',
  styleUrl: './applications-create.css',
  templateUrl: './applications-create.html',
})
export class ApplicationsCreate {

  protected readonly currentStep = signal(1);
  protected readonly canGoPrevious = computed(() => this.currentStep() > 1);
  protected readonly canGoNext = computed(() => this.currentStep() < 4);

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
