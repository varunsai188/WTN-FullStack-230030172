package edu.learnsphere.assessment.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.learnsphere.assessment.client.CourseServiceClient;
import edu.learnsphere.assessment.client.CourseServiceClient.CourseSummary;
import edu.learnsphere.assessment.client.EnrollmentServiceClient;
import edu.learnsphere.assessment.dto.AssessmentDtos.*;
import edu.learnsphere.assessment.entity.*;
import edu.learnsphere.assessment.exception.AssessmentApiException;
import edu.learnsphere.assessment.kafka.OutboxService;
import edu.learnsphere.assessment.repository.*;
import edu.learnsphere.events.KafkaTopics;
import edu.learnsphere.events.assessment.AssignmentGradedEvent;
import edu.learnsphere.events.assessment.QuizPassedEvent;
import edu.learnsphere.security.AuthPrincipal;
import edu.learnsphere.security.UserRole;
import org.slf4j.MDC;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.*;

@Service
public class AssessmentService {

    public static final int DEFAULT_MAX_QUIZ_ATTEMPTS = 3;

    private final AssignmentRepository assignmentRepo;
    private final AssignmentSubmissionRepository submissionRepo;
    private final QuizRepository quizRepo;
    private final QuizQuestionRepository questionRepo;
    private final QuizAttemptRepository attemptRepo;
    private final CourseServiceClient courseClient;
    private final EnrollmentServiceClient enrollmentClient;
    private final ObjectMapper objectMapper;
    private final OutboxService outboxService;

    public AssessmentService(
        AssignmentRepository assignmentRepo,
        AssignmentSubmissionRepository submissionRepo,
        QuizRepository quizRepo,
        QuizQuestionRepository questionRepo,
        QuizAttemptRepository attemptRepo,
        CourseServiceClient courseClient,
        EnrollmentServiceClient enrollmentClient,
        ObjectMapper objectMapper,
        OutboxService outboxService
    ) {
        this.assignmentRepo = assignmentRepo;
        this.submissionRepo = submissionRepo;
        this.quizRepo = quizRepo;
        this.questionRepo = questionRepo;
        this.attemptRepo = attemptRepo;
        this.courseClient = courseClient;
        this.enrollmentClient = enrollmentClient;
        this.objectMapper = objectMapper;
        this.outboxService = outboxService;
    }

    // ---- Assignments ----

    @Transactional
    public AssignmentDto createAssignment(AssignmentRequest req, AuthPrincipal principal, String bearerToken) {
        requireCourseOwnerOrAdmin(req.courseId(), principal, bearerToken);
        if (req.passingScore() > req.maxMarks()) {
            throw new AssessmentApiException(HttpStatus.BAD_REQUEST, "Invalid Scoring", "Passing score cannot exceed max marks.");
        }
        Assignment a = new Assignment();
        a.setId(UUID.randomUUID().toString());
        a.setCourseId(req.courseId());
        a.setInstructorId(principal.userId());
        a.setTitle(req.title().trim());
        a.setDescription(req.description().trim());
        a.setDueDate(req.dueDate());
        a.setMaxMarks(req.maxMarks());
        a.setPassingScore(req.passingScore());
        a.setMandatory(req.mandatory());
        return toAssignmentDto(assignmentRepo.save(a));
    }

    @Transactional(readOnly = true)
    public List<AssignmentDto> listAssignmentsByCourse(String courseId) {
        return assignmentRepo.findByCourseIdOrderByCreatedAtAsc(courseId).stream().map(this::toAssignmentDto).toList();
    }

    @Transactional
    public AssignmentDto updateAssignment(String id, AssignmentRequest req, AuthPrincipal principal, String bearerToken) {
        Assignment a = findAssignment(id);
        requireCourseOwnerOrAdmin(a.getCourseId(), principal, bearerToken);
        if (req.passingScore() > req.maxMarks()) {
            throw new AssessmentApiException(HttpStatus.BAD_REQUEST, "Invalid Scoring", "Passing score cannot exceed max marks.");
        }
        a.setTitle(req.title().trim());
        a.setDescription(req.description().trim());
        a.setDueDate(req.dueDate());
        a.setMaxMarks(req.maxMarks());
        a.setPassingScore(req.passingScore());
        a.setMandatory(req.mandatory());
        return toAssignmentDto(assignmentRepo.save(a));
    }

