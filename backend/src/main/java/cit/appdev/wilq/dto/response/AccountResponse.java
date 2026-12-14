package cit.appdev.wilq.dto.response;

import java.util.UUID;
import cit.appdev.wilq.entity.account.RoleName;

public record AccountResponse(UUID id, String username, RoleName role, String email) {}
