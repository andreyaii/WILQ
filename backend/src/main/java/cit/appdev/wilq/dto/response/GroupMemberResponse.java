package cit.appdev.wilq.dto.response;

public record GroupMemberResponse(Long id, Long groupId, StudentResponse student, boolean leader) {
}