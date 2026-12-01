package cit.appdev.wilq.security;

import java.util.UUID;

import cit.appdev.wilq.entity.RoleName;

public record AuthenticatedAccount(UUID id, RoleName role) {
}
