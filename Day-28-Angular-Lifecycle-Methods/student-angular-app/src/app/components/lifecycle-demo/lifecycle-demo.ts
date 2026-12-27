import {
  Component,
  OnInit,
  DoCheck,
  AfterContentInit,
  AfterContentChecked,
  AfterViewInit,
  AfterViewChecked,
  OnDestroy
} from '@angular/core';

import {
  StudentChangeTracker
} from '../student-change-tracker/student-change-tracker';

interface Student {
  id: string;
  name: string;
  department: string;
  course: string;
  marks: number;
}

@Component({
  selector: 'app-lifecycle-demo',
  standalone: true,
  imports: [StudentChangeTracker],
  templateUrl: './lifecycle-demo.html',
  styleUrl: './lifecycle-demo.css'
})
export class LifecycleDemo implements
  OnInit,
  DoCheck,
  AfterContentInit,
  AfterContentChecked,
  AfterViewInit,
  AfterViewChecked,
  OnDestroy {

  lifecycleEvents: string[] = [];

  students: Student[] = [];
  studentsLoaded = false;

  selectedStudent: Student | null = null;

  // Exercise 4: Control child component visibility
  showChangeTracker = true;

  constructor() {
    this.logEvent('Constructor: Component instance created');
  }

  // Exercise 2: ngOnInit
  ngOnInit(): void {
    this.loadStudents();

    this.selectedStudent = { ...this.students[0] };

    this.logEvent('ngOnInit: Component initialized');
    this.logEvent('ngOnInit: Student records loaded successfully');
  }

  loadStudents(): void {
    this.students = [
      {
        id: '2300030172',
        name: 'Donthula Varun Sai',
        department: 'Computer Science',
        course: 'Full Stack Development',
        marks: 92
      },
      {
        id: '2300030173',
        name: 'Rahul Kumar',
        department: 'Computer Science',
        course: 'Java Programming',
        marks: 85
      },
      {
        id: '2300030174',
        name: 'Priya Sharma',
        department: 'Information Technology',
        course: 'React JS',
        marks: 89
      },
      {
        id: '2300030175',
        name: 'Arjun Reddy',
        department: 'Software Engineering',
        course: 'Full Stack Development',
        marks: 78
      },
      {
        id: '2300030176',
        name: 'Sneha Patel',
        department: 'Data Science',
        course: 'Python Programming',
        marks: 95
      }
    ];

    this.studentsLoaded = true;

    console.log('Student records loaded:', this.students);
  }

  // Exercise 3: ngOnChanges
  selectStudent(student: Student): void {
    this.selectedStudent = { ...student };

    this.logEvent(`Student selected: ${student.name}`);
  }

  // Exercise 4: ngOnDestroy demonstration
  toggleChangeTracker(): void {
    this.showChangeTracker = !this.showChangeTracker;

    if (this.showChangeTracker) {
      this.logEvent('Student Change Tracker recreated');
    } else {
      this.logEvent('Student Change Tracker removal requested');
    }
  }

  ngDoCheck(): void {
    this.logEvent('ngDoCheck: Component checked');
  }

  ngAfterContentInit(): void {
    this.logEvent('ngAfterContentInit: Projected content initialized');
  }

  ngAfterContentChecked(): void {
    this.logEvent('ngAfterContentChecked: Projected content checked');
  }

  ngAfterViewInit(): void {
    this.logEvent('ngAfterViewInit: Component view initialized');
  }

  ngAfterViewChecked(): void {
    this.logEvent('ngAfterViewChecked: Component view checked');
  }

  ngOnDestroy(): void {
    this.logEvent('ngOnDestroy: Lifecycle Demo destroyed');

    console.log('Lifecycle Demo component destroyed');
  }

  logEvent(message: string): void {
    console.log(message);

    this.lifecycleEvents.unshift(message);

    if (this.lifecycleEvents.length > 15) {
      this.lifecycleEvents.pop();
    }
  }

  clearLogs(): void {
    this.lifecycleEvents = [];
    console.clear();
  }

  get averageMarks(): string {
    if (!this.students.length) {
      return '0.0';
    }

    const total = this.students.reduce(
      (sum, student) => sum + student.marks,
      0
    );

    return (total / this.students.length).toFixed(1);
  }
}