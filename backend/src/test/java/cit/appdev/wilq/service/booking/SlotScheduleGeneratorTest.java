package cit.appdev.wilq.service.booking;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import cit.appdev.wilq.entity.account.Account;
import cit.appdev.wilq.entity.account.Role;
import cit.appdev.wilq.entity.account.RoleName;
import cit.appdev.wilq.entity.slot.Slot;
import cit.appdev.wilq.repository.account.AccountRepository;
import cit.appdev.wilq.repository.slot.SlotRepository;
import cit.appdev.wilq.service.booking.SlotScheduleGenerator.ScheduledPeriod;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class SlotScheduleGeneratorTest {
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 4);

    @Mock
    private AccountRepository accounts;

    @Mock
    private SlotRepository slots;

    @InjectMocks
    private SlotScheduleGenerator generator;

    @Test
    void generatesTheExactScheduleForEightFutureWeekdays() {
        List<ScheduledPeriod> schedule = SlotScheduleGenerator.upcomingPeriods(TODAY);
        List<LocalDate> weekdays = schedule.stream()
                .map(period -> period.startTime().toLocalDate())
                .distinct()
                .toList();

        assertEquals(8, weekdays.size());
        assertEquals(
                List.of(
                        LocalDate.of(2026, 12, 7),
                        LocalDate.of(2026, 12, 8),
                        LocalDate.of(2026, 12, 9),
                        LocalDate.of(2026, 12, 10),
                        LocalDate.of(2026, 12, 11),
                        LocalDate.of(2026, 12, 14),
                        LocalDate.of(2026, 12, 15),
                        LocalDate.of(2026, 12, 16)),
                weekdays);
        assertTrue(weekdays.stream().allMatch(date -> date.isAfter(TODAY)
                && date.getDayOfWeek().getValue() < 6));
        assertEquals(21 * weekdays.size(), schedule.size());

        List<ScheduledPeriod> firstDay = schedule.stream()
                .filter(period -> period.startTime().toLocalDate().equals(weekdays.get(0)))
                .toList();
        assertEquals(
                List.of(
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(7, 30),
                                weekdays.get(0).atTime(8, 0)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(8, 5),
                                weekdays.get(0).atTime(8, 35)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(8, 40),
                                weekdays.get(0).atTime(9, 10)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(9, 15),
                                weekdays.get(0).atTime(9, 45)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(9, 50),
                                weekdays.get(0).atTime(10, 20)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(10, 25),
                                weekdays.get(0).atTime(10, 55)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(11, 0),
                                weekdays.get(0).atTime(11, 30)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(11, 35),
                                weekdays.get(0).atTime(12, 5)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(13, 20),
                                weekdays.get(0).atTime(13, 50)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(13, 55),
                                weekdays.get(0).atTime(14, 25)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(14, 30),
                                weekdays.get(0).atTime(15, 0)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(15, 5),
                                weekdays.get(0).atTime(15, 35)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(15, 40),
                                weekdays.get(0).atTime(16, 10)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(16, 15),
                                weekdays.get(0).atTime(16, 45)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(16, 50),
                                weekdays.get(0).atTime(17, 20)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(17, 25),
                                weekdays.get(0).atTime(17, 55)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(18, 0),
                                weekdays.get(0).atTime(18, 30)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(18, 35),
                                weekdays.get(0).atTime(19, 5)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(19, 10),
                                weekdays.get(0).atTime(19, 40)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(19, 45),
                                weekdays.get(0).atTime(20, 15)),
                        new ScheduledPeriod(
                                weekdays.get(0).atTime(20, 20),
                                weekdays.get(0).atTime(20, 50))),
                firstDay);
    }

    @Test
    void insertsOnlyMissingSlotsAndLeavesExistingClosedSlotsUnchanged() {
        UUID instructorId = UUID.randomUUID();
        Account instructor = Account.builder()
                .id(instructorId)
                .role(Role.builder().roleName(RoleName.INSTRUCTOR).build())
                .username("instructor")
                .password("hash")
                .build();
        List<ScheduledPeriod> schedule = SlotScheduleGenerator.upcomingPeriods(TODAY);
        ScheduledPeriod missing = schedule.get(0);
        List<Slot> existing = schedule.subList(1, schedule.size()).stream()
                .map(period -> {
                    Slot slot = new Slot();
                    slot.setInstructor(instructor);
                    slot.setStartTime(period.startTime());
                    slot.setEndTime(period.endTime());
                    slot.setOpen(false);
                    return slot;
                })
                .toList();

        when(accounts.findAccountIdsByRoleName(RoleName.INSTRUCTOR))
                .thenReturn(List.of(instructorId));
        when(accounts.lockById(instructorId)).thenReturn(Optional.of(instructor));
        when(slots.findByInstructor_IdAndStartTimeIn(instructorId, schedule.stream()
                .map(scheduledPeriod -> scheduledPeriod.startTime())
                .toList()))
                .thenReturn(existing);

        assertEquals(1, generator.generateUpcomingSchedules(TODAY));
        verify(slots).saveAll(argThat(savedSlots -> {
            List<Slot> saved = StreamSupport.stream(savedSlots.spliterator(), false).toList();
            return saved.size() == 1
                    && saved.get(0).getInstructor() == instructor
                    && saved.get(0).getStartTime().equals(missing.startTime())
                    && saved.get(0).getEndTime().equals(missing.endTime())
                    && saved.get(0).isOpen();
        }));
        assertFalse(existing.get(0).isOpen());
    }

    @Test
    void doesNotInsertSlotsThatAlreadyExist() {
        UUID instructorId = UUID.randomUUID();
        Account instructor = Account.builder()
                .id(instructorId)
                .role(Role.builder().roleName(RoleName.INSTRUCTOR).build())
                .username("instructor")
                .password("hash")
                .build();
        List<ScheduledPeriod> schedule = SlotScheduleGenerator.upcomingPeriods(TODAY);
        List<Slot> existing = schedule.stream()
                .map(period -> {
                    Slot slot = new Slot();
                    slot.setInstructor(instructor);
                    slot.setStartTime(period.startTime());
                    slot.setEndTime(period.endTime());
                    return slot;
                })
                .toList();

        when(accounts.findAccountIdsByRoleName(RoleName.INSTRUCTOR))
                .thenReturn(List.of(instructorId));
        when(accounts.lockById(instructorId)).thenReturn(Optional.of(instructor));
        when(slots.findByInstructor_IdAndStartTimeIn(instructorId, schedule.stream()
                .map(scheduledPeriod -> scheduledPeriod.startTime())
                .toList()))
                .thenReturn(existing);

        assertEquals(0, generator.generateUpcomingSchedules(TODAY));
        verify(slots, never()).saveAll(anyCollection());
    }
}
