import { Component, Input, Output, EventEmitter } from '@angular/core';

@Component({
  selector: 'app-child',
  standalone: true,
  templateUrl: './child.html',
  styleUrl: './child.css'
})
export class Child {
  @Input() studentName: string = '';
  @Input() studentId: string = '';
  @Input() department: string = '';
  @Input() course: string = '';
  @Input() email: string = '';

  @Output() studentAction = new EventEmitter<string>();

  sendMessageToParent() {
    this.studentAction.emit(
      `${this.studentName} has confirmed their student profile.`
    );
  }
}