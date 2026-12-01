package cit.appdev.wilq.account.dto.request;
import cit.appdev.wilq.account.entity.RoleName;
import jakarta.validation.constraints.*;
public record StaffAccountRequest(@NotBlank @Size(max=100) String username,
    @NotBlank @Size(min=8,max=72) String password, @NotNull RoleName role) {}