package cit.appdev.wilq.repository.queue;
import cit.appdev.wilq.entity.queue.QueueUpdate;

import java.util.*;

import org.springframework.data.jpa.repository.*;
import org.springframework.stereotype.Repository;
@Repository
public interface QueueUpdateRepository extends JpaRepository<QueueUpdate,Long> {
    List<QueueUpdate> findByBooking_IdOrderByUpdatedAtDesc(Long id);
    void deleteByBooking_Id(Long id);
}
