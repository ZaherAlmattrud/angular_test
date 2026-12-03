import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormStep } from './form-step';

describe('FormStep', () => {
  let component: FormStep;
  let fixture: ComponentFixture<FormStep>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FormStep]
    })
      .compileComponents();

    fixture = TestBed.createComponent(FormStep);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
