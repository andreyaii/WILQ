package cit.appdev.wilq.dto.request;

public record RegisterRequest(@jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max=100) String username, @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(min=8,max=72) String password) {
}
