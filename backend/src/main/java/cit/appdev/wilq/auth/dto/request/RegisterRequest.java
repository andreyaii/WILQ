package cit.appdev.wilq.auth.dto.request;
import jakarta.validation.constraints.*;

public record RegisterRequest(@NotBlank @Size(max = 100) String username,
                              @NotBlank @Size(min = 8, max = 72) String password, @Size(max = 150) String groupName,
                              @Size(max = 100) String projectType, @Email String email, @Size(max = 100) String program,
                              @Size(max = 100) String section) {
}