package com.example.student;

import jakarta.validation.constraints.*;

public record Student(
    Long id,
    @NotBlank @Size(min = 3) String name,
    @NotBlank @Email String email,
    @NotBlank @Pattern(regexp = "[6-9][0-9]{9}") String phone,
    @NotNull @Min(17) @Max(60) Integer age,
    @NotBlank String course) {
}
