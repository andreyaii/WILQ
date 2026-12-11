package cit.appdev.wilq.service.booking;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class SlotScheduleGenerationTask {
    private static final Logger logger = LoggerFactory.getLogger(SlotScheduleGenerationTask.class);

    private final SlotScheduleGenerator generator;
    private final BookingService bookings;

    public SlotScheduleGenerationTask(SlotScheduleGenerator generator, BookingService bookings) {
        this.generator = generator;
        this.bookings = bookings;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void generateAtStartup() {
        generate();
    }

    @Scheduled(cron = "0 0 0 * * *", zone = "Asia/Manila")
    public void generateDaily() {
        generate();
    }

    private void generate() {
        int createdCount = generator.generateUpcomingSchedules();
        bookings.assignCarryForwardToAvailableSlots();
        logger.info("Generated {} consultation slots for the upcoming weekdays", createdCount);
    }
}
