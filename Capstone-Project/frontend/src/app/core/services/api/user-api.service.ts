import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  PageResponse,
  UpdateProfileRequest,
  UserProfileDto,
  UserRoleDto,
} from '../../models/api.models';
import type { UserRole, UserStatus } from '../../models/lms.models';
import { ApiClientService } from '../api-client.service';

export interface UserQueryParams {
  q?: string;
  role?: UserRole | '';
  status?: UserStatus | '';
  page?: number;
  size?: number;
}

@Injectable({ providedIn: 'root' })
export class UserApiService {
  private readonly api = inject(ApiClientService);

  getMe(): Observable<UserProfileDto> {
    return this.api.get<UserProfileDto>(this.api.endpoints.users.me);
  }

  updateMe(payload: UpdateProfileRequest): Observable<UserProfileDto> {
    return this.api.put<UserProfileDto>(this.api.endpoints.users.me, payload);
  }

  getById(id: string): Observable<UserProfileDto> {
    return this.api.get<UserProfileDto>(this.api.endpoints.users.byId(id));
  }

  getRole(id: string): Observable<UserRoleDto> {
    return this.api.get<UserRoleDto>(this.api.endpoints.users.role(id));
  }

  listUsers(params?: UserQueryParams): Observable<PageResponse<UserProfileDto>> {
    return this.api.getPage<UserProfileDto>(this.api.endpoints.users.base, {
      params: {
        q: params?.q?.trim() || undefined,
        role: params?.role || undefined,
        status: params?.status || undefined,
        page: params?.page ?? 0,
        size: params?.size ?? 50,
      },
    });
  }

  updateStatus(id: string, status: UserStatus): Observable<UserProfileDto> {
    return this.api.patch<UserProfileDto>(this.api.endpoints.users.status(id), { status });
  }
}
