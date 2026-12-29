import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StudentChangeTracker } from './student-change-tracker';

describe('StudentChangeTracker', () => {
  let component: StudentChangeTracker;
  let fixture: ComponentFixture<StudentChangeTracker>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StudentChangeTracker],
    }).compileComponents();

    fixture = TestBed.createComponent(StudentChangeTracker);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
