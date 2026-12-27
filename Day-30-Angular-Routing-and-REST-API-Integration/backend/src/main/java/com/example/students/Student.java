package com.example.students;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;

@Entity
public class Student {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) public Long id;
    @NotBlank public String name;
    @NotBlank @Email @Column(unique = true) public String email;
    @NotBlank public String course;
    @NotNull @Min(16) @Max(100) public Integer age;
}
