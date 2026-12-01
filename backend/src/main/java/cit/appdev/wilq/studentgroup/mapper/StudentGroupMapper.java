
package cit.appdev.wilq.studentgroup.mapper;

import cit.appdev.wilq.account.entity.Account;
import cit.appdev.wilq.studentgroup.dto.request.StudentGroupRequest;
import cit.appdev.wilq.studentgroup.dto.response.StudentGroupResponse;
import cit.appdev.wilq.studentgroup.entity.StudentGroup;

public class StudentGroupMapper {

    public static StudentGroup toEntity(
            StudentGroupRequest request, Account account) {

        StudentGroup studentGroup = new StudentGroup();

        studentGroup.setAccount(account);
        studentGroup.setGroupName(request.getGroupName());
        studentGroup.setProjectType(request.getProjectType());

        return studentGroup;
    }

    public static StudentGroupResponse toResponse(
            StudentGroup studentGroup) {

        return new StudentGroupResponse(
                studentGroup.getId(),
                studentGroup.getAccount().getId(),
                studentGroup.getGroupName(),
                studentGroup.getProjectType());
    }

    public static StudentGroup updateEntity(
            StudentGroup studentGroup, StudentGroupRequest request) {

        studentGroup.setGroupName(request.getGroupName());
        studentGroup.setProjectType(request.getProjectType());

        return studentGroup;
    }
}
