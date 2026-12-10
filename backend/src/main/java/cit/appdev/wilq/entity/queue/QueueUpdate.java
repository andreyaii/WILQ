package cit.appdev.wilq.entity.queue;

import java.time.LocalDateTime;

import cit.appdev.wilq.entity.booking.Booking;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "tbl_queue_update")
@Getter
@Setter
public class QueueUpdate {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "booking_id", nullable = false)

    private Booking booking;
    private LocalDateTime oldExpectedStart;
    private LocalDateTime newExpectedStart;
    private String updateReason;
    private LocalDateTime updatedAt;
}
