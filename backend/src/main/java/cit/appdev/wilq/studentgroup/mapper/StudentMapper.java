
package cit.appdev.wilq.studentgroup.mapper;

import cit.appdev.wilq.studentgroup.dto.request.StudentRequest;
import cit.appdev.wilq.studentgroup.dto.response.StudentResponse;
import cit.appdev.wilq.studentgroup.entity.Student;

public class StudentMapper {

    public static Student toEntity(StudentRequest request) {
        Student student = new Student();

        student.setStudentNumber(request.getStudentNumber());
        student.setFirstName(request.getFirstName());
        student.setLastName(request.getLastName());
        student.setEmail(request.getEmail());

        return student;
    }

    public static StudentResponse toResponse(Student student) {
        return new StudentResponse(
                student.getStudentNumber(),
                student.getFirstName(),
                student.getLastName(),
                student.getEmail());
    }

    public static Student updateEntity(
            Student student, StudentRequest request) {

        student.setFirstName(request.getFirstName());
        student.setLastName(request.getLastName());
        student.setEmail(request.getEmail());

        return student;
    }
}
