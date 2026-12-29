import type {
  CourseLevel,
  CourseStatus,
  UserRole,
  UserStatus,
} from './lms.models';

/** Spring Data `Page<T>` JSON representation returned by paginated endpoints. */
export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
  first?: boolean;
  last?: boolean;
  numberOfElements?: number;
  empty?: boolean;
}

/** RFC 7807 ProblemDetail payload emitted by API Gateway and microservices. */
export interface ProblemDetail {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  timestamp?: string;
  errors?: Record<string, string>;
}

// ---------------------------------------------------------------------------
// Auth Service DTOs (`auth-service`)
// ---------------------------------------------------------------------------

export interface AuthUserSummary {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresInSeconds: number;
  user: AuthUserSummary;
}

export interface LoginRequest {
  email: string;
  password: string;
}

/**
 * Public registration request.
 * Intentionally omits any `role` field — backend always assigns `STUDENT`.
 */
export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  headline?: string;
}

// ---------------------------------------------------------------------------
// User Service DTOs (`user-service`)
// ---------------------------------------------------------------------------

export interface UserPreferenceDto {
  emailNotifications: boolean;
  assignmentReminders: boolean;
  gradeNotifications: boolean;
  announcementAlerts: boolean;
  weeklyDigest: boolean;
  dailyGoalMinutes: number;
}

export interface UserProfileDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  headline: string | null;
  bio: string | null;
  avatarInitials: string | null;
  avatarColor: string | null;
  location: string | null;
  verified: boolean;
  joinedDate: string | null;
  lastActive: string | null;
  preferences: UserPreferenceDto | null;
}

export interface UpdateProfileRequest {
  name?: string;
  headline?: string;
  bio?: string;
  location?: string;
  avatarColor?: string;
  preferences?: UserPreferenceDto;
}

export interface UpdateStatusRequest {
  status: UserStatus;
}

export interface UserRoleDto {
  userId: string;
  role: UserRole;
}

// ---------------------------------------------------------------------------
// Course Service DTOs (`course-service`)
// ---------------------------------------------------------------------------

export interface CategoryDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  accentColor: string | null;
  courseCount: number;
}

export interface CategoryRequest {
  name: string;
  description?: string;
  icon?: string;
  accentColor?: string;
}

export interface CourseDto {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  categoryId: string;
  categoryName: string;
  instructorId: string;
  instructorName: string;
  level: CourseLevel;
  price: number;
  durationHours: number;
  thumbnailUrl: string | null;
  rating: number;
  reviewCount: number;
  enrolledCount: number;
  completionRate: number;
  status: CourseStatus;
  featured: boolean;
  rejectionReason: string | null;
  language: string | null;
  outcomes: string[] | null;
  skills: string[] | null;
  requirements: string[] | null;
  createdAt: string;
  updatedAt: string;
}

export interface CourseUpsertRequest {
  title: string;
  subtitle: string;
  description: string;
  categoryId: string;
  level: CourseLevel;
  price: number;
  durationHours: number;
  thumbnailUrl?: string;
  thumbnailStorageKey?: string;
  language?: string;
  instructorName?: string;
  outcomes?: string[];
  skills?: string[];
  requirements?: string[];
}

export interface RejectCourseRequest {
  reason: string;
}

// ---------------------------------------------------------------------------
// Content Service DTOs (`content-service`)
// ---------------------------------------------------------------------------

export type BackendLessonType = 'VIDEO' | 'ARTICLE' | 'DOCUMENT' | 'QUIZ';

export interface SectionRequest {
  title: string;
  sortOrder: number;
}

export interface LessonRequest {
  title: string;
  lessonType: BackendLessonType;
  durationMinutes: number;
  videoUrl?: string;
  articleContent?: string;
  freePreview: boolean;
  sortOrder: number;
}

export interface ResourceRequest {
  name: string;
  resourceType: string;
  url: string;
  storageKey?: string;
  sizeBytes?: number;
}

export interface NoteRequest {
  content: string;
}

export interface ResourceDto {
  id: string;
  lessonId: string;
  name: string;
  resourceType: string;
  url: string;
  storageKey: string | null;
  sizeBytes: number | null;
  createdAt: string;
}

export interface LessonDto {
  id: string;
  sectionId: string;
  courseId: string;
  title: string;
  lessonType: BackendLessonType;
  durationMinutes: number;
  videoUrl: string | null;
  articleContent: string | null;
  freePreview: boolean;
  locked: boolean;
  sortOrder: number;
  resources: ResourceDto[] | null;
}

