package cit.appdev.wilq.entity.consultation;

import java.time.LocalDate;
import java.time.LocalDateTime;

import cit.appdev.wilq.entity.account.Account;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(
        name = "tbl_instructor_day_closure",
        uniqueConstraints = @UniqueConstraint(columnNames = { "instructor_id", "consultation_date" }))
@Getter
@Setter
public class InstructorDayClosure {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "instructor_id", nullable = false)
    private Account instructor;

    @Column(name = "consultation_date", nullable = false)
    private LocalDate consultationDate;

    @Column(nullable = false)
    private LocalDateTime endedAt;
}
