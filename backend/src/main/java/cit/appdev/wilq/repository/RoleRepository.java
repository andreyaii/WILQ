package cit.appdev.wilq.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import cit.appdev.wilq.entity.Role;
import cit.appdev.wilq.entity.RoleName;

public interface RoleRepository extends JpaRepository<Role, Long> {

    Optional<Role> findByRoleName(RoleName roleName);
}
