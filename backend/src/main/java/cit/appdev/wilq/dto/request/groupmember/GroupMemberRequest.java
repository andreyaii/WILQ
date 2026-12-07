package cit.appdev.wilq.dto.request.groupmember;
import cit.appdev.wilq.dto.request.student.StudentRequest;
import lombok.Getter;
@Getter
public class GroupMemberRequest extends StudentRequest {
    private boolean leader;
}