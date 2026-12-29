package edu.learnsphere.user.service;

import edu.learnsphere.events.user.UserStatusChangedEvent;
import edu.learnsphere.events.user.UserUpdatedEvent;
import edu.learnsphere.security.AccountStatus;
import edu.learnsphere.security.AuthPrincipal;
import edu.learnsphere.security.RoleAuthorizationHelper;
import edu.learnsphere.security.UserRole;
import edu.learnsphere.user.dto.UpdateProfileRequest;
import edu.learnsphere.user.dto.UserPreferenceDto;
import edu.learnsphere.user.dto.UserProfileDto;
import edu.learnsphere.user.dto.UserRoleDto;
import edu.learnsphere.user.entity.UserPreference;
import edu.learnsphere.user.entity.UserProfile;
import edu.learnsphere.user.exception.UserApiException;
import edu.learnsphere.user.repository.UserPreferenceRepository;
import edu.learnsphere.user.repository.UserProfileRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.stream.Collectors;

@Service
public class UserService {

    private final UserProfileRepository profileRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final UserEventPublisher eventPublisher;

    public UserService(
        UserProfileRepository profileRepository,
        UserPreferenceRepository preferenceRepository,
        UserEventPublisher eventPublisher
    ) {
        this.profileRepository = profileRepository;
        this.preferenceRepository = preferenceRepository;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    public UserProfileDto getCurrentUser(AuthPrincipal principal) {
        UserProfile profile = findOrThrow(principal.userId());
        return toDto(profile, findPreference(profile.getId()));
    }

    @Transactional(readOnly = true)
    public UserProfileDto getUserById(String userId, AuthPrincipal principal) {
        RoleAuthorizationHelper.requireSelfOrAdmin(principal, userId);
        UserProfile profile = findOrThrow(userId);
        return toDto(profile, findPreference(profile.getId()));
    }

    @Transactional(readOnly = true)
    public UserRoleDto getUserRole(String userId, AuthPrincipal principal) {
        RoleAuthorizationHelper.requireSelfOrAdmin(principal, userId);
        UserProfile profile = findOrThrow(userId);
        return new UserRoleDto(profile.getId(), profile.getRole());
    }

    @Transactional
    public UserProfileDto updateCurrentUser(AuthPrincipal principal, UpdateProfileRequest request) {
        UserProfile profile = findOrThrow(principal.userId());
        profile.setName(request.name().trim());
        profile.setAvatarInitials(computeInitials(profile.getName()));
        if (request.headline() != null) profile.setHeadline(request.headline().trim());
        if (request.bio() != null) profile.setBio(request.bio().trim());
        if (request.location() != null) profile.setLocation(request.location().trim());
        profile.setLastActive(Instant.now());
        profile = profileRepository.save(profile);

        UserPreference pref = findPreference(profile.getId());
        if (pref == null) {
            pref = new UserPreference();
            pref.setUserId(profile.getId());
        }
        if (request.emailNotifications() != null) pref.setEmailNotifications(request.emailNotifications());
        if (request.assignmentReminders() != null) pref.setAssignmentReminders(request.assignmentReminders());
        if (request.gradeNotifications() != null) pref.setGradeNotifications(request.gradeNotifications());
        if (request.announcementAlerts() != null) pref.setAnnouncementAlerts(request.announcementAlerts());
        if (request.weeklyDigest() != null) pref.setWeeklyDigest(request.weeklyDigest());
        if (request.dailyGoalMinutes() != null) pref.setDailyGoalMinutes(request.dailyGoalMinutes());
        pref = preferenceRepository.save(pref);

        eventPublisher.publishUserUpdated(new UserUpdatedEvent(
            profile.getId(), profile.getName(), profile.getHeadline(), profile.getLocation()
        ));

        return toDto(profile, pref);
    }

    @Transactional(readOnly = true)
    public Page<UserProfileDto> listUsers(String q, UserRole role, AccountStatus status, Pageable pageable) {
        return profileRepository.searchUsers(q, role, status, pageable)
            .map(p -> toDto(p, findPreference(p.getId())));
    }

    @Transactional
    public UserProfileDto updateUserStatus(String userId, AccountStatus newStatus, AuthPrincipal admin) {
        RoleAuthorizationHelper.requireRole(admin, UserRole.ADMIN);
        if (admin.userId().equals(userId) && newStatus != AccountStatus.ACTIVE) {
            throw new UserApiException(
                HttpStatus.BAD_REQUEST,
                "Invalid Operation",
                "Administrators cannot suspend or deactivate their own active account."
            );
        }
        UserProfile profile = findOrThrow(userId);
        profile.setStatus(newStatus);
        profile = profileRepository.save(profile);

        eventPublisher.publishUserStatusChanged(new UserStatusChangedEvent(
            profile.getId(), newStatus.name(), admin.userId()
        ));

        return toDto(profile, findPreference(profile.getId()));
    }

    public static String computeInitials(String name) {
        if (name == null || name.isBlank()) return "LS";
        return Arrays.stream(name.trim().split("\\s+"))
            .filter(s -> !s.isBlank())
            .limit(2)
            .map(s -> s.substring(0, 1).toUpperCase())
            .collect(Collectors.joining());
    }

    private UserProfile findOrThrow(String id) {
        return profileRepository.findById(id)
            .orElseThrow(() -> new UserApiException(HttpStatus.NOT_FOUND, "User Not Found", "No user profile exists for id: " + id));
    }

    private UserPreference findPreference(String userId) {
        return preferenceRepository.findById(userId).orElse(null);
    }

    private UserProfileDto toDto(UserProfile p, UserPreference pref) {
        UserPreferenceDto prefDto = pref != null
            ? new UserPreferenceDto(
                pref.isEmailNotifications(),
                pref.isAssignmentReminders(),
                pref.isGradeNotifications(),
                pref.isAnnouncementAlerts(),
                pref.isWeeklyDigest(),
                pref.getDailyGoalMinutes()
            )
            : new UserPreferenceDto(true, true, true, true, true, 45);

        return new UserProfileDto(
            p.getId(),
            p.getName(),
            p.getEmail(),
            p.getRole(),
            p.getStatus(),
            p.getHeadline(),
            p.getBio(),
            p.getAvatarInitials(),
            p.getAvatarColor(),
            p.getLocation(),
            p.isVerified(),
            p.getJoinedDate() != null ? p.getJoinedDate() : LocalDate.now(),
            p.getLastActive(),
            prefDto
        );
    }
}
