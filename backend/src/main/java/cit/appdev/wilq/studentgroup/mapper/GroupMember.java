
package cit.appdev.wilq.studentgroup.mapper;

import cit.appdev.wilq.studentgroup.dto.request.GroupMemberRequest;
import cit.appdev.wilq.studentgroup.dto.response.GroupMemberResponse;
import cit.appdev.wilq.studentgroup.entity.GroupMember;
import cit.appdev.wilq.studentgroup.entity.Student;
import cit.appdev.wilq.studentgroup.entity.StudentGroup;

public class GroupMemberMapper {

    public static GroupMember toEntity(
            GroupMemberRequest request,
            StudentGroup studentGroup,
            Student student) {

        GroupMember groupMember = new GroupMember();

        groupMember.setStudentGroup(studentGroup);
        groupMember.setStudent(student);
        groupMember.setLeader(request.getLeader());

        return groupMember;
    }

    public static GroupMemberResponse toResponse(
            GroupMember groupMember) {

        return new GroupMemberResponse(
                groupMember.getId(),
                groupMember.getStudentGroup().getId(),
                groupMember.getStudent().getStudentNumber(),
                groupMember.getStudent().getFirstName(),
                groupMember.getStudent().getLastName(),
                groupMember.getStudent().getEmail(),
                groupMember.isLeader());
    }
}
