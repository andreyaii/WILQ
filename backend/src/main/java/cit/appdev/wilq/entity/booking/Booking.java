package cit.appdev.wilq.entity.booking;

import cit.appdev.wilq.entity.studentgroup.StudentGroup;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import cit.appdev.wilq.entity.slot.Slot;

import java.time.LocalDate;
import java.time.LocalDateTime;

import cit.appdev.wilq.entity.consultation.ConsultationSession;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "tbl_booking")
@Getter
@Setter
public class Booking {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "group_id", nullable = false)
    private StudentGroup studentGroup;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "status_id", nullable = false)
    private BookingStatus status;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "slot_id", nullable = false)
    private Slot slot;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "consultation_id", unique = true)
    private ConsultationSession consultation;

    @Column(unique = true)
    private String reference;

    @Column(nullable = false)
    private String purpose;

    @Column(length = 2000)
    private String notes;

    @Column(nullable = false)
    private LocalDateTime submittedAt;

    @Column(name = "cancelled_at", nullable = true)
    private LocalDateTime cancelledAt;

    @Column(name = "no_show_at", nullable = true)
    private LocalDateTime noShowAt;

    @Column(nullable = false)
    private LocalDateTime expectedStartTime;

    private Integer queueOrder;

    private boolean deleted;

    private LocalDateTime deletedAt;

    private String deletionReason;

    private LocalDate endDate;

    @Column(nullable = false)
    private boolean reservesSlot;

    private boolean movedForward;

    private boolean carryForward;

    private LocalDate carryForwardDate;
}
