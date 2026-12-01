package cit.appdev.wilq.studentgroup.service;
import cit.appdev.wilq.studentgroup.dto.request.StudentGroupRequest;
import cit.appdev.wilq.studentgroup.dto.response.StudentGroupResponse;
import cit.appdev.wilq.account.entity.Account;
import cit.appdev.wilq.booking.entity.Booking;
import cit.appdev.wilq.booking.entity.BookingReview;
import cit.appdev.wilq.booking.entity.BookingStatus;
import cit.appdev.wilq.consultation.entity.ConsultationSession;
import cit.appdev.wilq.groupmember.entity.GroupMember;
import cit.appdev.wilq.queue.entity.QueueUpdate;
import cit.appdev.wilq.auth.entity.RefreshToken;
import cit.appdev.wilq.account.entity.Role;
import cit.appdev.wilq.account.entity.RoleName;
import cit.appdev.wilq.slot.entity.Slot;
import cit.appdev.wilq.student.entity.Student;
import cit.appdev.wilq.studentgroup.entity.StudentGroup;
import cit.appdev.wilq.studentgroup.mapper.StudentGroupMapper;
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
import java.util.*;
@Service
@Transactional
public class StudentGroupService {
    @Autowired private StudentGroupRepository groups;
    @Autowired private GroupMemberRepository members;
    @Autowired private AccountRepository accounts;
    public StudentGroup find(Long id){return groups.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Group not found"));}
    private StudentGroupResponse response(StudentGroup group){return StudentGroupMapper.toResponse(group,members.findByStudentGroup_Id(group.getId()));}
    public List<StudentGroupResponse> all(){return groups.findAll().stream().map(this::response).toList();}
    public StudentGroupResponse mine(UUID id){return response(groups.findByAccount_Id(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Group not found")));}
    public StudentGroupResponse get(Long id){return response(find(id));}
    public StudentGroupResponse create(UUID accountId,StudentGroupRequest request){
        Account account=accounts.lockById(accountId).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Account not found"));
        if(account.getRole().getRoleName()!=RoleName.STUDENT_GROUP||groups.findByAccount_Id(accountId).isPresent())throw new ResponseStatusException(HttpStatus.CONFLICT,"Account cannot own another group");
        return response(groups.save(StudentGroupMapper.toEntity(request,account)));
    }
    public StudentGroupResponse update(Long id,StudentGroupRequest request){return response(groups.save(StudentGroupMapper.updateEntity(find(id),request)));}
    public StudentGroupResponse updateMine(UUID id,StudentGroupRequest request){
        accounts.lockById(id).orElseThrow();
        StudentGroup group=groups.findByAccount_Id(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Group not found"));
        return response(groups.save(StudentGroupMapper.updateEntity(group,request)));
    }
}