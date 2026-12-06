package cit.appdev.wilq.dto.request.groupmember;
import jakarta.validation.constraints.*;
import lombok.Getter;
@Getter
public class GroupMemberRequest {
    @NotBlank private String studentNumber;
    private boolean leader;
}