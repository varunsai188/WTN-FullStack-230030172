import {
  Component,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges
} from '@angular/core';

interface Student {
  id: string;
  name: string;
  department: string;
  course: string;
  marks: number;
}

@Component({
  selector: 'app-student-change-tracker',
  standalone: true,
  imports: [],
  templateUrl: './student-change-tracker.html',
  styleUrl: './student-change-tracker.css'
})
export class StudentChangeTracker implements OnChanges, OnDestroy {

  @Input() student: Student | null = null;

  changeHistory: string[] = [];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['student'] && this.student) {

      const message = changes['student'].firstChange
        ? `Initial student received: ${this.student.name}`
        : `Student changed to: ${this.student.name}`;

      this.changeHistory.unshift(message);

      console.log('ngOnChanges:', message);

      if (this.changeHistory.length > 10) {
        this.changeHistory.pop();
      }
    }
  }

  // Exercise 4: Component cleanup
  ngOnDestroy(): void {
    console.log('ngOnDestroy: Student Change Tracker destroyed');

    console.log('Student Change Tracker cleanup completed.');
  }
}