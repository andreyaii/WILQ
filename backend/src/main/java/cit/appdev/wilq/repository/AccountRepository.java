package cit.appdev.wilq.repository;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import cit.appdev.wilq.entity.Account;

@Repository
public interface AccountRepository extends JpaRepository<Account, UUID> {
    // Login lookup by username
    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = "role")
    Optional<Account> findByUsername(String username);
}
