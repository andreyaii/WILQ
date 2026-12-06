package cit.appdev.wilq.entity.booking;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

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
