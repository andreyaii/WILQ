package cit.appdev.wilq.studentgroup.mapper;
import cit.appdev.wilq.groupmember.mapper.GroupMemberMapper;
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
import cit.appdev.wilq.studentgroup.dto.request.StudentGroupRequest;
import cit.appdev.wilq.studentgroup.dto.response.StudentGroupResponse;
import java.util.List;
public class StudentGroupMapper {
    public static StudentGroup toEntity(StudentGroupRequest request,Account account) {
        StudentGroup group=new StudentGroup();group.setAccount(account);
        return updateEntity(group,request);
    }
    public static StudentGroup updateEntity(StudentGroup group,StudentGroupRequest request) {
        group.setGroupName(request.getGroupName());group.setProjectType(request.getProjectType());
        group.setProgram(request.getProgram());group.setSection(request.getSection());
        group.setEmail(request.getEmail());group.setContactNumber(request.getContactNumber());
        group.setRepresentative(request.getRepresentative());
        return group;
    }
    public static StudentGroupResponse toResponse(StudentGroup group,List<GroupMember> members) {
        String leader=group.getRepresentative();
        if(leader==null||leader.isBlank())leader=members.stream().filter(GroupMember::isLeader).map(m->m.getStudent().getFirstName()+" "+m.getStudent().getLastName()).findFirst().orElse("");
        return new StudentGroupResponse(group.getId(),group.getAccount().getId(),group.getGroupName(),group.getProjectType(),"WILQ-G"+group.getId(),group.getProgram(),group.getSection(),group.getEmail(),group.getContactNumber(),leader,members.stream().map(GroupMemberMapper::toResponse).toList());
    }
}