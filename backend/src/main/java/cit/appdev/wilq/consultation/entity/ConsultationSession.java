package cit.appdev.wilq.consultation.entity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.*;
@Entity
@Table(name="tbl_consultation_session")
@Getter
@Setter
public class ConsultationSession {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY)
    private Long id;
    private LocalDateTime actualStart;
    private LocalDateTime actualEnd;
    private LocalDateTime pausedAt;
    private long pausedSeconds;
    private boolean paused;
}
