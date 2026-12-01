
package cit.appdev.wilq.studentgroup.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import cit.appdev.wilq.studentgroup.entity.Student;

@Repository
public interface StudentRepository extends JpaRepository<Student, String> {

    // Find student by email
    Optional<Student> findByEmail(String email);
}
