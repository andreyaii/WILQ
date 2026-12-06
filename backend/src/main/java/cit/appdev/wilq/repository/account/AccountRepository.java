package cit.appdev.wilq.repository.account;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.stereotype.Repository;

import cit.appdev.wilq.entity.account.Account;

@Repository
public interface AccountRepository extends JpaRepository<Account, UUID> {
    @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select a from Account a where a.id=:id")
    Optional<Account> lockById(@org.springframework.data.repository.query.Param("id") UUID id);

    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = "role")
    @org.springframework.data.jpa.repository.Query("select a from Account a where a.id = :id")
    Optional<Account> findWithRoleById(@org.springframework.data.repository.query.Param("id") UUID id);

    // Login lookup by username
    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = "role")
    Optional<Account> findByUsername(String username);
}
