package cit.appdev.wilq.studentgroup.dto.response;
import cit.appdev.wilq.groupmember.dto.response.GroupMemberResponse;
import java.util.*;
public record StudentGroupResponse(Long id,UUID accountId,String groupName,String projectType,String groupCode,String program,String section,String email,String contactNumber,String representative,List<GroupMemberResponse> members) {}