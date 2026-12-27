package com.example.student;

import jakarta.validation.Valid;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/students")
@CrossOrigin(origins = "http://localhost:4200")
public class StudentController {
    private final List<Student> students = new CopyOnWriteArrayList<>();
    private final AtomicLong ids = new AtomicLong();

    @GetMapping
    public List<Student> all() {
        return students;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Student add(@Valid @RequestBody Student s) {
        Student saved = new Student(ids.incrementAndGet(), s.name(), s.email(), s.phone(), s.age(), s.course());
        students.add(saved);
        return saved;
    }
}
