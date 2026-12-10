package cit.appdev.wilq.repository.queue;

import cit.appdev.wilq.entity.queue.QueueUpdate;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface QueueUpdateRepository extends JpaRepository<QueueUpdate, Long> {
    // Find a booking's queue updates, newest update first
    List<QueueUpdate> findByBooking_IdOrderByUpdatedAtDesc(Long id);

    // Delete all queue updates associated with a booking
    void deleteByBooking_Id(Long id);
}