    @Transactional
    public void deleteAssignment(String id, AuthPrincipal principal, String bearerToken) {
        Assignment a = findAssignment(id);
        requireCourseOwnerOrAdmin(a.getCourseId(), principal, bearerToken);
        assignmentRepo.delete(a);
    }

    @Transactional
    public SubmissionDto submitAssignment(String assignmentId, SubmissionRequest req, AuthPrincipal student, String bearerToken) {
        if (student.role() != UserRole.STUDENT) {
            throw new AssessmentApiException(HttpStatus.FORBIDDEN, "Forbidden", "Only students can submit assignments.");
        }
        Assignment a = findAssignment(assignmentId);
        if (!enrollmentClient.isStudentEnrolled(a.getCourseId(), bearerToken)) {
            throw new AssessmentApiException(HttpStatus.FORBIDDEN, "Not Enrolled", "You must be enrolled in this course to submit assignments.");
        }
        if ((req.contentUrl() == null || req.contentUrl().isBlank()) && (req.contentText() == null || req.contentText().isBlank())) {
            throw new AssessmentApiException(HttpStatus.BAD_REQUEST, "Empty Submission", "Provide either contentUrl or contentText.");
        }

        AssignmentSubmission sub = submissionRepo.findByAssignmentIdAndStudentId(assignmentId, student.userId())
            .orElseGet(() -> {
                AssignmentSubmission s = new AssignmentSubmission();
                s.setId(UUID.randomUUID().toString());
                s.setAssignmentId(assignmentId);
                s.setCourseId(a.getCourseId());
                s.setStudentId(student.userId());
                return s;
            });
        sub.setStudentName(req.studentName() != null && !req.studentName().isBlank() ? req.studentName().trim() : student.email());
        sub.setContentUrl(req.contentUrl());
        sub.setContentText(req.contentText());
        sub.setStatus(SubmissionStatus.SUBMITTED);
        sub.setSubmittedAt(Instant.now());
        return toSubmissionDto(submissionRepo.save(sub), true);
    }

    @Transactional(readOnly = true)
    public List<SubmissionDto> listSubmissionsForAssignment(String assignmentId, AuthPrincipal principal, String bearerToken) {
        Assignment a = findAssignment(assignmentId);
        requireCourseOwnerOrAdmin(a.getCourseId(), principal, bearerToken);
        return submissionRepo.findByAssignmentIdOrderBySubmittedAtDesc(assignmentId).stream()
            .map(s -> toSubmissionDto(s, true)).toList();
    }

    @Transactional(readOnly = true)
    public List<SubmissionDto> listMySubmissions(AuthPrincipal student) {
        return submissionRepo.findByStudentIdOrderBySubmittedAtDesc(student.userId()).stream()
            .map(s -> toSubmissionDto(s, s.isPublished())).toList();
    }

    @Transactional
    public SubmissionDto gradeSubmission(String submissionId, GradeSubmissionRequest req, AuthPrincipal principal, String bearerToken) {
        AssignmentSubmission sub = submissionRepo.findById(submissionId)
            .orElseThrow(() -> new AssessmentApiException(HttpStatus.NOT_FOUND, "Submission Not Found", "No submission found: " + submissionId));
        Assignment a = findAssignment(sub.getAssignmentId());
        requireCourseOwnerOrAdmin(a.getCourseId(), principal, bearerToken);
        if (req.marks().compareTo(BigDecimal.valueOf(a.getMaxMarks())) > 0) {
            throw new AssessmentApiException(HttpStatus.BAD_REQUEST, "Marks Out of Range", "Marks cannot exceed assignment max marks (" + a.getMaxMarks() + ").");
        }
        boolean emitGradedEvent = req.published() && !sub.isGradedEventEmitted();
        sub.setMarks(req.marks());
        sub.setFeedback(req.feedback());
        sub.setStatus(SubmissionStatus.GRADED);
        sub.setPublished(req.published());
        sub.setGradedAt(Instant.now());
        if (emitGradedEvent) {
            sub.setGradedEventEmitted(true);
        }
        AssignmentSubmission saved = submissionRepo.save(sub);
        if (emitGradedEvent) {
            boolean passed = saved.getMarks().compareTo(BigDecimal.valueOf(a.getPassingScore())) >= 0;
            outboxService.enqueue(
                KafkaTopics.ASSIGNMENT_GRADED, a.getCourseId(), "AssignmentSubmission", saved.getId(),
                AssignmentGradedEvent.EVENT_TYPE, AssignmentGradedEvent.VERSION, MDC.get("correlationId"),
                new AssignmentGradedEvent(
                    saved.getId(), a.getId(), a.getTitle(), a.getCourseId(), saved.getStudentId(),
                    saved.getMarks(), a.getMaxMarks(), a.getPassingScore(), passed, a.isMandatory(), true
                )
            );
        }
        return toSubmissionDto(saved, true);
    }

