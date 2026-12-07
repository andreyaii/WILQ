package cit.appdev.wilq.dto.response;

import java.util.*;

public record StudentGroupResponse(Long id, UUID accountId, String groupName, String projectType, String groupCode,
                                   String program, String section, String email, String contactNumber,
                                   String representative, List<GroupMemberResponse> members) {
}