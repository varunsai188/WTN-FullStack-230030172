package edu.learnsphere.user.service;

import edu.learnsphere.events.user.UserStatusChangedEvent;
import edu.learnsphere.events.user.UserUpdatedEvent;
import edu.learnsphere.security.AccountStatus;
import edu.learnsphere.security.AuthPrincipal;
import edu.learnsphere.security.UserRole;
import edu.learnsphere.security.exception.UnauthorizedAccessException;
import edu.learnsphere.user.dto.UpdateProfileRequest;
import edu.learnsphere.user.entity.UserPreference;
import edu.learnsphere.user.entity.UserProfile;
import edu.learnsphere.user.exception.UserApiException;
import edu.learnsphere.user.repository.UserPreferenceRepository;
import edu.learnsphere.user.repository.UserProfileRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class UserServiceTest {

    private UserProfileRepository profileRepo;
    private UserPreferenceRepository prefRepo;
    private UserEventPublisher publisher;
    private UserService service;

    @BeforeEach
    void setUp() {
        profileRepo = mock(UserProfileRepository.class);
        prefRepo = mock(UserPreferenceRepository.class);
        publisher = mock(UserEventPublisher.class);
        service = new UserService(profileRepo, prefRepo, publisher);
        when(profileRepo.save(any(UserProfile.class))).thenAnswer(inv -> inv.getArgument(0));
        when(prefRepo.save(any(UserPreference.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void studentShouldNotReadAnotherStudentsProfile() {
        AuthPrincipal student = new AuthPrincipal("stu-1", "s1@learnsphere.edu", UserRole.STUDENT);
        assertThrows(UnauthorizedAccessException.class, () -> service.getUserById("stu-2", student));
    }

    @Test
    void adminShouldNotSuspendSelf() {
        AuthPrincipal admin = new AuthPrincipal("adm-1", "admin@learnsphere.edu", UserRole.ADMIN);
        assertThrows(UserApiException.class, () -> service.updateUserStatus("adm-1", AccountStatus.SUSPENDED, admin));
    }

    @Test
    void adminUpdatingStatusShouldPublishKafkaEvent() {
        UserProfile target = new UserProfile();
        target.setId("stu-1");
        target.setName("Aarav");
        target.setEmail("aarav@learnsphere.edu");
        target.setRole(UserRole.STUDENT);
        target.setStatus(AccountStatus.ACTIVE);
        when(profileRepo.findById("stu-1")).thenReturn(Optional.of(target));
        when(prefRepo.findById("stu-1")).thenReturn(Optional.empty());

        AuthPrincipal admin = new AuthPrincipal("adm-1", "admin@learnsphere.edu", UserRole.ADMIN);
        var dto = service.updateUserStatus("stu-1", AccountStatus.SUSPENDED, admin);

        assertEquals(AccountStatus.SUSPENDED, dto.status());
        verify(publisher).publishUserStatusChanged(any(UserStatusChangedEvent.class));
    }

    @Test
    void updateCurrentUserShouldPreserveRoleAndPublishUpdatedEvent() {
        UserProfile stu = new UserProfile();
        stu.setId("stu-1");
        stu.setName("Aarav");
        stu.setEmail("aarav@learnsphere.edu");
        stu.setRole(UserRole.STUDENT);
        stu.setStatus(AccountStatus.ACTIVE);
        when(profileRepo.findById("stu-1")).thenReturn(Optional.of(stu));
        when(prefRepo.findById("stu-1")).thenReturn(Optional.empty());

        AuthPrincipal principal = new AuthPrincipal("stu-1", "aarav@learnsphere.edu", UserRole.STUDENT);
        var dto = service.updateCurrentUser(principal, new UpdateProfileRequest(
            "Aarav Mehta", "Backend Learner", "Learning Spring Boot", "Bengaluru",
            true, false, true, true, false, 60
        ));

        assertEquals("Aarav Mehta", dto.name());
        assertEquals("AM", dto.avatarInitials());
        assertEquals(UserRole.STUDENT, dto.role());
        assertEquals(60, dto.preferences().dailyGoalMinutes());
        assertFalse(dto.preferences().assignmentReminders());
        verify(publisher).publishUserUpdated(any(UserUpdatedEvent.class));
    }
}
