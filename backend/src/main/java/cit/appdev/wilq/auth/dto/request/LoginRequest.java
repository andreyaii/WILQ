package cit.appdev.wilq.auth.dto.request;

public record LoginRequest(@jakarta.validation.constraints.NotBlank String username, @jakarta.validation.constraints.NotBlank String password) {
}
