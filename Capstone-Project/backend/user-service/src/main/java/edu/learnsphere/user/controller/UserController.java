package edu.learnsphere.user.controller;

import edu.learnsphere.security.AccountStatus;
import edu.learnsphere.security.AuthPrincipal;
import edu.learnsphere.security.UserRole;
import edu.learnsphere.user.dto.UpdateProfileRequest;
import edu.learnsphere.user.dto.UpdateStatusRequest;
import edu.learnsphere.user.dto.UserProfileDto;
import edu.learnsphere.user.dto.UserRoleDto;
import edu.learnsphere.user.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/users")
@Tag(name = "Users", description = "User profile, preferences, role lookup, and administrator user management")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/me")
    @Operation(summary = "Get the currently authenticated user's profile")
    public ResponseEntity<UserProfileDto> getMe(@AuthenticationPrincipal AuthPrincipal principal) {
        return ResponseEntity.ok(userService.getCurrentUser(principal));
    }

    @PutMapping("/me")
    @Operation(summary = "Update safe profile fields and preferences for the current user")
    public ResponseEntity<UserProfileDto> updateMe(
        @AuthenticationPrincipal AuthPrincipal principal,
        @Valid @RequestBody UpdateProfileRequest request
    ) {
        return ResponseEntity.ok(userService.updateCurrentUser(principal, request));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get user profile by ID (self or ADMIN only)")
    public ResponseEntity<UserProfileDto> getById(
        @PathVariable String id,
        @AuthenticationPrincipal AuthPrincipal principal
    ) {
        return ResponseEntity.ok(userService.getUserById(id, principal));
    }

    @GetMapping("/{id}/role")
    @Operation(summary = "Retrieve user role (self or ADMIN only)")
    public ResponseEntity<UserRoleDto> getRole(
        @PathVariable String id,
        @AuthenticationPrincipal AuthPrincipal principal
    ) {
        return ResponseEntity.ok(userService.getUserRole(id, principal));
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "List and filter users (ADMIN only)")
    public ResponseEntity<Page<UserProfileDto>> listUsers(
        @RequestParam(required = false) String q,
        @RequestParam(required = false) UserRole role,
        @RequestParam(required = false) AccountStatus status,
        @PageableDefault(size = 20) Pageable pageable
    ) {
        return ResponseEntity.ok(userService.listUsers(q, role, status, pageable));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update account status (ADMIN only; cannot self-suspend)")
    public ResponseEntity<UserProfileDto> updateStatus(
        @PathVariable String id,
        @Valid @RequestBody UpdateStatusRequest request,
        @AuthenticationPrincipal AuthPrincipal principal
    ) {
        return ResponseEntity.ok(userService.updateUserStatus(id, request.status(), principal));
    }
}
