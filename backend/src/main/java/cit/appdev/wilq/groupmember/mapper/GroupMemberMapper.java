package cit.appdev.wilq.groupmember.mapper;
import cit.appdev.wilq.student.mapper.StudentMapper;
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
import cit.appdev.wilq.groupmember.dto.response.GroupMemberResponse;
public class GroupMemberMapper {
    public static GroupMember toEntity(StudentGroup group,Student student,boolean leader) {
        GroupMember member=new GroupMember();
        member.setStudentGroup(group);member.setStudent(student);member.setLeader(leader);
        return member;
    }
    public static GroupMemberResponse toResponse(GroupMember member) {
        return new GroupMemberResponse(member.getId(),member.getStudentGroup().getId(),StudentMapper.toResponse(member.getStudent()),member.isLeader());
    }
}