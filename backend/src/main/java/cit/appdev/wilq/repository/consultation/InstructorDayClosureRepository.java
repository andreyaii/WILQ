package cit.appdev.wilq.repository.consultation;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import cit.appdev.wilq.entity.consultation.InstructorDayClosure;

public interface InstructorDayClosureRepository extends JpaRepository<InstructorDayClosure, Long> {
    boolean existsByInstructor_IdAndConsultationDate(UUID instructorId, LocalDate consultationDate);

    List<InstructorDayClosure> findByConsultationDate(LocalDate consultationDate);
}
