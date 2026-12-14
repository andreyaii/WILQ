package cit.appdev.wilq.dto.request.account;

import com.fasterxml.jackson.annotation.JsonAnySetter;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record StaffProfileRequest(
        @NotBlank(message = "Enter username.")
        @Size(max = 100, message = "Use 100 characters or fewer.") String username,
        @Email(message = "Enter a valid institutional email address.")
        @Size(max = 255, message = "Use 255 characters or fewer.") String email) {

    public StaffProfileRequest {
        username = username == null ? null : username.strip();
        email = email == null || email.isBlank() ? null : email.strip();
    }

    @JsonAnySetter
    public void rejectUnknownField(String name, Object value) {
        throw new IllegalArgumentException("Unsupported account field");
    }
}
