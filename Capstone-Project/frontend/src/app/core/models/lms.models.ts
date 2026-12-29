export type UserRole = 'STUDENT' | 'INSTRUCTOR' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'SUSPENDED' | 'PENDING';
export type CourseLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type CourseStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'REJECTED' | 'ARCHIVED';
export type SubmissionStatus = 'PENDING' | 'SUBMITTED' | 'GRADED' | 'REVISION_REQUESTED';
export type NotificationType = 'INFO' | 'SUCCESS' | 'WARNING' | 'ANNOUNCEMENT' | 'GRADE' | 'CERTIFICATE';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  headline: string;
  bio: string;
  avatarInitials: string;
  avatarColor: string;
  location: string;
  joinedDate: string;
  lastActive: string;
  verified?: boolean;
  specializations?: string[];
  rating?: number;
  totalStudents?: number;
  socialLinks?: {
    linkedin?: string;
    github?: string;
    website?: string;
  };
  preferences?: {
    emailNotifications: boolean;
    assignmentReminders: boolean;
    announcementAlerts: boolean;
    weeklyDigest: boolean;
    dailyGoalMinutes: number;
  };
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  accentColor: string;
}

export interface LessonResource {
  id: string;
  title: string;
  type: 'PDF' | 'CODE' | 'SLIDES' | 'LINK';
  url: string;
  size?: string;
}

export interface Lesson {
  id: string;
  title: string;
  type: 'VIDEO' | 'READING' | 'LAB';
  durationMinutes: number;
  videoUrl?: string;
  summary: string;
  content: string;
  freePreview: boolean;
  resources: LessonResource[];
}

export interface CourseSection {
  id: string;
  title: string;
  description: string;
  order: number;
  lessons: Lesson[];
}

export interface Course {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  categoryId: string;
  categoryName: string;
  instructorId: string;
  instructorName: string;
  level: CourseLevel;
  price: number; // 0 = Free
  durationHours: number;
  thumbnail: string;
  rating: number;
  reviewCount: number;
  enrolledCount: number;
  completionRate: number;
  status: CourseStatus;
  featured: boolean;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
  language: string;
  outcomes: string[];
  skills: string[];
  requirements: string[];
  sections: CourseSection[];
}

export interface Enrolment {
  id: string;
  studentId: string;
  courseId: string;
  enrolledAt: string;
  lastAccessedAt: string;
  completedLessonIds: string[];
  progressPercent: number;
  status: 'ACTIVE' | 'COMPLETED';
  hoursSpent: number;
}

export interface Assignment {
  id: string;
  courseId: string;
  title: string;
  description: string;
  dueDate: string;
  maxPoints: number;
  rubric: string;
  createdBy: string;
  createdAt: string;
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  courseId: string;
  studentId: string;
  studentName: string;
  submittedAt: string;
  fileName: string;
  notes: string;
  status: SubmissionStatus;
  score?: number;
  maxPoints: number;
  feedback?: string;
  published: boolean;
  gradedAt?: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface Quiz {
  id: string;
  courseId: string;
  title: string;
  description: string;
  timeLimitMinutes: number;
  passingScore: number;
  questions: QuizQuestion[];
  createdBy: string;
  createdAt: string;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  courseId: string;
  studentId: string;
  studentName: string;
  answers: number[];
  scorePercent: number;
  passed: boolean;
  completedAt: string;
  timeTakenMinutes: number;
}

export interface Certificate {
  id: string;
  certificateCode: string;
  studentId: string;
  studentName: string;
  courseId: string;
  courseTitle: string;
  instructorName: string;
  issuedAt: string;
  finalGrade: string;
  status: 'VALID' | 'REVOKED';
}

export interface CourseFeedback {
  id: string;
  courseId: string;
  studentId: string;
  studentName: string;
  rating: number;
  comment: string;
  createdAt: string;
  instructorReply?: string;
  status: 'VISIBLE' | 'FLAGGED' | 'HIDDEN';
}

export interface NotificationItem {
  id: string;
  userId: string; // specific user id or 'ALL' or role target like 'ROLE_STUDENT'
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  createdAt: string;
  actionUrl?: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  audience: 'ALL' | 'STUDENT' | 'INSTRUCTOR';
  priority: 'NORMAL' | 'IMPORTANT';
  publishedBy: string;
  publishedAt: string;
}

export interface ActivityLog {
  id: string;
  actor: string;
  role: UserRole;
  action: string;
  target: string;
  timestamp: string;
  category: 'COURSE' | 'USER' | 'ENROLMENT' | 'ASSESSMENT' | 'SYSTEM';
}

export interface PlatformSettings {
  platformName: string;
  tagline: string;
  supportEmail: string;
  pricingEnabled: boolean;
  autoApproveCourses: boolean;
  allowSelfRegistration: boolean;
  certificatePrefix: string;
  maintenanceMode: boolean;
  defaultApiGatewayUrl: string;
  eurekaRegistryUrl: string;
  kafkaBrokerUrl: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
}

export interface LearnSphereState {
  users: User[];
  categories: Category[];
  courses: Course[];
  enrolments: Enrolment[];
  wishlist: Record<string, string[]>; // studentId -> courseIds
  assignments: Assignment[];
  submissions: AssignmentSubmission[];
  quizzes: Quiz[];
  quizAttempts: QuizAttempt[];
  certificates: Certificate[];
  feedback: CourseFeedback[];
  notifications: NotificationItem[];
  announcements: Announcement[];
  activityLogs: ActivityLog[];
  settings: PlatformSettings;
}
