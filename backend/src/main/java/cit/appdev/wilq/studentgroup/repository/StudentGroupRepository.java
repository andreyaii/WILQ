
package cit.appdev.wilq.studentgroup.repository;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import cit.appdev.wilq.studentgroup.entity.StudentGroup;

@Repository
public interface StudentGroupRepository extends JpaRepository<StudentGroup, Long> {

    // Find student group by account ID
    Optional<StudentGroup> findByAccount_Id(UUID accountId);
}
