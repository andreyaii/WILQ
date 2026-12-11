package cit.appdev.wilq.service.booking;

import cit.appdev.wilq.entity.account.Account;
import cit.appdev.wilq.entity.account.RoleName;
import cit.appdev.wilq.entity.slot.Slot;
import cit.appdev.wilq.repository.account.AccountRepository;
import cit.appdev.wilq.repository.slot.SlotRepository;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SlotScheduleGenerator {
    private static final ZoneId MANILA = ZoneId.of("Asia/Manila");
    private static final int WEEKDAYS_AHEAD = 8;
    private static final List<DailyPeriod> DAILY_SCHEDULE = List.of(
            period("07:30", "08:00"),
            period("08:05", "08:35"),
            period("08:40", "09:10"),
            period("09:15", "09:45"),
            period("09:50", "10:20"),
            period("10:25", "10:55"),
            period("11:00", "11:30"),
            period("11:35", "12:05"),
            period("13:20", "13:50"),
            period("13:55", "14:25"),
            period("14:30", "15:00"),
            period("15:05", "15:35"),
            period("15:40", "16:10"),
            period("16:15", "16:45"),
            period("16:50", "17:20"),
            period("17:25", "17:55"),
            period("18:00", "18:30"),
            period("18:35", "19:05"),
            period("19:10", "19:40"),
            period("19:45", "20:15"),
            period("20:20", "20:50"));

    private final AccountRepository accounts;
    private final SlotRepository slots;

    public SlotScheduleGenerator(AccountRepository accounts, SlotRepository slots) {
        this.accounts = accounts;
        this.slots = slots;
    }

    @Transactional
    public int generateUpcomingSchedules() {
        return generateUpcomingSchedules(LocalDate.now(MANILA));
    }

    int generateUpcomingSchedules(LocalDate today) {
        List<ScheduledPeriod> schedule = upcomingPeriods(today);
        List<LocalDateTime> startTimes = schedule.stream()
                .map(scheduledPeriods -> scheduledPeriods.startTime())
                .toList();
        int createdCount = 0;

        for (UUID instructorId : accounts.findAccountIdsByRoleName(RoleName.INSTRUCTOR)) {
            Account instructor = accounts.lockById(instructorId)
                    .orElseThrow(() -> new IllegalStateException(
                            "Instructor account disappeared during schedule generation: " + instructorId));
            Set<LocalDateTime> existingStartTimes = slots
                    .findByInstructor_IdAndStartTimeIn(instructorId, startTimes)
                    .stream()
                    .map(slot -> slot.getStartTime())
                    .collect(Collectors.toSet());

            List<Slot> missingSlots = new ArrayList<>();
            for (ScheduledPeriod period : schedule) {
                if (existingStartTimes.contains(period.startTime())) {
                    continue;
                }

                Slot slot = new Slot();
                slot.setInstructor(instructor);
                slot.setStartTime(period.startTime());
                slot.setEndTime(period.endTime());
                missingSlots.add(slot);
            }

            if (!missingSlots.isEmpty()) {
                slots.saveAll(missingSlots);
                createdCount += missingSlots.size();
            }
        }

        return createdCount;
    }

    static List<ScheduledPeriod> upcomingPeriods(LocalDate today) {
        List<ScheduledPeriod> schedule = new ArrayList<>();
        LocalDate date = today.plusDays(1);
        int weekdaysGenerated = 0;

        while (weekdaysGenerated < WEEKDAYS_AHEAD) {
            DayOfWeek day = date.getDayOfWeek();
            if (day != DayOfWeek.SATURDAY && day != DayOfWeek.SUNDAY) {
                for (DailyPeriod period : DAILY_SCHEDULE) {
                    schedule.add(new ScheduledPeriod(
                            date.atTime(period.startTime()),
                            date.atTime(period.endTime())));
                }
                weekdaysGenerated++;
            }
            date = date.plusDays(1);
        }

        return schedule;
    }

    private static DailyPeriod period(String start, String end) {
        return new DailyPeriod(LocalTime.parse(start), LocalTime.parse(end));
    }

    record ScheduledPeriod(LocalDateTime startTime, LocalDateTime endTime) {
    }

    private record DailyPeriod(LocalTime startTime, LocalTime endTime) {
    }
}
