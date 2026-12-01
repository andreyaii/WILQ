package cit.appdev.wilq.booking.entity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.*;
@Entity
@Table(name="tbl_booking_status")
@Getter
@Setter
public class BookingStatus {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY)
    private Long id;
    @Column(nullable=false,unique=true)
    private String statusName;
}