    // ---- Quizzes ----

    @Transactional
    public InstructorQuizDetailDto createQuiz(QuizRequest req, AuthPrincipal principal, String bearerToken) {
        requireCourseOwnerOrAdmin(req.courseId(), principal, bearerToken);
        validateQuestions(req.questions());

        Quiz q = new Quiz();
        q.setId(UUID.randomUUID().toString());
        q.setCourseId(req.courseId());
        q.setInstructorId(principal.userId());
        q.setTitle(req.title().trim());
        q.setDescription(req.description());
        q.setDurationMinutes(req.durationMinutes());
        int cap = req.maxAttempts() == null ? DEFAULT_MAX_QUIZ_ATTEMPTS : Math.min(req.maxAttempts(), DEFAULT_MAX_QUIZ_ATTEMPTS);
        q.setMaxAttempts(Math.max(1, cap));
        q.setPassingScore(req.passingScore() != null ? req.passingScore() : new BigDecimal("60.00"));
        q.setMandatory(req.mandatory());
        q = quizRepo.save(q);

        List<QuizQuestion> savedQuestions = saveQuestions(q.getId(), req.questions());
        return toInstructorQuizDetail(q, savedQuestions);
    }

    @Transactional(readOnly = true)
    public List<QuizSummaryDto> listQuizzesByCourse(String courseId, AuthPrincipal principal) {
        return quizRepo.findByCourseIdOrderByCreatedAtAsc(courseId).stream().map(q -> {
            int qCount = questionRepo.findByQuizIdOrderBySortOrderAsc(q.getId()).size();
            List<QuizAttempt> attempts = principal == null ? List.of()
                : attemptRepo.findByQuizIdAndStudentIdOrderByAttemptNumberAsc(q.getId(), principal.userId());
            BigDecimal best = attempts.stream().map(QuizAttempt::getScorePercent).max(BigDecimal::compareTo).orElse(null);
            boolean passed = attempts.stream().anyMatch(QuizAttempt::isPassed);
            return new QuizSummaryDto(
                q.getId(), q.getCourseId(), q.getInstructorId(), q.getTitle(), q.getDescription(),
                q.getDurationMinutes(), q.getMaxAttempts(), q.getPassingScore(), q.isMandatory(),
                qCount, attempts.size(), best, passed
            );
        }).toList();
    }

    /** Student-safe quiz view: NEVER exposes correctIndex or explanation. */
    @Transactional(readOnly = true)
    public StudentQuizDetailDto getQuizForStudent(String quizId, AuthPrincipal principal) {
        Quiz q = findQuiz(quizId);
        List<StudentQuizQuestionDto> questions = questionRepo.findByQuizIdOrderBySortOrderAsc(quizId).stream()
            .map(qq -> new StudentQuizQuestionDto(qq.getId(), qq.getPrompt(), readStringList(qq.getOptionsJson()), qq.getSortOrder()))
            .toList();
        int used = attemptRepo.countByQuizIdAndStudentId(quizId, principal.userId());
        return new StudentQuizDetailDto(
            q.getId(), q.getCourseId(), q.getTitle(), q.getDescription(),
            q.getDurationMinutes(), q.getMaxAttempts(), q.getPassingScore(), q.isMandatory(),
            used, Math.max(0, q.getMaxAttempts() - used), questions
        );
    }

