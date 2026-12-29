import { HttpErrorResponse } from '@angular/common/http';
import type {
  AnnouncementDto,
  AssignmentDto,
  AuthUserSummary,
  BackendLessonType,
  CategoryDto,
  CertificateDto,
  CourseDto,
  CurriculumDto,
  EnrollmentDto,
  FeedbackDto,
  InstructorQuizDetailDto,
  LessonDto,
  NotificationDto,
  NotificationInboxDto,
  PageResponse,
  ProblemDetail,
  QuizAttemptSummaryDto,
  ResourceDto,
  SectionDto,
  StudentQuizDetailDto,
  SubmissionDto,
  UserProfileDto,
} from '../models/api.models';
import type {
  Announcement,
  Assignment,
  AssignmentSubmission,
  Category,
  Certificate,
  Course,
  CourseFeedback,
  CourseSection,
  Enrolment,
  Lesson,
  LessonResource,
  NotificationItem,
  NotificationType,
  Quiz,
  QuizAttempt,
  User,
} from '../models/lms.models';

/** Student-safe quiz view model that intentionally contains NO answer key fields. */
export interface StudentQuizQuestionView {
  id: string;
  prompt: string;
  options: string[];
  sortOrder: number;
}

export interface StudentQuizView {
  id: string;
  courseId: string;
  title: string;
  description: string;
  timeLimitMinutes: number;
  maxAttempts: number;
  passingScore: number;
  mandatory: boolean;
  attemptsUsed: number;
  attemptsRemaining: number;
  questions: StudentQuizQuestionView[];
}

const DEFAULT_AVATAR_COLOR = '#3730a3';

