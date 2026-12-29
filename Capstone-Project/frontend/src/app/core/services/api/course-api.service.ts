import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  CategoryDto,
  CategoryRequest,
  CourseDto,
  CourseUpsertRequest,
  PageResponse,
  RejectCourseRequest,
} from '../../models/api.models';
import type { CourseLevel, CourseStatus } from '../../models/lms.models';
import { ApiClientService } from '../api-client.service';

export interface CourseQueryParams {
  q?: string;
  categoryId?: string;
  level?: CourseLevel | '';
  priceType?: string;
  minRating?: number;
  duration?: string;
  featured?: boolean;
  instructorId?: string;
  page?: number;
  size?: number;
  sort?: string;
}

export interface AdminCourseQueryParams {
  q?: string;
  categoryId?: string;
  status?: CourseStatus | '';
  page?: number;
  size?: number;
}

@Injectable({ providedIn: 'root' })
export class CourseApiService {
  private readonly api = inject(ApiClientService);

  listPublicCourses(params?: CourseQueryParams): Observable<PageResponse<CourseDto>> {
    return this.api.getPage<CourseDto>(this.api.endpoints.courses.base, {
      params: {
        q: params?.q?.trim() || undefined,
        categoryId: params?.categoryId || undefined,
        level: params?.level || undefined,
        priceType: params?.priceType && params.priceType !== 'all' ? params.priceType : undefined,
        minRating: params?.minRating && params.minRating > 0 ? params.minRating : undefined,
        duration: params?.duration && params.duration !== 'all' ? params.duration : undefined,
        featured: params?.featured,
        instructorId: params?.instructorId || undefined,
        page: params?.page ?? 0,
        size: params?.size ?? 24,
        sort: params?.sort || undefined,
      },
    });
  }

  listMyCourses(page = 0, size = 50): Observable<PageResponse<CourseDto>> {
    return this.api.getPage<CourseDto>(this.api.endpoints.courses.mine, {
      params: { page, size },
    });
  }

  listAdminCourses(params?: AdminCourseQueryParams): Observable<PageResponse<CourseDto>> {
    return this.api.getPage<CourseDto>(this.api.endpoints.courses.adminList, {
      params: {
        q: params?.q?.trim() || undefined,
        categoryId: params?.categoryId || undefined,
        status: params?.status || undefined,
        page: params?.page ?? 0,
        size: params?.size ?? 50,
      },
    });
  }

  getCourseById(id: string): Observable<CourseDto> {
    return this.api.get<CourseDto>(this.api.endpoints.courses.byId(id));
  }

  createCourse(payload: CourseUpsertRequest): Observable<CourseDto> {
    return this.api.post<CourseDto>(this.api.endpoints.courses.base, payload);
  }

  updateCourse(id: string, payload: CourseUpsertRequest): Observable<CourseDto> {
    return this.api.put<CourseDto>(this.api.endpoints.courses.byId(id), payload);
  }

  deleteCourse(id: string): Observable<void> {
    return this.api.delete<void>(this.api.endpoints.courses.byId(id));
  }

  submitForApproval(id: string): Observable<CourseDto> {
    return this.api.post<CourseDto>(this.api.endpoints.courses.submitForApproval(id), {});
  }

  approveCourse(id: string): Observable<CourseDto> {
    return this.api.post<CourseDto>(this.api.endpoints.courses.approve(id), {});
  }

  rejectCourse(id: string, reason: string): Observable<CourseDto> {
    const body: RejectCourseRequest = { reason };
    return this.api.post<CourseDto>(this.api.endpoints.courses.reject(id), body);
  }

  setFeatured(id: string, featured: boolean): Observable<CourseDto> {
    return this.api.patch<CourseDto>(this.api.endpoints.courses.featured(id), { featured });
  }

  setStatus(id: string, status: CourseStatus): Observable<CourseDto> {
    return this.api.patch<CourseDto>(this.api.endpoints.courses.status(id), { status });
  }

  listCategories(): Observable<CategoryDto[]> {
    return this.api.get<CategoryDto[]>(this.api.endpoints.courses.categories);
  }

  createCategory(payload: CategoryRequest): Observable<CategoryDto> {
    return this.api.post<CategoryDto>(this.api.endpoints.courses.categories, payload);
  }

  updateCategory(id: string, payload: CategoryRequest): Observable<CategoryDto> {
    return this.api.put<CategoryDto>(this.api.endpoints.courses.categoryById(id), payload);
  }

  deleteCategory(id: string): Observable<void> {
    return this.api.delete<void>(this.api.endpoints.courses.categoryById(id));
  }
}
