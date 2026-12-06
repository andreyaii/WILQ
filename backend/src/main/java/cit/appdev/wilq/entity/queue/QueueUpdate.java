package cit.appdev.wilq.entity.queue;
import cit.appdev.wilq.entity.booking.Booking;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.*;
@Entity
@Table(name="tbl_queue_update")
@Getter
@Setter
public class QueueUpdate {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch=FetchType.LAZY, optional=false)
    @JoinColumn(name="booking_id",nullable=false)

    private Booking booking;
    private LocalDateTime oldExpectedStart;
    private LocalDateTime newExpectedStart;
    private String updateReason;
    private LocalDateTime updatedAt;
}
