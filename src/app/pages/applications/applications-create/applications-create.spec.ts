import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ApplicationsCreate } from './applications-create';

describe('ApplicationsCreate', () => {
  let component: ApplicationsCreate;
  let fixture: ComponentFixture<ApplicationsCreate>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ApplicationsCreate]
    })
      .compileComponents();

    fixture = TestBed.createComponent(ApplicationsCreate);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
