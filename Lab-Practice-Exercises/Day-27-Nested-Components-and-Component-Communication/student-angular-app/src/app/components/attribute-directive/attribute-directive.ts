import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-attribute-directive',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './attribute-directive.html',
  styleUrl: './attribute-directive.css'
})
export class AttributeDirective {
  isActive: boolean = true;
  isHighlighted: boolean = false;

  textColor: string = 'darkblue';
  backgroundColor: string = '#e8f0ff';
  fontSize: string = '18px';

  changeStyle(): void {
    this.isHighlighted = !this.isHighlighted;

    this.textColor = this.isHighlighted ? 'white' : 'darkblue';
    this.backgroundColor = this.isHighlighted ? '#1e3a8a' : '#e8f0ff';
    this.fontSize = this.isHighlighted ? '22px' : '18px';
  }

  toggleStatus(): void {
    this.isActive = !this.isActive;
  }
}