export interface SectionDto {
  id: string;
  courseId: string;
  title: string;
  sortOrder: number;
  lessons: LessonDto[] | null;
}

export interface CurriculumDto {
  courseId: string;
  sectionCount: number;
  totalLessons: number;
  totalDurationMinutes: number;
  hasFullAccess: boolean;
  sections: SectionDto[] | null;
}

export interface CourseContentStatsDto {
  courseId: string;
  sectionCount: number;
  totalLessons: number;
  totalDurationMinutes: number;
}

export interface NoteDto {
  id: string;
  lessonId: string;
  content: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Enrollment Service DTOs (`enrollment-service`)
// ---------------------------------------------------------------------------

export type BackendEnrollmentStatus = 'ACTIVE' | 'COMPLETED';

export interface EnrollRequest {
  courseId: string;
}

export interface ToggleLessonRequest {
  minutesSpent?: number;
}

export interface EnrollmentDto {
  id: string;
  studentId: string;
  courseId: string;
  courseTitle: string;
  instructorId: string;
  status: BackendEnrollmentStatus;
  progressPercent: number;
  hoursSpent: number;
  lastLessonId: string | null;
  completedLessonIds: string[] | null;
  enrolledAt: string;
  completedAt: string | null;
  updatedAt: string;
}

export interface EnrollmentCheckDto {
  enrolled: boolean;
  enrollmentId: string | null;
}

export interface EnrollmentStatusDto {
  enrolled: boolean;
  enrollmentId: string | null;
  status: BackendEnrollmentStatus | null;
  progressPercent: number | null;
  courseTitle: string | null;
  instructorId: string | null;
  completedLessonIds: string[] | null;
}

export interface WishlistItemDto {
  id: string;
  courseId: string;
  createdAt: string;
}

export interface StudentAnalyticsDto {
  totalEnrolled: number;
  completedCourses: number;
  activeCourses: number;
  totalHoursSpent: number;
  averageProgressPercent: number;
  studyMinutesLast7Days: number;
}

export interface InstructorAnalyticsDto {
  totalEnrollments: number;
  completedEnrollments: number;
  uniqueStudents: number;
  averageProgressPercent: number;
}

export interface AdminAnalyticsDto {
  totalEnrollments: number;
  activeEnrollments: number;
  completedEnrollments: number;
  uniqueStudents: number;
  averageProgressPercent: number;
}

// ---------------------------------------------------------------------------
// Assessment Service DTOs (`assessment-service`)
// ---------------------------------------------------------------------------

export type BackendSubmissionStatus = 'SUBMITTED' | 'GRADED';

export interface AssignmentRequest {
  courseId: string;
  title: string;
  description: string;
  dueDate?: string;
  maxMarks: number;
  passingScore: number;
  mandatory: boolean;
}

export interface AssignmentDto {
  id: string;
  courseId: string;
  instructorId: string;
  title: string;
  description: string;
  dueDate: string | null;
  maxMarks: number;
  passingScore: number;
  mandatory: boolean;
  createdAt: string;
}

export interface SubmissionRequest {
  contentUrl?: string;
  contentText?: string;
  studentName?: string;
}

export interface GradeSubmissionRequest {
  marks: number;
  feedback?: string;
  published: boolean;
}

export interface SubmissionDto {
  id: string;
  assignmentId: string;
  courseId: string;
  studentId: string;
  studentName: string | null;
  contentUrl: string | null;
  contentText: string | null;
  marks: number | null;
  feedback: string | null;
  status: BackendSubmissionStatus;
  published: boolean;
  submittedAt: string;
  gradedAt: string | null;
}

export interface QuizQuestionRequest {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface QuizRequest {
  courseId: string;
  title: string;
  description?: string;
  durationMinutes: number;
  maxAttempts?: number;
  passingScore: number;
  mandatory: boolean;
  questions: QuizQuestionRequest[];
}

/** Student-safe quiz question: never includes `correctIndex` or `explanation`. */
export interface StudentQuizQuestionDto {
  id: string;
  prompt: string;
  options: string[];
  sortOrder: number;
}

/** Instructor/Admin-only quiz question containing the answer key. */
export interface InstructorQuizQuestionDto {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string | null;
  sortOrder: number;
}

export interface QuizSummaryDto {
  id: string;
  courseId: string;
  instructorId: string;
  title: string;
  description: string | null;
  durationMinutes: number;
  maxAttempts: number;
  passingScore: number;
  mandatory: boolean;
  questionCount: number;
  attemptsUsed: number;
  bestScore: number | null;
  passed: boolean;
}

export interface StudentQuizDetailDto {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  durationMinutes: number;
  maxAttempts: number;
  passingScore: number;
  mandatory: boolean;
  attemptsUsed: number;
  attemptsRemaining: number;
  questions: StudentQuizQuestionDto[];
}

export interface InstructorQuizDetailDto {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  durationMinutes: number;
  maxAttempts: number;
  passingScore: number;
  mandatory: boolean;
  questions: InstructorQuizQuestionDto[];
}

export interface QuizAttemptSubmitRequest {
  answers: number[];
}

export interface QuestionFeedbackDto {
  questionId: string;
  selectedIndex: number;
  correctIndex: number;
  correct: boolean;
  explanation: string | null;
}

export interface QuizAttemptResultDto {
  id: string;
  quizId: string;
  courseId: string;
  attemptNumber: number;
  maxAttempts: number;
  attemptsRemaining: number;
  scorePercent: number;
  passed: boolean;
  submittedAt: string;
  feedback: QuestionFeedbackDto[];
}

export interface QuizAttemptSummaryDto {
  id: string;
  quizId: string;
  courseId: string;
  studentId: string;
  attemptNumber: number;
  scorePercent: number;
  passed: boolean;
  submittedAt: string;
}

export interface AssessmentEligibilityDto {
  courseId: string;
  eligible: boolean;
  finalGrade: number | null;
  totalMandatoryAssignments: number;
  passedMandatoryAssignments: number;
  totalMandatoryQuizzes: number;
  passedMandatoryQuizzes: number;
  missingItems: string[];
}

// ---------------------------------------------------------------------------
// Certificate Service DTOs (`certificate-service`)
// ---------------------------------------------------------------------------

export type BackendCertificateStatus = 'VALID' | 'REVOKED';

export interface IssueCertificateRequest {
  courseId: string;
  studentName?: string;
}

export interface UpdateCertificateStatusRequest {
  status: BackendCertificateStatus;
  reason?: string;
}

export interface CertificateDto {
  id: string;
  certificateCode: string;
  studentId: string;
  studentName: string;
  courseId: string;
  courseTitle: string;
  instructorName: string;
  finalGrade: number | null;
  status: BackendCertificateStatus;
  issuedAt: string;
  updatedAt: string | null;
}

export interface CertificateVerificationDto {
  valid: boolean;
  certificateCode: string;
  studentName: string;
  courseTitle: string;
  instructorName: string;
  finalGrade: number | null;
  status: BackendCertificateStatus;
  issuedAt: string;
}

// ---------------------------------------------------------------------------
// Notification Service DTOs (`notification-service`)
// ---------------------------------------------------------------------------

export type BackendTargetType = 'USER' | 'ROLE' | 'ALL';

export interface CreateNotificationRequest {
  targetType: BackendTargetType;
  targetValue?: string;
  notificationType?: string;
  title: string;
  message: string;
  linkUrl?: string;
}

export interface NotificationDto {
  id: string;
  targetType: BackendTargetType;
  targetValue: string | null;
  notificationType: string | null;
  title: string;
  message: string;
  linkUrl: string | null;
  read: boolean;
  createdAt: string;
}

export interface NotificationInboxDto {
  unreadCount: number;
  items: NotificationDto[];
}

export interface CreateAnnouncementRequest {
  title: string;
  body: string;
  audience?: string;
}

export interface AnnouncementDto {
  id: string;
  title: string;
  body: string;
  audience: string | null;
  createdBy: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Feedback Service DTOs (`feedback-service`)
// ---------------------------------------------------------------------------

export type BackendFeedbackStatus = 'VISIBLE' | 'FLAGGED' | 'HIDDEN';

export interface CreateFeedbackRequest {
  courseId: string;
  rating: number;
  comment: string;
  studentName?: string;
}

export interface ReplyRequest {
  reply: string;
}

export interface ModerateRequest {
  status: BackendFeedbackStatus;
}

export interface FeedbackDto {
  id: string;
  courseId: string;
  instructorId: string;
  studentId: string;
  studentName: string;
  rating: number;
  comment: string;
  status: BackendFeedbackStatus;
  instructorReply: string | null;
  repliedAt: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface CourseFeedbackSummaryDto {
  courseId: string;
  averageRating: number;
  reviewCount: number;
  reviews: FeedbackDto[];
}

export interface TestimonialDto {
  id: string;
  authorName: string;
  authorRole: string;
  quote: string;
  rating: number;
  avatarInitials: string;
}
