
package cit.appdev.wilq.repository.studentgroup;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import cit.appdev.wilq.entity.studentgroup.StudentGroup;

@Repository
public interface StudentGroupRepository extends JpaRepository<StudentGroup, Long> {

    // Find student group by account ID
    Optional<StudentGroup> findByAccount_Id(UUID accountId);
}
