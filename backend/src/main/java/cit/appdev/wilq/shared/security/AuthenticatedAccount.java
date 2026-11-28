package cit.appdev.wilq.shared.security;

import java.util.UUID;

import cit.appdev.wilq.account.entity.RoleName;

public record AuthenticatedAccount(UUID id, RoleName role) {
}
