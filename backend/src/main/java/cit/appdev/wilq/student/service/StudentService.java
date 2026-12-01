package cit.appdev.wilq.student.service;
import cit.appdev.wilq.student.dto.request.StudentRequest;
import cit.appdev.wilq.student.dto.response.StudentResponse;
import cit.appdev.wilq.student.entity.Student;
import cit.appdev.wilq.student.mapper.StudentMapper;
import cit.appdev.wilq.account.repository.AccountRepository;
import cit.appdev.wilq.booking.repository.BookingRepository;
import cit.appdev.wilq.booking.repository.BookingReviewRepository;
import cit.appdev.wilq.booking.repository.BookingStatusRepository;
import cit.appdev.wilq.consultation.repository.ConsultationSessionRepository;
import cit.appdev.wilq.groupmember.repository.GroupMemberRepository;
import cit.appdev.wilq.queue.repository.QueueUpdateRepository;
import cit.appdev.wilq.auth.repository.RefreshTokenRepository;
import cit.appdev.wilq.account.repository.RoleRepository;
import cit.appdev.wilq.slot.repository.SlotRepository;
import cit.appdev.wilq.studentgroup.repository.StudentGroupRepository;
import cit.appdev.wilq.student.repository.StudentRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.util.List;
@Service
@Transactional
public class StudentService {
    @Autowired private StudentRepository students;
    @Autowired private GroupMemberRepository members;
    public Student find(String number) {
        return students.findById(number).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Student not found"));
    }
    public List<StudentResponse> all(){return students.findAll().stream().map(StudentMapper::toResponse).toList();}
    public StudentResponse get(String number){return StudentMapper.toResponse(find(number));}
    public StudentResponse create(StudentRequest request){
        if(students.existsById(request.getStudentNumber())||students.findByEmail(request.getEmail()).isPresent())throw new ResponseStatusException(HttpStatus.CONFLICT,"Student already exists");
        return StudentMapper.toResponse(students.save(StudentMapper.toEntity(request)));
    }
    public StudentResponse update(String number,StudentRequest request){
        if(!number.equals(request.getStudentNumber()))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Student number cannot change");
        return StudentMapper.toResponse(students.save(StudentMapper.updateEntity(find(number),request)));
    }
    public void delete(String number){
        if(members.existsByStudent_StudentNumber(number))throw new ResponseStatusException(HttpStatus.CONFLICT,"Student belongs to a group");
        students.delete(find(number));
    }
}