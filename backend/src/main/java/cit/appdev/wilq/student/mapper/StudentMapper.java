package cit.appdev.wilq.student.mapper;
import cit.appdev.wilq.student.dto.request.StudentRequest;
import cit.appdev.wilq.student.dto.response.StudentResponse;
import cit.appdev.wilq.student.entity.Student;
public class StudentMapper {
    public static Student toEntity(StudentRequest request) {
        Student student=new Student();
        student.setStudentNumber(request.getStudentNumber());
        return updateEntity(student,request);
    }
    public static Student updateEntity(Student student,StudentRequest request) {
        student.setFirstName(request.getFirstName());
        student.setLastName(request.getLastName());
        student.setEmail(request.getEmail());
        return student;
    }
    public static StudentResponse toResponse(Student student) {
        return new StudentResponse(student.getStudentNumber(),student.getFirstName(),student.getLastName(),student.getEmail());
    }
}