    /** Instructor/Admin quiz view: includes answer keys. */
    @Transactional(readOnly = true)
    public InstructorQuizDetailDto getQuizForInstructor(String quizId, AuthPrincipal principal, String bearerToken) {
        Quiz q = findQuiz(quizId);
        requireCourseOwnerOrAdmin(q.getCourseId(), principal, bearerToken);
        return toInstructorQuizDetail(q, questionRepo.findByQuizIdOrderBySortOrderAsc(quizId));
    }

    @Transactional
    public QuizAttemptResultDto submitQuizAttempt(String quizId, QuizAttemptSubmitRequest req, AuthPrincipal student, String bearerToken) {
        if (student.role() != UserRole.STUDENT) {
            throw new AssessmentApiException(HttpStatus.FORBIDDEN, "Forbidden", "Only students can submit quiz attempts.");
        }
        Quiz q = findQuiz(quizId);
        if (!enrollmentClient.isStudentEnrolled(q.getCourseId(), bearerToken)) {
            throw new AssessmentApiException(HttpStatus.FORBIDDEN, "Not Enrolled", "You must be enrolled in this course to take this quiz.");
        }
        int used = attemptRepo.countByQuizIdAndStudentId(quizId, student.userId());
        int maxAllowed = Math.min(q.getMaxAttempts(), DEFAULT_MAX_QUIZ_ATTEMPTS);
        if (used >= maxAllowed) {
            throw new AssessmentApiException(HttpStatus.CONFLICT, "Attempt Limit Reached",
                "Maximum of " + maxAllowed + " attempts reached for this quiz.");
        }

        List<QuizQuestion> questions = questionRepo.findByQuizIdOrderBySortOrderAsc(quizId);
        if (questions.isEmpty()) {
            throw new AssessmentApiException(HttpStatus.BAD_REQUEST, "Empty Quiz", "Quiz has no questions configured.");
        }

        int correctCount = 0;
        List<QuestionFeedbackDto> feedback = new ArrayList<>();
        for (int i = 0; i < questions.size(); i++) {
            QuizQuestion qq = questions.get(i);
            int selected = (req.answers() != null && i < req.answers().size() && req.answers().get(i) != null)
                ? req.answers().get(i) : -1;
            boolean correct = selected == qq.getCorrectIndex();
            if (correct) correctCount++;
            feedback.add(new QuestionFeedbackDto(qq.getId(), selected, qq.getCorrectIndex(), correct, qq.getExplanation()));
        }

        BigDecimal scorePercent = BigDecimal.valueOf(correctCount)
            .multiply(BigDecimal.valueOf(100))
            .divide(BigDecimal.valueOf(questions.size()), 2, RoundingMode.HALF_UP);
        boolean passed = scorePercent.compareTo(q.getPassingScore()) >= 0;

        QuizAttempt attempt = new QuizAttempt();
        attempt.setId(UUID.randomUUID().toString());
        attempt.setQuizId(quizId);
        attempt.setCourseId(q.getCourseId());
        attempt.setStudentId(student.userId());
        attempt.setAttemptNumber(used + 1);
        attempt.setAnswersJson(writeJson(req.answers()));
        attempt.setScorePercent(scorePercent);
        attempt.setPassed(passed);
        attempt = attemptRepo.save(attempt);
        if (passed) {
            outboxService.enqueue(
                KafkaTopics.QUIZ_PASSED, q.getCourseId(), "QuizAttempt", attempt.getId(),
                QuizPassedEvent.EVENT_TYPE, QuizPassedEvent.VERSION, MDC.get("correlationId"),
                new QuizPassedEvent(
                    attempt.getId(), q.getId(), q.getTitle(), q.getCourseId(), student.userId(),
                    scorePercent, q.getPassingScore(), q.isMandatory()
                )
            );
        }

        return new QuizAttemptResultDto(
            attempt.getId(), quizId, q.getCourseId(), attempt.getAttemptNumber(), maxAllowed,
            Math.max(0, maxAllowed - attempt.getAttemptNumber()),
            scorePercent, passed, attempt.getSubmittedAt(), feedback
        );
    }

