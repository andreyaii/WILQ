package cit.appdev.wilq.mapper;

import cit.appdev.wilq.entity.account.Account;
import cit.appdev.wilq.entity.groupmember.GroupMember;
import cit.appdev.wilq.entity.studentgroup.StudentGroup;
import cit.appdev.wilq.dto.request.studentgroup.StudentGroupRequest;
import cit.appdev.wilq.dto.response.StudentGroupResponse;
import java.util.List;

public class StudentGroupMapper {
    public static StudentGroup toEntity(StudentGroupRequest request, Account account) {
        StudentGroup group = new StudentGroup();
        group.setAccount(account);
        return updateEntity(group, request);
    }

    public static StudentGroup updateEntity(StudentGroup group, StudentGroupRequest request) {
        group.setGroupName(request.getGroupName());
        group.setProjectType(request.getProjectType());
        group.setProgram(request.getProgram());
        group.setSection(request.getSection());
        group.setEmail(request.getEmail());
        group.setContactNumber(request.getContactNumber());
        group.setRepresentative(request.getRepresentative());
        return group;
    }

    public static StudentGroupResponse toResponse(StudentGroup group, List<GroupMember> members) {
        String leader = group.getRepresentative();
        if (leader == null || leader.isBlank()) {
            leader = members.stream().filter(member -> member.isLeader())
                    .map(m -> m.getStudent().getFirstName() + " " + m.getStudent().getLastName()).findFirst()
                    .orElse("");
        }
        return new StudentGroupResponse(group.getId(), group.getAccount().getId(), group.getGroupName(),
                group.getProjectType(), "WILQ-G" + group.getId(), group.getProgram(), group.getSection(),
                group.getEmail(), group.getContactNumber(), leader,
                members.stream().map(GroupMemberMapper::toResponse).toList());
    }
}