package cit.appdev.wilq.dto.request.studentgroup;

import cit.appdev.wilq.dto.request.student.StudentRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;

@Getter
public class StudentGroupRequest {
    @NotBlank
    @Size(max = 150)
    private String groupName;
    @NotBlank
    @Size(max = 100)
    private String projectType;
    @Size(max = 100)
    private String program;
    @Size(max = 100)
    private String section;
    @Email
    @Size(max = 255)
    private String email;
    @Size(max = 30)
    private String contactNumber;
    @Size(max = 100)
    private String representative;
    @NotNull
    @Valid
    private StudentRequest leader;
}