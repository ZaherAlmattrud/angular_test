import { Component , input } from '@angular/core';

@Component({
  imports: [],
  selector: 'app-form-step',
  styleUrl: './form-step.css',
  templateUrl: './form-step.html',
})
export class FormStep {

  public readonly stepNumber = input.required<number>();
  public readonly title = input.required<string>();
  
}
