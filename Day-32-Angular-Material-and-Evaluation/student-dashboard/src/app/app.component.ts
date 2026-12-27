import { Component, OnInit, ViewChild, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatListModule } from '@angular/material/list';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatToolbarModule } from '@angular/material/toolbar';
import { ConfirmDialogComponent, StudentDialogComponent } from './dialogs';
import { Student, StudentService } from './student.service';

@Component({
  selector: 'app-root',
  imports: [MatToolbarModule, MatSidenavModule, MatListModule, MatIconModule, MatButtonModule,
    MatTableModule, MatPaginatorModule, MatSortModule, MatFormFieldModule, MatInputModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent implements OnInit {
  private api = inject(StudentService);
  private dialog = inject(MatDialog);
  private snack = inject(MatSnackBar);

  view: 'dashboard' | 'students' = 'dashboard';
  mobile = window.matchMedia('(max-width: 800px)').matches;
  columns = ['id', 'name', 'email', 'course', 'marks', 'actions'];
  data = new MatTableDataSource<Student>([]);

  // Setters run when the table appears on screen
  @ViewChild(MatSort) set sort(s: MatSort) { if (s) this.data.sort = s; }
  @ViewChild(MatPaginator) set paginator(p: MatPaginator) { if (p) this.data.paginator = p; }

  ngOnInit() { this.load(); }

  get total() { return this.data.data.length; }
  get average() {
    return this.total ? Math.round(this.data.data.reduce((a, s) => a + s.marks, 0) / this.total) : 0;
  }
  get passed() { return this.data.data.filter(s => s.marks >= 40).length; }
  get courses() {
    const map = new Map<string, number>();
    this.data.data.forEach(s => map.set(s.course, (map.get(s.course) ?? 0) + 1));
    return [...map].map(([name, count]) => ({ name, count }));
  }

  load() {
    this.api.getAll().subscribe({
      next: list => this.data.data = list,
      error: () => this.notify('Cannot reach the API. Run "npm run api" and reload.')
    });
  }

  search(value: string) {
    this.data.filter = value.trim().toLowerCase();
    this.data.paginator?.firstPage();
  }

  openForm(student?: Student) {
    this.dialog.open(StudentDialogComponent, { width: '420px', data: student ?? null })
      .afterClosed().subscribe((result?: Student) => {
        if (!result) return;
        const request = result.id ? this.api.update(result) : this.api.create(result);
        request.subscribe({
          next: () => { this.load(); this.notify('Student saved'); },
          error: () => this.notify('Save failed. Check that the API is running.')
        });
      });
  }

  remove(s: Student) {
    this.dialog.open(ConfirmDialogComponent, { data: s.name }).afterClosed().subscribe(ok => {
      if (!ok) return;
      this.api.delete(s.id!).subscribe({
        next: () => { this.load(); this.notify('Student deleted'); },
        error: () => this.notify('Delete failed. Check that the API is running.')
      });
    });
  }

  private notify(message: string) { this.snack.open(message, 'Close', { duration: 3500 }); }
}
