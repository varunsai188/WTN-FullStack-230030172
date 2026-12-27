import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-pipe-demo',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './pipe-demo.html',
  styleUrl: './pipe-demo.css'
})
export class PipeDemo {
  studentName = 'Donthula Varun Sai';
  department = 'COMPUTER SCIENCE';
  currentDate = new Date();
  courseFee = 25000;
  studentMarks = 92.5678;
  attendance = 87.456;
}