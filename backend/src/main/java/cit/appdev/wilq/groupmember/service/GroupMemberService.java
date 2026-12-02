package cit.appdev.wilq.groupmember.service;
import cit.appdev.wilq.studentgroup.service.StudentGroupService;
import cit.appdev.wilq.student.service.StudentService;
import cit.appdev.wilq.groupmember.dto.request.GroupMemberRequest;
import cit.appdev.wilq.groupmember.dto.response.GroupMemberResponse;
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
import cit.appdev.wilq.groupmember.mapper.GroupMemberMapper;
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
public class GroupMemberService {
    @Autowired private GroupMemberRepository members;
    @Autowired private StudentGroupService groups;
    @Autowired private StudentService students;
    @Autowired private AccountRepository accounts;
    public List<GroupMemberResponse> all(Long groupId){groups.find(groupId);return members.findByStudentGroup_Id(groupId).stream().map(GroupMemberMapper::toResponse).toList();}
    private StudentGroup lock(Long groupId){StudentGroup group=groups.find(groupId);accounts.lockById(group.getAccount().getId()).orElseThrow();return group;}
    public GroupMemberResponse add(Long groupId,GroupMemberRequest request){
        StudentGroup group=lock(groupId);
        if(members.findByStudentGroup_Id(groupId).stream().filter(member->!member.isLeader()).count()>=4)
            throw new ResponseStatusException(HttpStatus.CONFLICT,"A group can have at most four additional members");
        Student student=students.find(request.getStudentNumber());
        if(members.existsByStudent_StudentNumber(student.getStudentNumber()))throw new ResponseStatusException(HttpStatus.CONFLICT,"Student already belongs to a group");
        if(request.isLeader()&&members.findByStudentGroup_IdAndIsLeaderTrue(groupId).isPresent())throw new ResponseStatusException(HttpStatus.CONFLICT,"Group already has a leader");
        return GroupMemberMapper.toResponse(members.save(GroupMemberMapper.toEntity(group,student,request.isLeader())));
    }
    private GroupMember find(Long groupId,Long memberId){
        GroupMember member=members.findById(memberId).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Member not found"));
        if(!member.getStudentGroup().getId().equals(groupId))throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Member not found");
        return member;
    }
    public GroupMemberResponse leader(Long groupId,Long memberId){
        lock(groupId);GroupMember next=find(groupId,memberId);
        members.findByStudentGroup_IdAndIsLeaderTrue(groupId).ifPresent(m->m.setLeader(false));
        next.setLeader(true);return GroupMemberMapper.toResponse(next);
    }
    public void remove(Long groupId,Long memberId){lock(groupId);members.delete(find(groupId,memberId));}
}