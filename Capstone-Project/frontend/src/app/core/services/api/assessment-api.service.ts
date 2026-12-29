import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  AssessmentEligibilityDto,
  AssignmentDto,
  AssignmentRequest,
  GradeSubmissionRequest,
  InstructorQuizDetailDto,
  QuizAttemptResultDto,
  QuizAttemptSummaryDto,
  QuizRequest,
  QuizSummaryDto,
  StudentQuizDetailDto,
  SubmissionDto,
  SubmissionRequest,
} from '../../models/api.models';
import { ApiClientService } from '../api-client.service';

@Injectable({ providedIn: 'root' })
export class AssessmentApiService {
  private readonly api = inject(ApiClientService);

  createAssignment(payload: AssignmentRequest): Observable<AssignmentDto> {
    return this.api.post<AssignmentDto>(this.api.endpoints.assessments.assignments, payload);
  }

  listCourseAssignments(courseId: string): Observable<AssignmentDto[]> {
    return this.api.get<AssignmentDto[]>(this.api.endpoints.assessments.courseAssignments(courseId));
  }

  updateAssignment(id: string, payload: AssignmentRequest): Observable<AssignmentDto> {
    return this.api.put<AssignmentDto>(this.api.endpoints.assessments.assignmentById(id), payload);
  }

  deleteAssignment(id: string): Observable<void> {
    return this.api.delete<void>(this.api.endpoints.assessments.assignmentById(id));
  }

  submitAssignment(assignmentId: string, payload: SubmissionRequest): Observable<SubmissionDto> {
    return this.api.post<SubmissionDto>(
      this.api.endpoints.assessments.assignmentSubmissions(assignmentId),
      payload
    );
  }

  listAssignmentSubmissions(assignmentId: string): Observable<SubmissionDto[]> {
    return this.api.get<SubmissionDto[]>(
      this.api.endpoints.assessments.assignmentSubmissions(assignmentId)
    );
  }

  listMySubmissions(): Observable<SubmissionDto[]> {
    return this.api.get<SubmissionDto[]>(this.api.endpoints.assessments.mySubmissions);
  }

  gradeSubmission(
    submissionId: string,
    payload: GradeSubmissionRequest
  ): Observable<SubmissionDto> {
    return this.api.patch<SubmissionDto>(
      this.api.endpoints.assessments.gradeSubmission(submissionId),
      payload
    );
  }

  createQuiz(payload: QuizRequest): Observable<InstructorQuizDetailDto> {
    return this.api.post<InstructorQuizDetailDto>(this.api.endpoints.assessments.quizzes, payload);
  }

  listCourseQuizzes(courseId: string): Observable<QuizSummaryDto[]> {
    return this.api.get<QuizSummaryDto[]>(this.api.endpoints.assessments.courseQuizzes(courseId));
  }

  /** Student-safe quiz detail (backend never exposes answer keys on this endpoint). */
  getStudentQuizDetail(quizId: string): Observable<StudentQuizDetailDto> {
    return this.api.get<StudentQuizDetailDto>(this.api.endpoints.assessments.quizById(quizId));
  }

  /** Instructor/Admin-only quiz detail containing answer keys. */
  getInstructorQuizManage(quizId: string): Observable<InstructorQuizDetailDto> {
    return this.api.get<InstructorQuizDetailDto>(this.api.endpoints.assessments.quizManage(quizId));
  }

  submitQuizAttempt(quizId: string, answers: number[]): Observable<QuizAttemptResultDto> {
    return this.api.post<QuizAttemptResultDto>(
      this.api.endpoints.assessments.quizAttempts(quizId),
      { answers }
    );
  }

  listMyQuizAttempts(quizId: string): Observable<QuizAttemptSummaryDto[]> {
    return this.api.get<QuizAttemptSummaryDto[]>(
      this.api.endpoints.assessments.myQuizAttempts(quizId)
    );
  }

  checkEligibility(courseId: string): Observable<AssessmentEligibilityDto> {
    return this.api.get<AssessmentEligibilityDto>(this.api.endpoints.assessments.eligibility(courseId));
  }

  exportGradesCsv(courseId: string): Observable<Blob> {
    return this.api.getBlob(this.api.endpoints.assessments.exportGradesCsv(courseId));
  }
}