    @Transactional(readOnly = true)
    public List<QuizAttemptSummaryDto> listMyAttempts(String quizId, AuthPrincipal student) {
        return attemptRepo.findByQuizIdAndStudentIdOrderByAttemptNumberAsc(quizId, student.userId()).stream()
            .map(a -> new QuizAttemptSummaryDto(a.getId(), a.getQuizId(), a.getCourseId(), a.getStudentId(),
                a.getAttemptNumber(), a.getScorePercent(), a.isPassed(), a.getSubmittedAt()))
            .toList();
    }

    @Transactional(readOnly = true)
    public AssessmentEligibilityDto checkEligibility(String courseId, AuthPrincipal student) {
        return checkEligibilityForStudent(courseId, student.userId());
    }

    @Transactional(readOnly = true)
    public AssessmentEligibilityDto checkEligibilityForStudent(String courseId, String studentId) {
        List<Assignment> mandatoryAssignments = assignmentRepo.findByCourseIdOrderByCreatedAtAsc(courseId).stream()
            .filter(Assignment::isMandatory).toList();
        List<Quiz> mandatoryQuizzes = quizRepo.findByCourseIdOrderByCreatedAtAsc(courseId).stream()
            .filter(Quiz::isMandatory).toList();

        List<AssignmentSubmission> mySubs = submissionRepo.findByCourseIdAndStudentId(courseId, studentId);
        List<QuizAttempt> myAttempts = attemptRepo.findByCourseIdAndStudentId(courseId, studentId);

        List<String> missing = new ArrayList<>();
        List<BigDecimal> percentScores = new ArrayList<>();
        int passedAssignments = 0;

        for (Assignment a : mandatoryAssignments) {
            Optional<AssignmentSubmission> subOpt = mySubs.stream()
                .filter(s -> s.getAssignmentId().equals(a.getId())).findFirst();
            if (subOpt.isPresent() && subOpt.get().isPublished() && subOpt.get().getMarks() != null
                && subOpt.get().getMarks().compareTo(BigDecimal.valueOf(a.getPassingScore())) >= 0) {
                passedAssignments++;
                BigDecimal pct = subOpt.get().getMarks()
                    .multiply(BigDecimal.valueOf(100))
                    .divide(BigDecimal.valueOf(a.getMaxMarks()), 2, RoundingMode.HALF_UP);
                percentScores.add(pct);
            } else {
                missing.add("Assignment: " + a.getTitle());
            }
        }

        int passedQuizzes = 0;
        for (Quiz q : mandatoryQuizzes) {
            Optional<QuizAttempt> bestPassed = myAttempts.stream()
                .filter(att -> att.getQuizId().equals(q.getId()) && att.isPassed())
                .max(Comparator.comparing(QuizAttempt::getScorePercent));
            if (bestPassed.isPresent()) {
                passedQuizzes++;
                percentScores.add(bestPassed.get().getScorePercent());
            } else {
                missing.add("Quiz: " + q.getTitle());
            }
        }

        boolean eligible = missing.isEmpty();
        BigDecimal finalGrade = percentScores.isEmpty() ? BigDecimal.valueOf(100.00)
            : percentScores.stream().reduce(BigDecimal.ZERO, BigDecimal::add)
                .divide(BigDecimal.valueOf(percentScores.size()), 2, RoundingMode.HALF_UP);

        return new AssessmentEligibilityDto(
            courseId, eligible, finalGrade,
            mandatoryAssignments.size(), passedAssignments,
            mandatoryQuizzes.size(), passedQuizzes, missing
        );
    }

    @Transactional(readOnly = true)
    public String exportGradesCsv(String courseId, AuthPrincipal principal, String bearerToken) {
        requireCourseOwnerOrAdmin(courseId, principal, bearerToken);
        StringBuilder sb = new StringBuilder("type,item_id,student_id,score,status_or_passed,timestamp\n");
        for (AssignmentSubmission s : submissionRepo.findByCourseId(courseId)) {
            sb.append("ASSIGNMENT,").append(s.getAssignmentId()).append(',').append(s.getStudentId()).append(',')
              .append(s.getMarks() != null ? s.getMarks() : "").append(',').append(s.getStatus()).append(',')
              .append(s.getSubmittedAt()).append('\n');
        }
        for (QuizAttempt a : attemptRepo.findByCourseId(courseId)) {
            sb.append("QUIZ,").append(a.getQuizId()).append(',').append(a.getStudentId()).append(',')
              .append(a.getScorePercent()).append(',').append(a.isPassed()).append(',')
              .append(a.getSubmittedAt()).append('\n');
        }
        return sb.toString();
    }

