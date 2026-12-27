import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <nav>
      <a routerLink="/home" routerLinkActive="active">Home</a>
      <a routerLink="/students" routerLinkActive="active">Students</a>
      <a routerLink="/add-student" routerLinkActive="active">Add student</a>
    </nav>
    <main><router-outlet /></main>`
})
export class App {}
