
package cit.appdev.wilq.repository.student;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import cit.appdev.wilq.entity.student.Student;

@Repository
public interface StudentRepository extends JpaRepository<Student, String> {

    // Find student by email
    Optional<Student> findByEmail(String email);

    Optional<Student> findByEmailIgnoreCase(String email);
}
