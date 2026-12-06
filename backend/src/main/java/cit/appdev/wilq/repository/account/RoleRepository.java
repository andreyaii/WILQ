package cit.appdev.wilq.repository.account;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import cit.appdev.wilq.entity.account.Role;
import cit.appdev.wilq.entity.account.RoleName;

public interface RoleRepository extends JpaRepository<Role, Long> {

    Optional<Role> findByRoleName(RoleName roleName);
}
