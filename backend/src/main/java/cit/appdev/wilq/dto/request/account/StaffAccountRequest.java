package cit.appdev.wilq.dto.request.account;

import cit.appdev.wilq.entity.account.RoleName;
import jakarta.validation.constraints.*;

public record StaffAccountRequest(@NotBlank @Size(max = 100) String username,
                                  @NotBlank @Size(min = 8, max = 64) String password,
                                  @NotNull RoleName role) {}