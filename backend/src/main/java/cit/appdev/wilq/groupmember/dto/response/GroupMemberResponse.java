package cit.appdev.wilq.groupmember.dto.response;
import cit.appdev.wilq.student.dto.response.StudentResponse;
public record GroupMemberResponse(Long id,Long groupId,StudentResponse student,boolean leader) {}