package cit.appdev.wilq.studentgroup.dto.request;

import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;

@Getter
public class StudentGroupRequest {

    @NotNull(message = "Account ID is required")
    private UUID accountId;

    @NotBlank(message = "Group name is required")
    private String groupName;

    @NotBlank(message = "Project type is required")
    private String projectType;
}