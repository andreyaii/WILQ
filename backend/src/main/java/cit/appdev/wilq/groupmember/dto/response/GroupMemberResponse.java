package cit.appdev.wilq.groupmember.dto.response;
public record GroupMemberResponse(Long id,Long groupId,StudentResponse student,boolean leader) {}