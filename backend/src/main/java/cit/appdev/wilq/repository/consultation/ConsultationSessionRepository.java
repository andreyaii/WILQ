package cit.appdev.wilq.repository.consultation;
import cit.appdev.wilq.entity.consultation.ConsultationSession;
import org.springframework.data.jpa.repository.*;
import org.springframework.stereotype.Repository;
// Provides standard CRUD operations for consultation sessions
@Repository
public interface ConsultationSessionRepository extends JpaRepository<ConsultationSession,Long> {

}
