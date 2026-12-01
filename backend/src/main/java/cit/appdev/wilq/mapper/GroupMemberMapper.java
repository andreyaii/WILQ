package cit.appdev.wilq.mapper;
import cit.appdev.wilq.entity.*;
import cit.appdev.wilq.dto.response.GroupMemberResponse;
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