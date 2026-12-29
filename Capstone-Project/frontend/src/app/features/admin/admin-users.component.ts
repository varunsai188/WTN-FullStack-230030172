import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { isCapabilityAvailable } from '../../core/config/api.config';
import { extractPageContent, mapUserProfileToUser, parseProblemDetail } from '../../core/mappers/api.mappers';
import { User, UserRole, UserStatus } from '../../core/models/lms.models';
import { UserApiService } from '../../core/services/api/user-api.service';
import { AuthService } from '../../core/services/auth.service';
import { LearnSphereStoreService } from '../../core/services/learnsphere-store.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'ls-admin-users',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule, IconComponent],
  template: `
    <div class="ls-page-header">
      <div>
        <h1 class="ls-page-title">User Management</h1>
        <p class="ls-page-subtitle">Manage accounts, assign platform roles, and control account status.</p>
      </div>
      @if (canPromoteRoles) {
        <button type="button" class="ls-btn ls-btn-primary ls-btn-sm" (click)="showAdd.set(true)">
          <ls-icon name="user-plus" [size]="15" /> Add User
        </button>
      }
    </div>

    <div class="ls-card">
      <div class="ls-toolbar">
        <div class="ls-input-wrap ls-search-box">
          <span class="ls-input-icon"><ls-icon name="search" [size]="16" /></span>
          <input type="text" class="ls-input" [ngModel]="query()" (ngModelChange)="query.set($event); page.set(1)" placeholder="Search by name or email..." />
        </div>
        <div class="ls-toolbar-filters">
          <select class="ls-select" style="width:auto" [ngModel]="roleFilter()" (ngModelChange)="roleFilter.set($event); page.set(1)">
            <option value="">All Roles</option>
            <option value="STUDENT">Student</option>
            <option value="INSTRUCTOR">Instructor</option>
            <option value="ADMIN">Admin</option>
          </select>
          <select class="ls-select" style="width:auto" [ngModel]="statusFilter()" (ngModelChange)="statusFilter.set($event); page.set(1)">
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>
      </div>

      <div class="ls-table-wrap">
        <table class="ls-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Role</th>
              <th>Location</th>
              <th>Joined</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (u of paged(); track u.id) {
              <tr>
                <td>
                  <div class="ls-flex ls-items-center ls-gap-3">
                    <span class="ls-avatar ls-avatar-sm" [style.background]="u.avatarColor">{{ u.avatarInitials }}</span>
                    <div>
                      <div class="ls-font-semibold ls-text-primary">{{ u.name }}</div>
                      <div class="ls-text-xs ls-text-muted">{{ u.email }}</div>
                    </div>
                  </div>
                </td>
                <td>
                  @if (canPromoteRoles) {
                    <select
                      class="ls-select"
                      style="width:auto; padding:5px 8px; font-size:0.8rem"
                      [ngModel]="u.role"
                      [disabled]="u.id === auth.currentUser()?.id"
                      (ngModelChange)="changeRole(u.id, $event)"
                    >
                      <option value="STUDENT">STUDENT</option>
                      <option value="INSTRUCTOR">INSTRUCTOR</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                  } @else {
                    <span class="ls-badge ls-badge-neutral">{{ u.role }}</span>
                  }
                </td>
                <td>{{ u.location }}</td>
                <td>{{ u.joinedDate }}</td>
                <td>
                  <span class="ls-badge" [class]="u.status === 'ACTIVE' ? 'ls-badge-success' : 'ls-badge-danger'">{{ u.status }}</span>
                </td>
                <td>
                  <button
                    type="button"
                    class="ls-btn ls-btn-sm"
                    [class]="u.status === 'ACTIVE' ? 'ls-btn-danger-soft' : 'ls-btn-soft'"
                    [disabled]="u.id === auth.currentUser()?.id"
                    [title]="u.id === auth.currentUser()?.id ? 'You cannot suspend your own active admin session' : ''"
                    (click)="toggleStatus(u.id, u.status)"
                  >
                    {{ u.id === auth.currentUser()?.id ? 'Current' : (u.status === 'ACTIVE' ? 'Suspend' : 'Activate') }}
                  </button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <div class="ls-pagination">
        <span>Showing {{ paged().length }} of {{ filtered().length }} users</span>
        <div class="ls-pagination-btns">
          <button type="button" class="ls-page-btn" [disabled]="page() <= 1" (click)="page.set(page() - 1)">Prev</button>
          <span class="ls-page-btn active">{{ page() }} / {{ totalPages() }}</span>
          <button type="button" class="ls-page-btn" [disabled]="page() >= totalPages()" (click)="page.set(page() + 1)">Next</button>
        </div>
      </div>
    </div>

    @if (showAdd()) {
      <div class="ls-modal-backdrop" (click)="showAdd.set(false)">
        <div class="ls-modal" (click)="$event.stopPropagation()">
          <div class="ls-modal-header">
            <h3 class="ls-card-title">Add New User</h3>
            <button type="button" class="ls-btn-icon" (click)="showAdd.set(false)"><ls-icon name="x" [size]="19" /></button>
          </div>
          <form [formGroup]="form" (ngSubmit)="addUser()">
            <div class="ls-modal-body ls-flex-col ls-gap-4">
              <div class="ls-form-group">
                <label class="ls-label">Full Name</label>
                <input type="text" class="ls-input" formControlName="name" />
              </div>
              <div class="ls-form-group">
                <label class="ls-label">Email</label>
                <input type="email" class="ls-input" formControlName="email" />
              </div>
              <div class="ls-form-row">
                <div class="ls-form-group">
                  <label class="ls-label">Role</label>
                  <select class="ls-select" formControlName="role">
                    <option value="STUDENT">Student</option>
                    <option value="INSTRUCTOR">Instructor</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </div>
                <div class="ls-form-group">
                  <label class="ls-label">Location</label>
                  <input type="text" class="ls-input" formControlName="location" />
                </div>
              </div>
            </div>
            <div class="ls-modal-footer">
              <button type="button" class="ls-btn ls-btn-secondary" (click)="showAdd.set(false)">Cancel</button>
              <button type="submit" class="ls-btn ls-btn-primary" [disabled]="form.invalid">Create User</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
})
export class AdminUsersComponent implements OnInit {
  private readonly store = inject(LearnSphereStoreService);
  private readonly userApi = inject(UserApiService);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  readonly canPromoteRoles = isCapabilityAvailable('adminRolePromotion', this.auth.isMockMode());
  readonly query = signal('');
  readonly roleFilter = signal('');
  readonly statusFilter = signal('');
  readonly page = signal(1);
  readonly pageSize = 6;
  readonly showAdd = signal(false);
  private readonly liveUsers = signal<User[]>([]);

  readonly form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    role: ['STUDENT' as UserRole],
    location: ['Global'],
  });

  readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const list = this.auth.isMockMode() ? this.store.users() : this.liveUsers();
    return list.filter((u) => {
      if (this.roleFilter() && u.role !== this.roleFilter()) return false;
      if (this.statusFilter() && u.status !== this.statusFilter()) return false;
      if (q && !`${u.name} ${u.email}`.toLowerCase().includes(q)) return false;
      return true;
    });
  });

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / this.pageSize)));
  readonly paged = computed(() => {
    const start = (this.page() - 1) * this.pageSize;
    return this.filtered().slice(start, start + this.pageSize);
  });

  ngOnInit(): void {
    if (!this.auth.isMockMode()) {
      this.reloadLive();
    }
  }

  private reloadLive(): void {
    this.userApi.listUsers({ page: 0, size: 100 }).subscribe({
      next: (res) => this.liveUsers.set(extractPageContent(res).map((u) => mapUserProfileToUser(u))),
      error: (err: unknown) => this.toast.error('Failed to load users', parseProblemDetail(err).detail),
    });
  }

  changeRole(id: string, role: UserRole): void {
    if (!this.canPromoteRoles) return;
    const admin = this.auth.currentUser();
    if (!admin || id === admin.id) return;
    this.store.updateUserRole(admin, id, role);
    this.toast.success('Role updated', `Assigned ${role}`);
  }

  toggleStatus(id: string, current: string): void {
    const admin = this.auth.currentUser();
    if (!admin || id === admin.id) return;
    const next: UserStatus = current === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    if (!this.auth.isMockMode()) {
      this.userApi.updateStatus(id, next).subscribe({
        next: () => {
          this.toast.info(`User ${next.toLowerCase()}`);
          this.reloadLive();
        },
        error: (err: unknown) => this.toast.error('Status update failed', parseProblemDetail(err).detail),
      });
      return;
    }
    this.store.updateUserStatus(admin, id, next);
    this.toast.info(`User ${next.toLowerCase()}`);
  }

  addUser(): void {
    if (!this.canPromoteRoles) return;
    const admin = this.auth.currentUser();
    if (!admin || this.form.invalid) return;
    const v = this.form.getRawValue();
    this.store.addUser(admin, {
      name: v.name.trim(),
      email: v.email.trim(),
      role: v.role,
      status: 'ACTIVE',
      headline: v.role === 'INSTRUCTOR' ? 'Faculty Instructor' : 'LearnSphere Member',
      bio: 'Added by platform administrator.',
      avatarColor: '#3730a3',
      location: v.location || 'Global',
      verified: true,
    });
    this.form.reset({ name: '', email: '', role: 'STUDENT', location: 'Global' });
    this.showAdd.set(false);
    this.toast.success('User added');
  }
}
