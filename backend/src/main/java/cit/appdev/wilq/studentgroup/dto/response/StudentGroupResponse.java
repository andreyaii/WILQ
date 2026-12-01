package cit.appdev.wilq.studentgroup.dto.response;

import java.util.UUID;

public record StudentGroupResponse(
        Long id,
        UUID accountId,
        String groupName,
        String projectType) {
}