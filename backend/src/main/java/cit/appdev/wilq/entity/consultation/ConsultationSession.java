package cit.appdev.wilq.entity.consultation;

import java.time.LocalDateTime;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "tbl_consultation_session")
@Getter
@Setter
public class ConsultationSession {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private LocalDateTime actualStart;
    private LocalDateTime actualEnd;
    private LocalDateTime pausedAt;
    private long pausedSeconds;
    private boolean paused;
}
