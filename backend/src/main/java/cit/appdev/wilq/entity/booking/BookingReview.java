package cit.appdev.wilq.entity.booking;
import cit.appdev.wilq.entity.account.Account;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.*;
@Entity
@Table(name="tbl_booking_review")
@Getter
@Setter
public class BookingReview {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch=FetchType.LAZY, optional=false) @JoinColumn(name="booking_id",nullable=false)
    private Booking booking;
    @ManyToOne(fetch=FetchType.LAZY, optional=false) @JoinColumn(name="reviewed_by",nullable=false)
    private Account reviewedBy;
    private String reviewResult;
    private String remarks;
    private LocalDateTime reviewedAt;
}
