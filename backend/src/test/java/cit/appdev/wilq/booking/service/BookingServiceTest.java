package cit.appdev.wilq.booking.service;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import cit.appdev.wilq.entity.account.Account;
import cit.appdev.wilq.entity.booking.Booking;
import cit.appdev.wilq.entity.booking.BookingReview;
import cit.appdev.wilq.entity.booking.BookingStatus;
import cit.appdev.wilq.entity.consultation.ConsultationSession;
import cit.appdev.wilq.entity.slot.Slot;
import cit.appdev.wilq.entity.studentgroup.StudentGroup;
import cit.appdev.wilq.repository.account.AccountRepository;
import cit.appdev.wilq.repository.booking.BookingRepository;
import cit.appdev.wilq.repository.booking.BookingReviewRepository;
import cit.appdev.wilq.repository.booking.BookingStatusRepository;
import cit.appdev.wilq.repository.consultation.InstructorDayClosureRepository;
import cit.appdev.wilq.repository.queue.QueueUpdateRepository;
import cit.appdev.wilq.repository.slot.SlotRepository;
import cit.appdev.wilq.repository.groupmember.GroupMemberRepository;
import cit.appdev.wilq.repository.studentgroup.StudentGroupRepository;
import cit.appdev.wilq.service.notification.StudentNotificationService;
import cit.appdev.wilq.service.booking.BookingService;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class BookingServiceTest {
    @Mock
    private AccountRepository accounts;

    @Mock
    private BookingRepository bookings;

    @Mock
    private SlotRepository slots;

    @Mock
    private InstructorDayClosureRepository dayClosures;

    @Mock
    private BookingReviewRepository reviews;

    @Mock
    private BookingStatusRepository statuses;

    @Mock
    private StudentGroupRepository groups;

    @Mock
    private QueueUpdateRepository updates;

    @Mock
    private GroupMemberRepository groupMembers;

    @Mock
    private StudentNotificationService notifications;

    @InjectMocks
    private BookingService service;

    @Test
    void rejectedReviewsDoNotReserveSlots() {
        assertFalse(BookingService.reservesSlot("Approved", "INVALID", false));
        assertFalse(BookingService.reservesSlot("Approved", "FAKE", false));
        assertFalse(BookingService.reservesSlot("Approved", "DUPLICATE", false));
    }

    @Test
    void pendingAndValidBookingsStillReserveSlots() {
        assertTrue(BookingService.reservesSlot("Approved", null, false));
        assertTrue(BookingService.reservesSlot("Approved", "VALID", false));
        assertTrue(BookingService.reservesSlot("Ongoing", null, false));
    }

    @Test
    void completedAndDeletedBookingsDoNotReserveSlots() {
        assertFalse(BookingService.reservesSlot("Completed", "VALID", false));
        assertFalse(BookingService.reservesSlot("Approved", "VALID", true));
        assertFalse(BookingService.reservesSlot("No Show", "VALID", false));
    }

    @Test
    void verificationKeepsPendingReviewDistinctFromOperationalApproval() {
        Booking booking = verificationBooking("Approved", false);
        when(bookings.findByReference(booking.getReference())).thenReturn(Optional.of(booking));
        when(reviews.findByBooking_IdOrderByReviewedAtDesc(booking.getId())).thenReturn(List.of());

        var pending = service.verifyForNas(booking.getReference());

        assertEquals(booking.getReference(), pending.reference());
        assertEquals("WILQ Group", pending.groupName());
        assertEquals("WILQ-G7", pending.groupCode());
        assertEquals(booking.getExpectedStartTime(), pending.consultationStart());
        assertEquals(
                booking.getExpectedStartTime().plusMinutes(30),
                pending.consultationEnd());
        assertEquals("Consultation", pending.bookingType());
        assertEquals("instructor", pending.instructor());
        assertEquals("Approved", pending.operationalStatus());
        assertEquals("Pending review", pending.bookingStatus());
        assertEquals("Pending review", pending.reviewStatus());

        BookingReview review = new BookingReview();
        review.setReviewResult("VALID");
        when(reviews.findByBooking_IdOrderByReviewedAtDesc(booking.getId())).thenReturn(List.of(review));

        var approved = service.verifyForNas(booking.getReference());

        assertEquals("Approved", approved.bookingStatus());
        assertEquals("Valid", approved.reviewStatus());
    }

    @Test
    void verificationReturnsCurrentTerminalBookingStates() {
        for (String status : List.of("Cancelled", "Completed", "No Show")) {
            Booking booking = verificationBooking(status, false);
            when(bookings.findByReference(booking.getReference())).thenReturn(Optional.of(booking));
            when(reviews.findByBooking_IdOrderByReviewedAtDesc(booking.getId())).thenReturn(List.of());

            var response = service.verifyForNas(booking.getReference());

            assertEquals(status, response.bookingStatus());
            assertEquals(status, response.operationalStatus());
        }
    }

    @Test
    void completedVerificationUsesPersistedConsultationTimes() {
        Booking booking = verificationBooking("Completed", false);
        ConsultationSession session = new ConsultationSession();
        session.setActualStart(LocalDateTime.of(2026, 12, 2, 9, 5));
        session.setActualEnd(LocalDateTime.of(2026, 12, 2, 9, 42));
        booking.setConsultation(session);
        when(bookings.findByReference(booking.getReference())).thenReturn(Optional.of(booking));
        when(reviews.findByBooking_IdOrderByReviewedAtDesc(booking.getId())).thenReturn(List.of());

        var response = service.verifyForNas(booking.getReference());

        assertEquals(session.getActualStart(), response.consultationStart());
        assertEquals(session.getActualEnd(), response.consultationEnd());
    }

    @Test
    void verificationDoesNotResolveDeletedOrAnotherInstructorsBooking() {
        Booking deletedBooking = verificationBooking("Cancelled", true);
        when(bookings.findByReference(deletedBooking.getReference())).thenReturn(Optional.of(deletedBooking));

        ResponseStatusException deletedError = assertThrows(
                ResponseStatusException.class,
                () -> service.verifyForNas(deletedBooking.getReference()));
        assertEquals(HttpStatus.NOT_FOUND, deletedError.getStatusCode());

        when(bookings.findByReference("WILQ-Gone")).thenReturn(Optional.empty());
        ResponseStatusException missingError = assertThrows(
                ResponseStatusException.class,
                () -> service.verifyForNas("WILQ-Gone"));
        assertEquals(HttpStatus.NOT_FOUND, missingError.getStatusCode());
        assertEquals("Booking record not found.", missingError.getReason());

        Booking booking = verificationBooking("Cancelled", false);
        when(bookings.findByReference(booking.getReference())).thenReturn(Optional.of(booking));

        var owned = service.verifyForInstructor(
                booking.getSlot().getInstructor().getId(),
                booking.getReference());
        assertEquals(booking.getReference(), owned.reference());

        ResponseStatusException ownershipError = assertThrows(
                ResponseStatusException.class,
                () -> service.verifyForInstructor(UUID.randomUUID(), booking.getReference()));
        assertEquals(HttpStatus.NOT_FOUND, ownershipError.getStatusCode());
    }

    @Test
    void pendingWaitingAndInvalidBookingsCanBeCancelled() {
        assertTrue(BookingService.canBeCancelled("Pending"));
        assertTrue(BookingService.canBeCancelled("Approved"));
        assertTrue(BookingService.canBeCancelled("Rejected"));
    }

    @Test
    void startedOrCompletedBookingsCannotBeCancelled() {
        assertFalse(BookingService.canBeCancelled("Ongoing"));
        assertFalse(BookingService.canBeCancelled("Paused"));
        assertFalse(BookingService.canBeCancelled("Completed"));
    }

    @Test
    void cancellingAPendingBookingPersistsTimestampWithoutApprovalHistory() {
        UUID accountId = UUID.randomUUID();
        UUID instructorId = UUID.randomUUID();
        Booking booking = lifecycleBooking("Pending", instructorId);
        BookingStatus cancelled = new BookingStatus();
        cancelled.setStatusName("Cancelled");
        when(groups.findByAccount_Id(accountId)).thenReturn(Optional.of(booking.getStudentGroup()));
        when(bookings.lockById(booking.getId())).thenReturn(Optional.of(booking));
        when(bookings.findBySlot_Instructor_IdOrderBySlot_StartTimeAsc(instructorId))
                .thenReturn(List.of(booking));
        when(statuses.findByStatusName("Cancelled")).thenReturn(Optional.of(cancelled));
        when(reviews.findByBooking_IdOrderByReviewedAtDesc(booking.getId())).thenReturn(List.of());

        var response = service.cancel(accountId, booking.getId());

        assertEquals("Cancelled", response.status());
        assertTrue(response.cancelledAt() != null);
        assertTrue(response.reviewHistory().isEmpty());
        assertEquals(booking.getCancelledAt(), response.cancelledAt());

        LocalDateTime cancelledAt = booking.getCancelledAt();
        ResponseStatusException repeatedRequest = assertThrows(
                ResponseStatusException.class,
                () -> service.cancel(accountId, booking.getId()));
        assertEquals(HttpStatus.CONFLICT, repeatedRequest.getStatusCode());
        assertEquals(cancelledAt, booking.getCancelledAt());
    }

    @Test
    void markingNoShowPersistsTimestampAndDoesNotOverwriteIt() {
        UUID instructorId = UUID.randomUUID();
        Booking booking = lifecycleBooking("Approved", instructorId);
        booking.setExpectedStartTime(LocalDate.now(ZoneId.of("Asia/Manila")).atStartOfDay());
        BookingStatus noShow = new BookingStatus();
        noShow.setStatusName("No Show");
        BookingReview validReview = new BookingReview();
        validReview.setReviewResult("VALID");
        validReview.setReviewedAt(LocalDateTime.now(ZoneId.of("Asia/Manila")).minusDays(1));
        when(accounts.lockById(instructorId)).thenReturn(Optional.of(booking.getSlot().getInstructor()));
        when(bookings.lockById(booking.getId())).thenReturn(Optional.of(booking));
        when(bookings.findBySlot_Instructor_IdOrderBySlot_StartTimeAsc(instructorId))
                .thenReturn(List.of(booking));
        when(dayClosures.existsByInstructor_IdAndConsultationDate(
                instructorId, LocalDate.now(ZoneId.of("Asia/Manila")))).thenReturn(false);
        when(statuses.findByStatusName("No Show")).thenReturn(Optional.of(noShow));
        when(reviews.findByBooking_IdOrderByReviewedAtDesc(booking.getId()))
                .thenReturn(List.of(validReview));

        var response = service.transition(instructorId, booking.getId(), "no-show");

        assertEquals("No Show", response.status());
        assertTrue(response.noShowAt() != null);
        assertEquals(booking.getNoShowAt(), response.noShowAt());
        assertEquals(1, response.reviewHistory().size());

        LocalDateTime noShowAt = booking.getNoShowAt();
        ResponseStatusException repeatedRequest = assertThrows(
                ResponseStatusException.class,
                () -> service.transition(instructorId, booking.getId(), "no-show"));
        assertEquals(HttpStatus.CONFLICT, repeatedRequest.getStatusCode());
        assertEquals(noShowAt, booking.getNoShowAt());
    }

    @Test
    void endForTodayLeavesGroupsPendingWithoutClaimingTheyWereRescheduled() {
        UUID instructorId = UUID.randomUUID();
        Account instructor = Account.builder()
                .id(instructorId)
                .username("instructor")
                .password("hash")
                .build();
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Manila"));
        LocalDateTime now = LocalDateTime.now(ZoneId.of("Asia/Manila"));

        StudentGroup group = new StudentGroup();
        group.setId(7L);
        group.setGroupName("WILQ Group");
        group.setProgram("CS");
        group.setSection("3A");
        group.setEmail("group@example.com");
        group.setRepresentative("Representative");

        Slot slot = new Slot();
        slot.setId(12L);
        slot.setInstructor(instructor);
        slot.setStartTime(today.atTime(8, 0));
        slot.setEndTime(today.atTime(8, 30));

        BookingStatus approved = new BookingStatus();
        approved.setStatusName("Approved");
        Booking booking = new Booking();
        booking.setId(5L);
        booking.setStudentGroup(group);
        booking.setSlot(slot);
        booking.setStatus(approved);
        booking.setPurpose("Consultation");
        booking.setReference("WILQ-5");
        booking.setSubmittedAt(now.minusDays(1));
        booking.setExpectedStartTime(slot.getStartTime());
        booking.setReservesSlot(true);

        BookingReview review = new BookingReview();
        review.setReviewResult("VALID");

        when(accounts.lockById(instructorId)).thenReturn(Optional.of(instructor));
        when(dayClosures.existsByInstructor_IdAndConsultationDate(instructorId, today)).thenReturn(false);
        when(bookings.findBySlot_Instructor_IdOrderBySlot_StartTimeAsc(instructorId))
                .thenReturn(List.of(booking));
        when(bookings.lockById(5L)).thenReturn(Optional.of(booking));
        when(reviews.findByBooking_IdOrderByReviewedAtDesc(5L)).thenReturn(List.of(review));
        when(slots.findByInstructor_IdOrderByStartTimeAsc(instructorId)).thenReturn(List.of());

        var result = service.endForToday(instructorId, List.of(5L));

        assertEquals(0, result.assigned());
        assertEquals(1, result.pending());
        assertEquals(0, result.failed());
        assertTrue(result.ended());
        assertTrue(booking.isCarryForward());
        assertTrue(booking.isMovedForward());
        assertFalse(booking.isReservesSlot());
        verify(dayClosures).save(org.mockito.ArgumentMatchers.any());
        verify(notifications, never()).create(
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.anyString(),
                org.mockito.ArgumentMatchers.anyString());
    }

    private Booking verificationBooking(String statusName, boolean deleted) {
        UUID instructorId = UUID.randomUUID();
        Account instructor = Account.builder()
                .id(instructorId)
                .username("instructor")
                .password("hash")
                .build();

        StudentGroup group = new StudentGroup();
        group.setId(7L);
        group.setGroupName("WILQ Group");

        Slot slot = new Slot();
        slot.setInstructor(instructor);
        slot.setStartTime(LocalDateTime.of(2026, 12, 2, 9, 0));
        slot.setEndTime(LocalDateTime.of(2026, 12, 2, 9, 30));

        BookingStatus status = new BookingStatus();
        status.setStatusName(statusName);

        Booking booking = new Booking();
        booking.setId(52L);
        booking.setReference("WILQ-" + statusName.replace(" ", ""));
        booking.setStudentGroup(group);
        booking.setSlot(slot);
        booking.setStatus(status);
        booking.setPurpose("Consultation");
        booking.setExpectedStartTime(slot.getStartTime());
        booking.setDeleted(deleted);
        return booking;
    }

    private Booking lifecycleBooking(String statusName, UUID instructorId) {
        Account instructor = Account.builder()
                .id(instructorId)
                .username("instructor")
                .password("hash")
                .build();
        StudentGroup group = new StudentGroup();
        group.setId(7L);
        group.setGroupName("WILQ Group");
        group.setRepresentative("Representative");
        Slot slot = new Slot();
        slot.setId(12L);
        slot.setInstructor(instructor);
        slot.setStartTime(LocalDate.now(ZoneId.of("Asia/Manila")).atStartOfDay());
        slot.setEndTime(slot.getStartTime().plusMinutes(30));
        BookingStatus status = new BookingStatus();
        status.setStatusName(statusName);
        Booking booking = new Booking();
        booking.setId(52L);
        booking.setReference("WILQ-52");
        booking.setStudentGroup(group);
        booking.setSlot(slot);
        booking.setStatus(status);
        booking.setPurpose("Consultation");
        booking.setSubmittedAt(LocalDateTime.now(ZoneId.of("Asia/Manila")).minusDays(1));
        booking.setExpectedStartTime(slot.getStartTime());
        booking.setReservesSlot(true);
        return booking;
    }
}
