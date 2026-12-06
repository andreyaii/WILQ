
package cit.appdev.wilq.dto.request.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;

@Getter
public class RegisterRequest {

    @NotBlank
    @Size(max = 100)
    private String username;

    @NotBlank
    @Size(min = 8, max = 72)
    private String password;

    @NotBlank
    @Size(max = 150)
    private String groupName;

    @NotBlank
    @Size(max = 100)
    private String projectType;

    @Email
    @Size(max = 255)
    private String email;

    @Size(max = 100)
    private String program;

    @Size(max = 100)
    private String section;
}
