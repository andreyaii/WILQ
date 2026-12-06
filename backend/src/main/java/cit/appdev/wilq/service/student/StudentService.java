package cit.appdev.wilq.service.student;

import cit.appdev.wilq.entity.student.Student;
import cit.appdev.wilq.repository.groupmember.GroupMemberRepository;
import cit.appdev.wilq.repository.student.StudentRepository;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

@Service
@Transactional
public class StudentService {

    @Autowired
    private StudentRepository students;

    @Autowired
    private GroupMemberRepository members;

    public Student findStudentByNumber(String number) {
        return students.findById(number)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Student not found"
                ));
    }
}