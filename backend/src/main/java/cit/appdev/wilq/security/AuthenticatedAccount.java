package cit.appdev.wilq.security;

import java.util.UUID;

import cit.appdev.wilq.account.entity.RoleName;

public record AuthenticatedAccount(UUID id, RoleName role) {
}