function deriveInitials(nameOrEmail: string): string {
  const cleaned = nameOrEmail.trim();
  if (!cleaned) return 'LS';
  const base = cleaned.includes('@') ? cleaned.split('@')[0].replace(/[._-]+/g, ' ') : cleaned;
  const parts = base.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatBytes(bytes: number | null | undefined): string | undefined {
  if (bytes == null || !Number.isFinite(bytes) || bytes < 0) return undefined;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function mapResourceType(raw: string): LessonResource['type'] {
  const normalized = raw.trim().toUpperCase();
  if (normalized === 'PDF' || normalized === 'CODE' || normalized === 'SLIDES' || normalized === 'LINK') {
    return normalized;
  }
  return 'LINK';
}

function mapLessonType(raw: BackendLessonType): Lesson['type'] {
  switch (raw) {
    case 'VIDEO':
      return 'VIDEO';
    case 'ARTICLE':
    case 'DOCUMENT':
      return 'READING';
    case 'QUIZ':
      return 'LAB';
  }
}

function mapNotificationType(raw: string | null | undefined): NotificationType {
  const normalized = (raw ?? 'INFO').trim().toUpperCase();
  switch (normalized) {
    case 'SUCCESS':
      return 'SUCCESS';
    case 'WARNING':
      return 'WARNING';
    case 'ANNOUNCEMENT':
      return 'ANNOUNCEMENT';
    case 'GRADE':
    case 'ASSESSMENT':
      return 'GRADE';
    case 'CERTIFICATE':
      return 'CERTIFICATE';
    default:
      return 'INFO';
  }
}

function mapNotificationUserId(dto: NotificationDto): string {
  if (dto.targetType === 'ALL') return 'ALL';
  if (dto.targetType === 'ROLE') return `ROLE_${(dto.targetValue ?? '').toUpperCase()}`;
  return dto.targetValue ?? '';
}

/** Unwrap a Spring Data `Page<T>` response safely. */
export function extractPageContent<T>(page: PageResponse<T> | null | undefined): T[] {
  return Array.isArray(page?.content) ? page.content : [];
}

/** Parse an RFC 7807 ProblemDetail from Angular's `HttpErrorResponse`. */
export function parseProblemDetail(error: unknown): Required<Pick<ProblemDetail, 'title' | 'detail' | 'status'>> &
  Pick<ProblemDetail, 'instance' | 'errors'> {
  if (error instanceof HttpErrorResponse) {
    const body = error.error;
    if (body && typeof body === 'object' && !Array.isArray(body)) {
      const problem = body as ProblemDetail;
      return {
        title: problem.title ?? error.statusText ?? 'Request failed',
        detail: problem.detail ?? error.message ?? 'An unexpected error occurred.',
        status: problem.status ?? error.status ?? 0,
        instance: problem.instance,
        errors: problem.errors,
      };
    }
    if (typeof body === 'string' && body.trim()) {
      return {
        title: error.statusText || 'Request failed',
        detail: body,
        status: error.status || 0,
      };
    }
    return {
      title: error.statusText || 'Request failed',
      detail: error.message || 'An unexpected network error occurred.',
      status: error.status || 0,
    };
  }
  if (error instanceof Error) {
    return { title: 'Error', detail: error.message, status: 0 };
  }
  return { title: 'Error', detail: 'An unexpected error occurred.', status: 0 };
}

export function mapAuthUserToUser(summary: AuthUserSummary, existing?: Partial<User>): User {
  const displayName = existing?.name?.trim() || summary.email.split('@')[0];
  return {
    id: summary.id,
    name: displayName,
    email: summary.email,
    role: summary.role,
    status: summary.status,
    headline: existing?.headline ?? '',
    bio: existing?.bio ?? '',
    avatarInitials: existing?.avatarInitials ?? deriveInitials(displayName),
    avatarColor: existing?.avatarColor ?? DEFAULT_AVATAR_COLOR,
    location: existing?.location ?? '',
    joinedDate: existing?.joinedDate ?? '',
    lastActive: existing?.lastActive ?? new Date().toISOString(),
    verified: existing?.verified,
    preferences: existing?.preferences,
  };
}

export function mapUserProfileToUser(dto: UserProfileDto): User {
  return {
    id: dto.id,
    name: dto.name,
    email: dto.email,
    role: dto.role,
    status: dto.status,
    headline: dto.headline ?? '',
    bio: dto.bio ?? '',
    avatarInitials: dto.avatarInitials ?? deriveInitials(dto.name || dto.email),
    avatarColor: dto.avatarColor ?? DEFAULT_AVATAR_COLOR,
    location: dto.location ?? '',
    joinedDate: dto.joinedDate ?? '',
    lastActive: dto.lastActive ?? '',
    verified: dto.verified,
    preferences: dto.preferences
      ? {
          emailNotifications: dto.preferences.emailNotifications,
          assignmentReminders: dto.preferences.assignmentReminders,
          announcementAlerts: dto.preferences.announcementAlerts,
          weeklyDigest: dto.preferences.weeklyDigest,
          dailyGoalMinutes: dto.preferences.dailyGoalMinutes,
        }
      : undefined,
  };
}

export function mapCategoryDto(dto: CategoryDto): Category {
  return {
    id: dto.id,
    name: dto.name,
    slug: dto.slug,
    description: dto.description ?? '',
    icon: dto.icon ?? 'folder',
    accentColor: dto.accentColor ?? DEFAULT_AVATAR_COLOR,
  };
}

export function mapResourceDto(dto: ResourceDto): LessonResource {
  return {
    id: dto.id,
    title: dto.name,
    type: mapResourceType(dto.resourceType),
    url: dto.url,
    size: formatBytes(dto.sizeBytes),
  };
}

export function mapLessonDto(dto: LessonDto): Lesson {
  const article = dto.articleContent ?? '';
  return {
    id: dto.id,
    title: dto.title,
    type: mapLessonType(dto.lessonType),
    durationMinutes: dto.durationMinutes,
    videoUrl: dto.videoUrl ?? undefined,
    summary: article.slice(0, 160),
    content: article,
    freePreview: dto.freePreview,
    resources: (dto.resources ?? []).map(mapResourceDto),
  };
}

export function mapSectionDto(dto: SectionDto): CourseSection {
  return {
    id: dto.id,
    title: dto.title,
    description: '',
    order: dto.sortOrder,
    lessons: (dto.lessons ?? []).map(mapLessonDto),
  };
}

export function mapCurriculumDto(dto: CurriculumDto): CourseSection[] {
  return (dto.sections ?? [])
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(mapSectionDto);
}

export function mapCourseDto(dto: CourseDto, sections: CourseSection[] = []): Course {
  return {
    id: dto.id,
    title: dto.title,
    subtitle: dto.subtitle,
    description: dto.description,
    categoryId: dto.categoryId,
    categoryName: dto.categoryName,
    instructorId: dto.instructorId,
    instructorName: dto.instructorName,
    level: dto.level,
    price: Number(dto.price ?? 0),
    durationHours: dto.durationHours,
    thumbnail: dto.thumbnailUrl ?? '',
    rating: Number(dto.rating ?? 0),
    reviewCount: dto.reviewCount ?? 0,
    enrolledCount: dto.enrolledCount ?? 0,
    completionRate: Number(dto.completionRate ?? 0),
    status: dto.status,
    featured: dto.featured,
    rejectionReason: dto.rejectionReason ?? undefined,
    createdAt: dto.createdAt,
    updatedAt: dto.updatedAt,
    language: dto.language ?? 'English',
    outcomes: dto.outcomes ?? [],
    skills: dto.skills ?? [],
    requirements: dto.requirements ?? [],
    sections,
  };
}

export function mapEnrollmentDto(dto: EnrollmentDto): Enrolment {
  return {
    id: dto.id,
    studentId: dto.studentId,
    courseId: dto.courseId,
    enrolledAt: dto.enrolledAt,
    lastAccessedAt: dto.updatedAt ?? dto.enrolledAt,
    completedLessonIds: dto.completedLessonIds ?? [],
    progressPercent: Number(dto.progressPercent ?? 0),
    status: dto.status,
    hoursSpent: Number(dto.hoursSpent ?? 0),
  };
}

export function mapAssignmentDto(dto: AssignmentDto): Assignment {
  return {
    id: dto.id,
    courseId: dto.courseId,
    title: dto.title,
    description: dto.description,
    dueDate: dto.dueDate ?? '',
    maxPoints: dto.maxMarks,
    rubric: dto.mandatory ? `Mandatory assessment (passing score: ${dto.passingScore}/${dto.maxMarks})` : `Passing score: ${dto.passingScore}/${dto.maxMarks}`,
    createdBy: dto.instructorId,
    createdAt: dto.createdAt,
  };
}

export function mapSubmissionDto(dto: SubmissionDto, maxPoints = 100): AssignmentSubmission {
  return {
    id: dto.id,
    assignmentId: dto.assignmentId,
    courseId: dto.courseId,
    studentId: dto.studentId,
    studentName: dto.studentName ?? 'Student',
    submittedAt: dto.submittedAt,
    fileName: dto.contentUrl ?? '',
    notes: dto.contentText ?? '',
    status: dto.status,
    score: dto.marks != null ? Number(dto.marks) : undefined,
    maxPoints,
    feedback: dto.feedback ?? undefined,
    published: dto.published,
    gradedAt: dto.gradedAt ?? undefined,
  };
}

/**
 * Maps a student quiz detail DTO strictly without answer keys (`correctIndex`, `explanation`).
 */
export function mapStudentQuizDetailDto(dto: StudentQuizDetailDto): StudentQuizView {
  return {
    id: dto.id,
    courseId: dto.courseId,
    title: dto.title,
    description: dto.description ?? '',
    timeLimitMinutes: dto.durationMinutes,
    maxAttempts: dto.maxAttempts,
    passingScore: Number(dto.passingScore ?? 0),
    mandatory: dto.mandatory,
    attemptsUsed: dto.attemptsUsed,
    attemptsRemaining: dto.attemptsRemaining,
    questions: (dto.questions ?? [])
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((q) => ({
        id: q.id,
        prompt: q.prompt,
        options: [...q.options],
        sortOrder: q.sortOrder,
      })),
  };
}

/**
 * Maps an instructor/admin quiz management DTO including answer keys.
 * NEVER call this on student-facing views.
 */
export function mapInstructorQuizDetailDto(
  dto: InstructorQuizDetailDto,
  createdBy = '',
  createdAt = ''
): Quiz {
  return {
    id: dto.id,
    courseId: dto.courseId,
    title: dto.title,
    description: dto.description ?? '',
    timeLimitMinutes: dto.durationMinutes,
    passingScore: Number(dto.passingScore ?? 0),
    questions: (dto.questions ?? [])
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((q) => ({
        id: q.id,
        prompt: q.prompt,
        options: [...q.options],
        correctIndex: q.correctIndex,
        explanation: q.explanation ?? '',
      })),
    createdBy,
    createdAt,
  };
}

export function mapQuizAttemptSummaryDto(dto: QuizAttemptSummaryDto, studentName = ''): QuizAttempt {
  return {
    id: dto.id,
    quizId: dto.quizId,
    courseId: dto.courseId,
    studentId: dto.studentId,
    studentName,
    answers: [],
    scorePercent: Number(dto.scorePercent ?? 0),
    passed: dto.passed,
    completedAt: dto.submittedAt,
    timeTakenMinutes: 0,
  };
}

export function mapCertificateDto(dto: CertificateDto): Certificate {
  return {
    id: dto.id,
    certificateCode: dto.certificateCode,
    studentId: dto.studentId,
    studentName: dto.studentName,
    courseId: dto.courseId,
    courseTitle: dto.courseTitle,
    instructorName: dto.instructorName,
    issuedAt: dto.issuedAt,
    finalGrade: dto.finalGrade != null ? `${Number(dto.finalGrade).toFixed(1)}%` : 'N/A',
    status: dto.status,
  };
}

export function mapFeedbackDto(dto: FeedbackDto): CourseFeedback {
  return {
    id: dto.id,
    courseId: dto.courseId,
    studentId: dto.studentId,
    studentName: dto.studentName,
    rating: dto.rating,
    comment: dto.comment,
    createdAt: dto.createdAt,
    instructorReply: dto.instructorReply ?? undefined,
    status: dto.status,
  };
}

export function mapNotificationDto(dto: NotificationDto): NotificationItem {
  return {
    id: dto.id,
    userId: mapNotificationUserId(dto),
    title: dto.title,
    message: dto.message,
    type: mapNotificationType(dto.notificationType),
    read: dto.read,
    createdAt: dto.createdAt,
    actionUrl: dto.linkUrl ?? undefined,
  };
}

export function mapNotificationInboxDto(dto: NotificationInboxDto): {
  unreadCount: number;
  items: NotificationItem[];
} {
  return {
    unreadCount: dto.unreadCount ?? 0,
    items: (dto.items ?? []).map(mapNotificationDto),
  };
}

export function mapAnnouncementDto(dto: AnnouncementDto): Announcement {
  const audienceRaw = (dto.audience ?? 'ALL').toUpperCase();
  const audience: Announcement['audience'] =
    audienceRaw === 'STUDENT' || audienceRaw === 'INSTRUCTOR' ? audienceRaw : 'ALL';
  return {
    id: dto.id,
    title: dto.title,
    message: dto.body,
    audience,
    priority: 'NORMAL',
    publishedBy: dto.createdBy,
    publishedAt: dto.createdAt,
  };
}
