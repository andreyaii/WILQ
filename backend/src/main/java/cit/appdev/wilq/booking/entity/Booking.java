package cit.appdev.wilq.booking.entity;
import cit.appdev.wilq.studentgroup.entity.StudentGroup;
import cit.appdev.wilq.slot.entity.Slot;
import cit.appdev.wilq.consultation.entity.ConsultationSession;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.*;
@Entity
@Table(name="tbl_booking")
@Getter
@Setter
public class Booking {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch=FetchType.LAZY, optional=false) @JoinColumn(name="group_id",nullable=false)
    private StudentGroup studentGroup;
    @ManyToOne(fetch=FetchType.LAZY, optional=false) @JoinColumn(name="status_id",nullable=false)
    private BookingStatus status;
    @ManyToOne(fetch=FetchType.LAZY, optional=false) @JoinColumn(name="slot_id",nullable=false)
    private Slot slot;
    @OneToOne(fetch=FetchType.LAZY) @JoinColumn(name="consultation_id",unique=true)
    private ConsultationSession consultation;
    @Column(unique=true) private String reference;
    @Column(nullable=false) private String purpose;
    @Column(length=2000) private String notes;
    @Column(nullable=false) private LocalDateTime submittedAt;
    @Column(nullable=false) private LocalDateTime expectedStartTime;
    private Integer queueOrder;
    private boolean deleted;
    private LocalDateTime deletedAt;
    private String deletionReason;
    private LocalDate endDate;
}
