package cit.appdev.wilq.studentgroup.dto.response;

public record GroupMemberResponse(
        Long id,
        Long groupId,
        String studentNumber,
        String firstName,
        String lastName,
        String email,
        boolean leader) {
}