    private void validateQuestions(List<QuizQuestionRequest> questions) {
        for (QuizQuestionRequest qq : questions) {
            if (qq.correctIndex() < 0 || qq.correctIndex() >= qq.options().size()) {
                throw new AssessmentApiException(HttpStatus.BAD_REQUEST, "Invalid Question",
                    "correctIndex must be between 0 and " + (qq.options().size() - 1) + ".");
            }
        }
    }

    private List<QuizQuestion> saveQuestions(String quizId, List<QuizQuestionRequest> requests) {
        List<QuizQuestion> saved = new ArrayList<>();
        for (int i = 0; i < requests.size(); i++) {
            QuizQuestionRequest r = requests.get(i);
            QuizQuestion qq = new QuizQuestion();
            qq.setId(UUID.randomUUID().toString());
            qq.setQuizId(quizId);
            qq.setPrompt(r.prompt().trim());
            qq.setOptionsJson(writeJson(r.options()));
            qq.setCorrectIndex(r.correctIndex());
            qq.setExplanation(r.explanation());
            qq.setSortOrder(i);
            saved.add(questionRepo.save(qq));
        }
        return saved;
    }

    private void requireCourseOwnerOrAdmin(String courseId, AuthPrincipal principal, String bearerToken) {
        if (principal.isAdmin()) return;
        if (!principal.isInstructor()) {
            throw new AssessmentApiException(HttpStatus.FORBIDDEN, "Forbidden", "Only course instructors or admins can perform this action.");
        }
        CourseSummary course = courseClient.getCourse(courseId, bearerToken)
            .orElseThrow(() -> new AssessmentApiException(HttpStatus.NOT_FOUND, "Course Not Found", "Course not found: " + courseId));
        if (!principal.userId().equals(course.instructorId())) {
            throw new AssessmentApiException(HttpStatus.FORBIDDEN, "Forbidden", "You do not own this course.");
        }
    }

    private Assignment findAssignment(String id) {
        return assignmentRepo.findById(id)
            .orElseThrow(() -> new AssessmentApiException(HttpStatus.NOT_FOUND, "Assignment Not Found", "No assignment found: " + id));
    }

    private Quiz findQuiz(String id) {
        return quizRepo.findById(id)
            .orElseThrow(() -> new AssessmentApiException(HttpStatus.NOT_FOUND, "Quiz Not Found", "No quiz found: " + id));
    }

    private AssignmentDto toAssignmentDto(Assignment a) {
        return new AssignmentDto(a.getId(), a.getCourseId(), a.getInstructorId(), a.getTitle(), a.getDescription(),
            a.getDueDate(), a.getMaxMarks(), a.getPassingScore(), a.isMandatory(), a.getCreatedAt());
    }

    private SubmissionDto toSubmissionDto(AssignmentSubmission s, boolean revealGrades) {
        return new SubmissionDto(
            s.getId(), s.getAssignmentId(), s.getCourseId(), s.getStudentId(), s.getStudentName(),
            s.getContentUrl(), s.getContentText(),
            revealGrades ? s.getMarks() : null,
            revealGrades ? s.getFeedback() : null,
            s.getStatus(), s.isPublished(), s.getSubmittedAt(),
            revealGrades ? s.getGradedAt() : null
        );
    }

    private InstructorQuizDetailDto toInstructorQuizDetail(Quiz q, List<QuizQuestion> questions) {
        List<InstructorQuizQuestionDto> list = questions.stream()
            .map(qq -> new InstructorQuizQuestionDto(qq.getId(), qq.getPrompt(), readStringList(qq.getOptionsJson()),
                qq.getCorrectIndex(), qq.getExplanation(), qq.getSortOrder()))
            .toList();
        return new InstructorQuizDetailDto(q.getId(), q.getCourseId(), q.getTitle(), q.getDescription(),
            q.getDurationMinutes(), q.getMaxAttempts(), q.getPassingScore(), q.isMandatory(), list);
    }

    private String writeJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to serialize JSON", e);
        }
    }

    private List<String> readStringList(String json) {
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }
}
