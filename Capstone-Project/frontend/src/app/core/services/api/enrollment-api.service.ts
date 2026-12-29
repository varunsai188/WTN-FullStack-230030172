import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  AdminAnalyticsDto,
  EnrollmentCheckDto,
  EnrollmentDto,
  EnrollmentStatusDto,
  InstructorAnalyticsDto,
  PageResponse,
  StudentAnalyticsDto,
  WishlistItemDto,
} from '../../models/api.models';
import { ApiClientService } from '../api-client.service';

@Injectable({ providedIn: 'root' })
export class EnrollmentApiService {
  private readonly api = inject(ApiClientService);

  enroll(courseId: string): Observable<EnrollmentDto> {
    return this.api.post<EnrollmentDto>(this.api.endpoints.enrollments.base, { courseId });
  }

  listMyEnrollments(page = 0, size = 50): Observable<PageResponse<EnrollmentDto>> {
    return this.api.getPage<EnrollmentDto>(this.api.endpoints.enrollments.me, {
      params: { page, size },
    });
  }

  checkEnrollment(courseId: string): Observable<EnrollmentCheckDto> {
    return this.api.get<EnrollmentCheckDto>(this.api.endpoints.enrollments.check, {
      params: { courseId },
    });
  }

  getEnrollmentStatus(courseId: string): Observable<EnrollmentStatusDto> {
    return this.api.get<EnrollmentStatusDto>(this.api.endpoints.enrollments.status, {
      params: { courseId },
    });
  }

  listByCourse(courseId: string, page = 0, size = 50): Observable<PageResponse<EnrollmentDto>> {
    return this.api.getPage<EnrollmentDto>(this.api.endpoints.enrollments.byCourse(courseId), {
      params: { page, size },
    });
  }

  listAll(page = 0, size = 50): Observable<PageResponse<EnrollmentDto>> {
    return this.api.getPage<EnrollmentDto>(this.api.endpoints.enrollments.base, {
      params: { page, size },
    });
  }

  toggleLessonCompletion(
    enrollmentId: string,
    lessonId: string,
    minutesSpent?: number
  ): Observable<EnrollmentDto> {
    return this.api.post<EnrollmentDto>(
      this.api.endpoints.enrollments.toggleLesson(enrollmentId, lessonId),
      minutesSpent != null ? { minutesSpent } : {}
    );
  }

  listWishlist(): Observable<WishlistItemDto[]> {
    return this.api.get<WishlistItemDto[]>(this.api.endpoints.enrollments.wishlistMe);
  }

  addToWishlist(courseId: string): Observable<WishlistItemDto> {
    return this.api.post<WishlistItemDto>(this.api.endpoints.enrollments.wishlistItem(courseId), {});
  }

  removeFromWishlist(courseId: string): Observable<void> {
    return this.api.delete<void>(this.api.endpoints.enrollments.wishlistItem(courseId));
  }

  getStudentAnalytics(): Observable<StudentAnalyticsDto> {
    return this.api.get<StudentAnalyticsDto>(this.api.endpoints.enrollments.studentAnalytics);
  }

  getInstructorAnalytics(): Observable<InstructorAnalyticsDto> {
    return this.api.get<InstructorAnalyticsDto>(this.api.endpoints.enrollments.instructorAnalytics);
  }

  getAdminAnalytics(): Observable<AdminAnalyticsDto> {
    return this.api.get<AdminAnalyticsDto>(this.api.endpoints.enrollments.adminAnalytics);
  }

  exportEnrollmentsCsv(): Observable<Blob> {
    return this.api.getBlob(this.api.endpoints.enrollments.exportCsv);
  }
}
