package cit.appdev.wilq.studentgroup.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.Getter;

@Getter
public class GroupMemberRequest {

    @NotNull(message = "Group ID is required")
    @Positive(message = "Group ID must be positive")
    private Long groupId;

    @NotBlank(message = "Student number is required")
    private String studentNumber;

    @NotNull(message = "Leader designation is required")
    private Boolean leader;
}