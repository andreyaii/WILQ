package cit.appdev.wilq.account.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import cit.appdev.wilq.account.entity.Role;
import cit.appdev.wilq.account.entity.RoleName;

public interface RoleRepository extends JpaRepository<Role, Long> {

    Optional<Role> findByRoleName(RoleName roleName);
}
