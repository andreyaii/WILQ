package cit.appdev.wilq.service.student;

import cit.appdev.wilq.dto.request.student.StudentRequest;
import cit.appdev.wilq.entity.student.Student;
import cit.appdev.wilq.mapper.StudentMapper;
import cit.appdev.wilq.repository.student.StudentRepository;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.util.Locale;
import java.util.Optional;

@Service
@Transactional
public class StudentService {

    @Autowired
    private StudentRepository students;

    public Student findStudentByNumber(String number) {
        return students.findById(number)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Student not found"));
    }

    public String normalizedNumber(StudentRequest request) {
        return request.getStudentNumber().trim().toUpperCase(Locale.ROOT);
    }

    public boolean existsByNumber(String number) {
        return students.existsById(number);
    }

    public Optional<Student> emailOwner(StudentRequest request) {
        return students.findByEmailIgnoreCase(request.getEmail().trim().toLowerCase(Locale.ROOT));
    }

    public Student saveProfile(StudentRequest request) {
        String studentNumber = normalizedNumber(request);
        String email = request.getEmail().trim().toLowerCase(Locale.ROOT);

        emailOwner(request)
                .filter(existing -> !existing.getStudentNumber().equals(studentNumber))
                .ifPresent(existing -> {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already belongs to another student");
                });

        Student student = students.findById(studentNumber)
                .orElseGet(() -> StudentMapper.toEntity(request));

        student.setStudentNumber(studentNumber);
        student.setFirstName(request.getFirstName().trim());
        student.setLastName(request.getLastName().trim());
        student.setEmail(email);

        return students.save(student);
    }
}