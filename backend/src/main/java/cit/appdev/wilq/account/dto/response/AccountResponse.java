package cit.appdev.wilq.account.dto.response;
import java.util.UUID;
import cit.appdev.wilq.account.entity.RoleName;

public record AccountResponse(
        UUID id,
        String username,
        RoleName role
) {}