
package cit.appdev.wilq.studentgroup.service;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import cit.appdev.wilq.studentgroup.dto.request.StudentRequest;
import cit.appdev.wilq.studentgroup.dto.response.StudentResponse;
import cit.appdev.wilq.studentgroup.entity.Student;
import cit.appdev.wilq.studentgroup.mapper.StudentMapper;
import cit.appdev.wilq.studentgroup.repository.StudentRepository;
import cit.appdev.wilq.studentgroup.repository.GroupMemberRepository;

@Service
@Transactional
public class StudentService {

    @Autowired
    private StudentRepository studentRepository;

    @Autowired
    private GroupMemberRepository groupMemberRepository;

    public List<StudentResponse> getAllStudents() {
        return studentRepository.findAll().stream()
                .map(StudentMapper::toResponse)
                .toList();
    }

    public Student findStudent(String studentNumber) {
        return studentRepository.findById(studentNumber)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Student not found"));
    }

    public StudentResponse getStudentById(String studentNumber) {
        return StudentMapper.toResponse(findStudent(studentNumber));
    }

    public StudentResponse createStudent(StudentRequest request) {

        if (studentRepository.existsById(request.getStudentNumber())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Student already exists");
        }

        if (studentRepository.findByEmail(request.getEmail()).isPresent()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Email already exists");
        }

        return StudentMapper.toResponse(
                studentRepository.save(StudentMapper.toEntity(request)));
    }

    public StudentResponse updateStudent(
            String studentNumber, StudentRequest request) {

        Student student = findStudent(studentNumber);

        if (!studentNumber.equals(request.getStudentNumber())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Student number cannot be changed");
        }

        studentRepository.findByEmail(request.getEmail())
                .filter(existing -> !existing.getStudentNumber()
                        .equals(studentNumber))
                .ifPresent(existing -> {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT, "Email already exists");
                });

        return StudentMapper.toResponse(
                studentRepository.save(
                        StudentMapper.updateEntity(student, request)));
    }

    public void deleteStudent(String studentNumber) {

        Student student = findStudent(studentNumber);

        if (groupMemberRepository
                .existsByStudent_StudentNumber(studentNumber)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Student still belongs to a group");
        }

        studentRepository.delete(student);
    }
}
