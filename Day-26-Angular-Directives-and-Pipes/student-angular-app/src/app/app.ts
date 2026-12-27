
import { Component } from '@angular/core';

import { Student } from './components/student/student';
import { DirectiveDemo } from './components/directive-demo/directive-demo';
import { AttributeDirective } from './components/attribute-directive/attribute-directive';
import { PipeDemo } from './components/pipe-demo/pipe-demo';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    Student,
    DirectiveDemo,
    AttributeDirective,
    PipeDemo
  ],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  activeTab: string = 'dashboard';

  setTab(tab: string): void {
    this.activeTab = tab;
  }
}
