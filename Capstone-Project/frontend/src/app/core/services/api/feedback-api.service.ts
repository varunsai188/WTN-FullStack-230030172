import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  BackendFeedbackStatus,
  CourseFeedbackSummaryDto,
  CreateFeedbackRequest,
  FeedbackDto,
  PageResponse,
  TestimonialDto,
} from '../../models/api.models';
import { ApiClientService } from '../api-client.service';

@Injectable({ providedIn: 'root' })
export class FeedbackApiService {
  private readonly api = inject(ApiClientService);

  getCourseFeedback(courseId: string): Observable<CourseFeedbackSummaryDto> {
    return this.api.get<CourseFeedbackSummaryDto>(this.api.endpoints.feedback.byCourse(courseId));
  }

  listInstructorFeedback(page = 0, size = 50): Observable<PageResponse<FeedbackDto>> {
    return this.api.getPage<FeedbackDto>(this.api.endpoints.feedback.instructorMe, {
      params: { page, size },
    });
  }

  listAllFeedback(page = 0, size = 50): Observable<PageResponse<FeedbackDto>> {
    return this.api.getPage<FeedbackDto>(this.api.endpoints.feedback.base, {
      params: { page, size },
    });
  }

  submitFeedback(payload: CreateFeedbackRequest): Observable<FeedbackDto> {
    return this.api.post<FeedbackDto>(this.api.endpoints.feedback.base, payload);
  }

  replyToFeedback(id: string, reply: string): Observable<FeedbackDto> {
    return this.api.post<FeedbackDto>(this.api.endpoints.feedback.reply(id), { reply });
  }

  moderateFeedback(id: string, status: BackendFeedbackStatus): Observable<FeedbackDto> {
    return this.api.patch<FeedbackDto>(this.api.endpoints.feedback.moderate(id), { status });
  }

  deleteFeedback(id: string): Observable<void> {
    return this.api.delete<void>(this.api.endpoints.feedback.byId(id));
  }

  getPublicTestimonials(): Observable<TestimonialDto[]> {
    return this.api.get<TestimonialDto[]>(this.api.endpoints.feedback.publicTestimonials);
  }
}
