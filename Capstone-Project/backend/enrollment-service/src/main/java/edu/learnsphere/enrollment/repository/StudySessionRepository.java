package edu.learnsphere.enrollment.repository;

import edu.learnsphere.enrollment.entity.StudySession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface StudySessionRepository extends JpaRepository<StudySession, String> {
    List<StudySession> findByStudentIdAndStudyDateGreaterThanEqual(String studentId, LocalDate fromDate);

    @Query("SELECT COALESCE(SUM(s.minutes), 0) FROM StudySession s WHERE s.studentId = :studentId")
    long totalMinutesByStudent(@Param("studentId") String studentId);
}
