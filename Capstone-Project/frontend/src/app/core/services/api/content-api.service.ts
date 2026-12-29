import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  CourseContentStatsDto,
  CurriculumDto,
  LessonDto,
  LessonRequest,
  NoteDto,
  ResourceDto,
  ResourceRequest,
  SectionDto,
  SectionRequest,
} from '../../models/api.models';
import { ApiClientService } from '../api-client.service';

@Injectable({ providedIn: 'root' })
export class ContentApiService {
  private readonly api = inject(ApiClientService);

  getCurriculum(courseId: string): Observable<CurriculumDto> {
    return this.api.get<CurriculumDto>(this.api.endpoints.content.curriculum(courseId));
  }

  getCourseStats(courseId: string): Observable<CourseContentStatsDto> {
    return this.api.get<CourseContentStatsDto>(this.api.endpoints.content.stats(courseId));
  }

  createSection(courseId: string, payload: SectionRequest): Observable<SectionDto> {
    return this.api.post<SectionDto>(this.api.endpoints.content.sections(courseId), payload);
  }

  updateSection(sectionId: string, payload: SectionRequest): Observable<SectionDto> {
    return this.api.put<SectionDto>(this.api.endpoints.content.sectionById(sectionId), payload);
  }

  deleteSection(sectionId: string): Observable<void> {
    return this.api.delete<void>(this.api.endpoints.content.sectionById(sectionId));
  }

  createLesson(sectionId: string, payload: LessonRequest): Observable<LessonDto> {
    return this.api.post<LessonDto>(this.api.endpoints.content.lessons(sectionId), payload);
  }

  updateLesson(lessonId: string, payload: LessonRequest): Observable<LessonDto> {
    return this.api.put<LessonDto>(this.api.endpoints.content.lessonById(lessonId), payload);
  }

  deleteLesson(lessonId: string): Observable<void> {
    return this.api.delete<void>(this.api.endpoints.content.lessonById(lessonId));
  }

  addResource(lessonId: string, payload: ResourceRequest): Observable<ResourceDto> {
    return this.api.post<ResourceDto>(this.api.endpoints.content.resources(lessonId), payload);
  }

  deleteResource(resourceId: string): Observable<void> {
    return this.api.delete<void>(this.api.endpoints.content.resourceById(resourceId));
  }

  getLessonNote(lessonId: string): Observable<NoteDto> {
    return this.api.get<NoteDto>(this.api.endpoints.content.lessonNote(lessonId));
  }

  saveLessonNote(lessonId: string, content: string): Observable<NoteDto> {
    return this.api.put<NoteDto>(this.api.endpoints.content.lessonNote(lessonId), { content });
  }
}
