
package cit.appdev.wilq.studentgroup.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import cit.appdev.wilq.studentgroup.entity.GroupMember;

@Repository
public interface GroupMemberRepository extends JpaRepository<GroupMember, Long> {

    // Find all members of a student group
    List<GroupMember> findByStudentGroup_Id(Long groupId);

    // Find membership by student number
    Optional<GroupMember> findByStudent_StudentNumber(String studentNumber);

    // Check if a student already belongs to a group
    boolean existsByStudent_StudentNumber(String studentNumber);

    // Find the leader of a student group
    Optional<GroupMember> findByStudentGroup_IdAndIsLeaderTrue(Long groupId);
}
