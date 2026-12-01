package cit.appdev.wilq.groupmember.dto.request;
import jakarta.validation.constraints.*;
import lombok.Getter;
@Getter
public class GroupMemberRequest {
    @NotBlank private String studentNumber;
    private boolean leader;
}