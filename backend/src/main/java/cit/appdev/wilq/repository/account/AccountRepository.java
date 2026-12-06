package cit.appdev.wilq.repository.account;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import cit.appdev.wilq.entity.account.Account;
import cit.appdev.wilq.entity.account.RoleName;

@Repository
public interface AccountRepository extends JpaRepository<Account, UUID> {
    @Query("select a.id from Account a where a.role.roleName = :roleName order by a.id")
    List<UUID> findAccountIdsByRoleName(@Param("roleName") RoleName roleName);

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
