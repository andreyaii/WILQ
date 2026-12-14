package cit.appdev.wilq.service.booking;

import cit.appdev.wilq.entity.account.Account;
import cit.appdev.wilq.entity.booking.Booking;
import cit.appdev.wilq.entity.booking.BookingReview;
import cit.appdev.wilq.entity.booking.BookingStatus;
import cit.appdev.wilq.entity.consultation.ConsultationSession;
import cit.appdev.wilq.entity.consultation.InstructorDayClosure;
import cit.appdev.wilq.repository.groupmember.GroupMemberRepository;
import cit.appdev.wilq.entity.queue.QueueUpdate;
import cit.appdev.wilq.entity.slot.Slot;
import cit.appdev.wilq.entity.studentgroup.StudentGroup;
import cit.appdev.wilq.repository.account.AccountRepository;
import cit.appdev.wilq.repository.booking.BookingRepository;
import cit.appdev.wilq.repository.booking.BookingReviewRepository;
import cit.appdev.wilq.repository.booking.BookingStatusRepository;
import cit.appdev.wilq.repository.consultation.ConsultationSessionRepository;
import cit.appdev.wilq.repository.consultation.InstructorDayClosureRepository;
import cit.appdev.wilq.repository.queue.QueueUpdateRepository;
import cit.appdev.wilq.repository.slot.SlotRepository;
import cit.appdev.wilq.repository.studentgroup.StudentGroupRepository;
import cit.appdev.wilq.dto.request.booking.BookingRequest;
import cit.appdev.wilq.dto.request.booking.ReviewRequest;
import cit.appdev.wilq.service.notification.StudentNotificationService;
import cit.appdev.wilq.dto.request.slot.SlotRequest;
import cit.appdev.wilq.dto.response.BookingResponse;
import cit.appdev.wilq.dto.response.BookingVerificationResponse;
import cit.appdev.wilq.dto.response.EndForTodayResponse;
import cit.appdev.wilq.dto.response.SlotResponse;
import cit.appdev.wilq.mapper.BookingMapper;
import cit.appdev.wilq.mapper.SlotMapper;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.time.Duration;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
public class BookingService {
    private static final List<String> ACTIVE = List.of("Approved", "Ongoing", "Paused");
    private static final DateTimeFormatter CARRY_FORWARD_DATE_TIME =
            DateTimeFormatter.ofPattern("EEEE, MMMM d 'at' h:mm a", Locale.ENGLISH);
    @Autowired
    private BookingRepository bookings;
    @Autowired
    private SlotRepository slots;
    @Autowired
    private AccountRepository accounts;
    @Autowired
    private StudentGroupRepository groups;
    @Autowired
    private BookingStatusRepository statuses;
    @Autowired
    private ConsultationSessionRepository sessions;
    @Autowired
    private InstructorDayClosureRepository dayClosures;
    @Autowired
    private QueueUpdateRepository updates;
    @Autowired
    private BookingReviewRepository reviews;
    @Autowired
    private GroupMemberRepository groupMembers;
    @Autowired
    private StudentNotificationService notifications;
    @PersistenceContext
    private EntityManager entityManager;

    private LocalDateTime now() {
        return LocalDateTime.now(ZoneId.of("Asia/Manila"));
    }

    public boolean isDayClosed(UUID instructor, LocalDate day) {
        return dayClosures.existsByInstructor_IdAndConsultationDate(instructor, day);
    }

    private void ensureDayIsOpen(UUID instructor, LocalDate day) {
        if (isDayClosed(instructor, day)) {
            throw error(HttpStatus.CONFLICT, "Consultations have already ended for this day");
        }
    }

    private ResponseStatusException error(HttpStatus s, String m) {
        return new ResponseStatusException(s, m);
    }

    private BookingStatus status(String name) {
        return statuses.findByStatusName(name).orElseThrow();
    }

    private String state(Booking b) {
        return b.getStatus().getStatusName();
    }

    private Account account(UUID id) {
        return accounts.findById(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Account not found"));
    }

    private StudentGroup group(UUID id) {
        return groups.findByAccount_Id(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Student group not found"));
    }

    private Booking lock(Long id) {
        return bookings.lockById(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Booking not found"));
    }

    private boolean active(Booking b) {
        if (b.isDeleted() || b.isCarryForward())
            return false;
        String bookingState = state(b);
        String result = bookingState.equals("Approved") ? reviewResult(b) : null;
        return reservesSlot(bookingState, result, false);
    }

    public static boolean reservesSlot(String bookingState, String reviewResult, boolean deleted) {
        if (deleted || !ACTIVE.contains(bookingState))
            return false;
        return !bookingState.equals("Approved")
                || (!"INVALID".equals(reviewResult)
                        && !"FAKE".equals(reviewResult)
                        && !"DUPLICATE".equals(reviewResult));
    }

    public static boolean canBeCancelled(String bookingState) {
        return List.of("Pending", "Approved", "Rejected").contains(bookingState);
    }

    private boolean hasActiveBookingInSlot(Long slotId) {
        return bookings.findBySlot_Id(slotId).stream().anyMatch(this::active);
    }

    private String reviewResult(Booking b) {
        return reviews.findByBooking_IdOrderByReviewedAtDesc(b.getId()).stream()
                .findFirst().map(book -> book.getReviewResult()).orElse(null);
    }

    private boolean queueEligible(Booking b) {
        return !b.isCarryForward() && (state(b).equals("Ongoing") || state(b).equals("Paused")
            || (state(b).equals("Approved") && "VALID".equals(reviewResult(b))));
    }

    private List<Booking> queue(UUID instructor) {
        List<Booking> rows = new ArrayList<>(bookings.findBySlot_Instructor_IdOrderBySlot_StartTimeAsc(instructor));
        rows.sort(Comparator
                .comparing((Booking b) -> b.getSlot().getStartTime())
                .thenComparing(book -> book.getId()));
        return rows;
    }

    private BookingResponse response(Booking b) {
        Integer pos = null;
        if (active(b) && queueEligible(b)) {
            int i = 0;
            for (Booking row : queue(b.getSlot().getInstructor().getId())) {
                if (active(row) && queueEligible(row) && row.getSlot().getStartTime().toLocalDate()
                        .equals(b.getSlot().getStartTime().toLocalDate())) {
                    i++;
                    if (row.getId().equals(b.getId())) {
                        pos = i;
                        break;
                    }
                }
            }
        }
        String representative = b.getStudentGroup().getRepresentative();
        if (representative == null || representative.isBlank()) {
            representative = groupMembers.findByStudentGroup_IdAndIsLeaderTrue(b.getStudentGroup().getId())
                    .map(m -> m.getStudent().getFirstName() + " " + m.getStudent().getLastName())
                    .orElse("");
        }
        List<BookingReview> reviewHistory = reviews.findByBooking_IdOrderByReviewedAtDesc(b.getId());
        String latestReviewResult = reviewHistory.stream()
                .findFirst()
                .map(BookingReview::getReviewResult)
                .orElse(null);
        return BookingMapper.toResponse(b, pos, latestReviewResult, representative, reviewHistory);
    }

    private void markCancelled(Booking booking) {
        if (booking.getCancelledAt() == null) {
            booking.setCancelledAt(now());
        }
        booking.setStatus(status("Cancelled"));
    }

    private Booking verificationRecord(String reference) {
        if (reference == null || reference.isBlank()) {
            throw error(HttpStatus.NOT_FOUND, "Booking record not found.");
        }
        return bookings.findByReference(reference)
                .filter(booking -> !booking.isDeleted())
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Booking record not found."));
    }

    public BookingVerificationResponse verifyForNas(String reference) {
        return verificationResponse(verificationRecord(reference));
    }

    public BookingVerificationResponse verifyForInstructor(UUID instructorId, String reference) {
        Booking booking = verificationRecord(reference);
        if (!booking.getSlot().getInstructor().getId().equals(instructorId)) {
            throw error(HttpStatus.NOT_FOUND, "Booking record not found.");
        }
        return verificationResponse(booking);
    }

    private BookingVerificationResponse verificationResponse(Booking booking) {
        String operationalStatus = state(booking);
        String reviewResult = reviewResult(booking);
        LocalDateTime consultationStart = booking.getExpectedStartTime();
        Duration slotDuration = Duration.between(
                booking.getSlot().getStartTime(),
                booking.getSlot().getEndTime());
        LocalDateTime consultationEnd = consultationStart.plus(slotDuration);
        ConsultationSession session = booking.getConsultation();
        if (session != null && session.getActualStart() != null && session.getActualEnd() != null) {
            consultationStart = session.getActualStart();
            consultationEnd = session.getActualEnd();
        }

        return new BookingVerificationResponse(
                booking.getReference(),
                booking.getStudentGroup().getGroupName(),
                "WILQ-G" + booking.getStudentGroup().getId(),
                consultationStart,
                consultationEnd,
                booking.getPurpose(),
                booking.getSlot().getInstructor().getUsername(),
                operationalStatus,
                bookingDisplayStatus(operationalStatus, reviewResult),
                reviewResult,
                reviewDisplayStatus(operationalStatus, reviewResult));
    }

    private String bookingDisplayStatus(String operationalStatus, String reviewResult) {
        if (!operationalStatus.equals("Approved")) {
            return operationalStatus;
        }
        if (reviewResult == null) {
            return "Pending review";
        }
        if (reviewResult.equals("VALID")) {
            return "Approved";
        }
        if (List.of("INVALID", "DUPLICATE", "FAKE").contains(reviewResult)) {
            return "Rejected";
        }
        return "Review status unavailable";
    }

    private String reviewDisplayStatus(String operationalStatus, String reviewResult) {
        if (reviewResult == null) {
            return operationalStatus.equals("Approved") ? "Pending review" : "Not reviewed";
        }
        return switch (reviewResult) {
            case "VALID" -> "Valid";
            case "INVALID" -> "Invalid";
            case "DUPLICATE" -> "Duplicate";
            case "FAKE" -> "Fake";
            default -> "Unknown";
        };
    }

    public List<SlotResponse> available() {
        LocalDate today = now().toLocalDate();
        Set<UUID> closedInstructors = dayClosures.findByConsultationDate(today).stream()
                .map(closure -> closure.getInstructor().getId())
                .collect(Collectors.toSet());
        return slots.findAvailableSlots(now()).stream()
                .filter(slot -> !slot.getStartTime().toLocalDate().equals(today)
                        || !closedInstructors.contains(slot.getInstructor().getId()))
                .map(s -> SlotMapper.toResponse(s, true))
                .toList();
    }

    public SlotResponse openSlot(UUID instructor, SlotRequest req) {
        accounts.lockById(instructor).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Instructor not found"));
        if (!req.getEndTime().isAfter(req.getStartTime()) || !req.getStartTime().isAfter(now())
                || !req.getStartTime().toLocalDate().equals(req.getEndTime().toLocalDate())) {
            throw error(HttpStatus.BAD_REQUEST, "Invalid consultation period");
        }
        ensureDayIsOpen(instructor, req.getStartTime().toLocalDate());
        if (slots.existsByInstructor_IdAndStartTimeLessThanAndEndTimeGreaterThan(instructor, req.getEndTime(),
                req.getStartTime())) {
            throw error(HttpStatus.CONFLICT, "Consultation period overlaps");
        }
        Slot s = new Slot();
        s.setInstructor(account(instructor));
        s.setStartTime(req.getStartTime());
        s.setEndTime(req.getEndTime());
        Slot created = slots.save(s);
        assignCarryForwardToAvailableSlots(instructor);
        return SlotMapper.toResponse(created, !hasActiveBookingInSlot(created.getId()));
    }

    public List<SlotResponse> instructorSlots(UUID id) {
        List<Slot> instructorSlots = slots.findByInstructor_IdOrderByStartTimeAsc(id);
        if (instructorSlots.isEmpty()) {
            return List.of();
        }
        Set<Long> reservedSlotIds = bookings.findSlotIdsWithActiveBooking(
                instructorSlots.stream().map(slot -> slot.getId()).toList());
        return instructorSlots.stream()
                .map(s -> SlotMapper.toResponse(s, s.isOpen() && !reservedSlotIds.contains(s.getId())))
                .toList();
    }

    public BookingResponse book(UUID accountId, BookingRequest req) {
        StudentGroup g = group(accountId);
        Slot initial = slots.findById(req.getSlotId()).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Slot not found"));

        accounts.lockById(initial.getInstructor().getId()).orElseThrow();
        accounts.lockById(accountId).orElseThrow();
        Slot s = slots.lockById(req.getSlotId()).orElseThrow();
        ensureDayIsOpen(s.getInstructor().getId(), s.getStartTime().toLocalDate());

        if (!s.isOpen() || !s.getStartTime().isAfter(now())
                || hasActiveBookingInSlot(s.getId())) {
            throw error(HttpStatus.CONFLICT, "Slot unavailable");
        }

        if (bookings.findByStudentGroup_IdOrderBySubmittedAtDesc(g.getId()).stream().anyMatch(
                b -> active(b) && b.getSlot().getStartTime().toLocalDate().equals(s.getStartTime().toLocalDate()))) {
            throw error(HttpStatus.CONFLICT, "Group already has a booking on this day");
        }

        bookings.findByStudentGroup_IdOrderBySubmittedAtDesc(g.getId()).stream()
                .filter(Booking::isCarryForward)
                .forEach(b -> {
                    b.setCarryForward(false);
                    markCancelled(b);
                    b.setReservesSlot(false);
                });

        Booking b = BookingMapper.toEntity(req, g, s, status("Approved"));
        b.setReference("WILQ-" + UUID.randomUUID());
        b.setSubmittedAt(now());
        b.setExpectedStartTime(s.getStartTime());
        b.setQueueOrder(0);
        bookings.saveAndFlush(b);
        normalizeQueue(s.getInstructor().getId(), s.getStartTime().toLocalDate());
        recalculate(s.getInstructor().getId(), s.getStartTime().toLocalDate(), "Booking created");
        return response(b);
    }

    public List<BookingResponse> mine(UUID id) {
        return bookings.findByStudentGroup_IdOrderBySubmittedAtDesc(group(id).getId()).stream()
                .filter(b -> !b.isDeleted()).map(this::response)
                .toList();
    }

    public List<BookingResponse> all() {
        return bookings.findAllByOrderBySubmittedAtDesc().stream()
                .filter(b -> !b.isDeleted()).map(this::response).toList();
    }

    public List<BookingResponse> instructorQueue(UUID id) {
        return queue(id).stream().filter(b -> !b.isDeleted())
            .filter(b -> queueEligible(b) || state(b).equals("Completed")
                || state(b).equals("No Show") || b.isCarryForward())
                .map(this::response).toList();
    }

    public BookingResponse cancel(UUID accountId, Long id) {
        StudentGroup studentGroup = group(accountId);
        Booking b = lock(id);
        if (!b.getStudentGroup().getId().equals(studentGroup.getId()))
            throw error(HttpStatus.NOT_FOUND, "Booking not found");
        if (!canBeCancelled(state(b)))
            throw error(HttpStatus.CONFLICT, "Only pending, waiting, or invalid bookings may be cancelled");
        markCancelled(b);
        recalculate(b.getSlot().getInstructor().getId(), b.getSlot().getStartTime().toLocalDate(),
                "Booking cancelled");
        return response(b);
    }

    public SlotResponse setSlotOpen(UUID instructor, Long id, boolean open) {
        accounts.lockById(instructor).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Instructor not found"));
        Slot slot = slots.lockById(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Slot not found"));
        if (!slot.getInstructor().getId().equals(instructor))
            throw error(HttpStatus.FORBIDDEN, "Not your consultation slot");
        ensureDayIsOpen(instructor, slot.getStartTime().toLocalDate());
        if (!slot.getStartTime().isAfter(now()))
            throw error(HttpStatus.CONFLICT, "Past consultation slots cannot be changed");
        if (!open && hasActiveBookingInSlot(slot.getId()))
            throw error(HttpStatus.CONFLICT, "A booked consultation slot cannot be closed");
        slot.setOpen(open);
        if (open) {
            assignCarryForwardToAvailableSlots(instructor);
        }
        return SlotMapper.toResponse(slot, open && !hasActiveBookingInSlot(slot.getId()));
    }

    public List<BookingResponse> swapScheduledSlots(Long sourceId, Long targetId) {
        if (sourceId == null || targetId == null || sourceId.equals(targetId)) {
            throw error(HttpStatus.BAD_REQUEST, "Choose two different bookings");
        }

        Booking sourceInitial = bookings.findById(sourceId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Booking not found"));
        Booking targetInitial = bookings.findById(targetId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Booking not found"));
        UUID instructor = sourceInitial.getSlot().getInstructor().getId();
        LocalDate day = sourceInitial.getSlot().getStartTime().toLocalDate();

        if (!targetInitial.getSlot().getInstructor().getId().equals(instructor)
                || !targetInitial.getSlot().getStartTime().toLocalDate().equals(day)) {
            throw error(HttpStatus.BAD_REQUEST, "Bookings must be in the same instructor queue and day");
        }

        accounts.lockById(instructor).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Instructor not found"));
        Long firstBookingId = Math.min(sourceId, targetId);
        Long secondBookingId = Math.max(sourceId, targetId);
        Booking firstBooking = lock(firstBookingId);
        Booking secondBooking = lock(secondBookingId);
        entityManager.refresh(firstBooking);
        entityManager.refresh(secondBooking);
        Booking source = sourceId.equals(firstBookingId) ? firstBooking : secondBooking;
        Booking target = targetId.equals(firstBookingId) ? firstBooking : secondBooking;
        UUID lockedInstructor = source.getSlot().getInstructor().getId();
        LocalDate lockedDay = source.getSlot().getStartTime().toLocalDate();
        if (!lockedInstructor.equals(instructor) || !lockedDay.equals(day)
                || !target.getSlot().getInstructor().getId().equals(lockedInstructor)
                || !target.getSlot().getStartTime().toLocalDate().equals(lockedDay)) {
            throw error(HttpStatus.BAD_REQUEST, "Bookings must be in the same instructor queue and day");
        }
        if (!state(source).equals("Approved") || !state(target).equals("Approved")
                || !"VALID".equals(reviewResult(source)) || !"VALID".equals(reviewResult(target))) {
            throw error(HttpStatus.CONFLICT, "Only waiting bookings can swap scheduled time slots");
        }

        Long sourceSlotId = source.getSlot().getId();
        Long targetSlotId = target.getSlot().getId();
        if (sourceSlotId.equals(targetSlotId)) {
            throw error(HttpStatus.CONFLICT, "Bookings already use the same time slot");
        }
        Long firstSlotId = Math.min(sourceSlotId, targetSlotId);
        Long secondSlotId = Math.max(sourceSlotId, targetSlotId);
        Slot firstSlot = slots.lockById(firstSlotId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Consultation slot not found"));
        Slot secondSlot = slots.lockById(secondSlotId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Consultation slot not found"));
        Slot sourceSlot = sourceSlotId.equals(firstSlotId) ? firstSlot : secondSlot;
        Slot targetSlot = targetSlotId.equals(firstSlotId) ? firstSlot : secondSlot;

        source.setSlot(targetSlot);
        target.setSlot(sourceSlot);
        normalizeQueue(lockedInstructor, lockedDay);
        recalculate(lockedInstructor, lockedDay, "Queue time slots swapped");

        return queue(lockedInstructor).stream()
                .filter(b -> !b.isDeleted() && active(b) && queueEligible(b)
                        && b.getSlot().getStartTime().toLocalDate().equals(lockedDay))
                .map(this::response).toList();
    }

    private void normalizeQueue(UUID instructor, LocalDate day) {
        List<Booking> rows = queue(instructor).stream()
                .filter(b -> !b.isDeleted() && b.getSlot().getStartTime().toLocalDate().equals(day))
                .toList();

        for (int i = 0; i < rows.size(); i++) {
            rows.get(i).setQueueOrder(i);
        }
    }

    public BookingResponse review(UUID reviewer, Long id, ReviewRequest req) {
        Booking initial = bookings.findById(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Booking not found"));
        UUID instructor = initial.getSlot().getInstructor().getId();
        accounts.lockById(instructor).orElseThrow();
        Booking b = lock(id);
        String result = req.getResult().trim().toUpperCase(Locale.ROOT);
        if (!List.of("VALID", "INVALID", "DUPLICATE", "FAKE").contains(result)) {
            throw error(HttpStatus.BAD_REQUEST, "Unknown review result");
        }
        if (!state(b).equals("Approved"))
            throw error(HttpStatus.CONFLICT, "Only waiting bookings may be moderated");
        BookingReview r = new BookingReview();
        r.setBooking(b);
        r.setReviewedBy(account(reviewer));
        r.setReviewResult(result);
        r.setRemarks(req.getRemarks());
        r.setReviewedAt(now());
        reviews.save(r);
        recalculate(instructor, b.getSlot().getStartTime().toLocalDate(), "Booking reviewed");
        return response(b);
    }

    public BookingResponse remove(UUID reviewer, Long id, String reason) {
        Booking initial = bookings.findById(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Booking not found"));
        UUID instructor = initial.getSlot().getInstructor().getId();
        accounts.lockById(instructor).orElseThrow();
        Booking b = lock(id);
        String currentState = state(b);
        if (!currentState.equals("Cancelled")) {
            if (!currentState.equals("Approved"))
                throw error(HttpStatus.CONFLICT, "Only invalid or cancelled bookings may be removed");
            var previous = reviews.findByBooking_IdOrderByReviewedAtDesc(id);
            if (previous.isEmpty() || previous.getFirst().getReviewResult().equals("VALID"))
                throw error(HttpStatus.CONFLICT, "Review the booking as invalid first");
        }
        if (reason == null || reason.isBlank() || reason.length() > 255)
            throw error(HttpStatus.BAD_REQUEST, "Removal reason required (maximum 255 characters)");
        b.setStatus(status("Removed"));
        b.setDeleted(true);
        b.setDeletedAt(now());
        b.setDeletionReason(reason);
        recalculate(instructor, b.getSlot().getStartTime().toLocalDate(),
                currentState.equals("Cancelled") ? "Cancelled booking deleted" : "Invalid booking removed");
        BookingResponse result = response(b);
        if (currentState.equals("Cancelled")) {
            reviews.deleteByBooking_Id(id);
            updates.deleteByBooking_Id(id);
            bookings.delete(b);
        }
        return result;
    }

    public BookingResponse transition(UUID instructor, Long id, String action) {
        accounts.lockById(instructor).orElseThrow();
        Booking b = lock(id);
        if (!b.getSlot().getInstructor().getId().equals(instructor))
            throw error(HttpStatus.FORBIDDEN, "Not your consultation");
        ConsultationSession s = b.getConsultation();
        LocalDateTime t = now();
        String current = state(b);
        if (action.equals("start")) {
            ensureDayIsOpen(instructor, b.getSlot().getStartTime().toLocalDate());
            if (!current.equals("Approved") || b.isCarryForward()
                    || !b.getSlot().getStartTime().toLocalDate().equals(t.toLocalDate())
                    || !"VALID".equals(reviewResult(b))
                    || queue(instructor).stream().anyMatch(x -> List.of("Ongoing", "Paused").contains(state(x))))
                throw error(HttpStatus.CONFLICT, "Cannot start consultation");
            var first = queue(instructor).stream().filter(x -> state(x).equals("Approved")
                    && !x.isCarryForward()
                    && "VALID".equals(reviewResult(x))
                    && x.getSlot().getStartTime().toLocalDate().equals(t.toLocalDate())).findFirst();
            if (first.isEmpty() || !first.get().getId().equals(id))
                throw error(HttpStatus.CONFLICT, "Start the first waiting group");
            s = new ConsultationSession();
            s.setActualStart(t);
            b.setConsultation(sessions.save(s));
            b.setStatus(status("Ongoing"));
        } else if (action.equals("pause") && current.equals("Ongoing")) {
            s.setPaused(true);
            s.setPausedAt(t);
            b.setStatus(status("Paused"));
        } else if (action.equals("resume") && current.equals("Paused")) {
            s.setPausedSeconds(s.getPausedSeconds() + Duration.between(s.getPausedAt(), t).getSeconds());
            s.setPaused(false);
            s.setPausedAt(null);
            b.setStatus(status("Ongoing"));
        } else if (action.equals("end") && current.equals("Ongoing")) {
            s.setActualEnd(t);
            b.setStatus(status("Completed"));
            b.setEndDate(t.toLocalDate());
        } else if (action.equals("no-show")) {
            ensureDayIsOpen(instructor, b.getSlot().getStartTime().toLocalDate());
            if (!current.equals("Approved") || b.isCarryForward() || s != null
                    || !b.getSlot().getStartTime().toLocalDate().equals(t.toLocalDate())
                    || !"VALID".equals(reviewResult(b))) {
                throw error(HttpStatus.CONFLICT, "Only today's valid, not-yet-started group can be marked no-show");
            }
            if (b.getExpectedStartTime().isAfter(t)) {
                throw error(HttpStatus.CONFLICT, "The scheduled start time has not passed yet");
            }
            if (b.getNoShowAt() == null) {
                b.setNoShowAt(t);
            }
            b.setStatus(status("No Show"));
            b.setReservesSlot(false);
            notifications.create(
                    b.getStudentGroup(),
                    "Consultation missed",
                    "Your group was marked as a no-show. Please book another available consultation slot.");
        } else
            throw error(HttpStatus.CONFLICT, "Invalid session transition");
        recalculate(instructor, b.getSlot().getStartTime().toLocalDate(), action);
        return response(b);
    }

    public List<BookingResponse> moveRemaining(UUID instructor, List<Long> bookingIds) {
        return endForToday(instructor, bookingIds).bookings();
    }

    public EndForTodayResponse endForToday(UUID instructor, List<Long> bookingIds) {
        Account instructorAccount = accounts.lockById(instructor)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Instructor not found"));
        LocalDate today = now().toLocalDate();
        if (dayClosures.existsByInstructor_IdAndConsultationDate(instructor, today)) {
            throw error(HttpStatus.CONFLICT, "Consultations have already ended for today");
        }
        if (queue(instructor).stream()
                .anyMatch(booking -> booking.getSlot().getStartTime().toLocalDate().equals(today)
                        && List.of("Ongoing", "Paused").contains(state(booking)))) {
            throw error(HttpStatus.CONFLICT,
                    "End the active consultation before ending today's schedule");
        }
        if (bookingIds == null
                || new HashSet<>(bookingIds).size() != bookingIds.size()) {
            throw error(HttpStatus.BAD_REQUEST, "Choose distinct groups to carry forward");
        }

        List<Booking> selected = bookingIds.stream().sorted().map(this::lock).toList();
        for (Booking booking : selected) {
            if (!booking.getSlot().getInstructor().getId().equals(instructor))
                throw error(HttpStatus.FORBIDDEN, "Not your consultation booking");
            if (!state(booking).equals("Approved") || !"VALID".equals(reviewResult(booking))
                    || booking.getConsultation() != null || booking.isMovedForward()
                    || booking.isCarryForward()
                    || !booking.getSlot().getStartTime().toLocalDate().equals(today)) {
                throw error(HttpStatus.CONFLICT,
                        "Only today's waiting groups that have not already been moved can be carried forward");
            }
        }

        selected = selected.stream()
                .sorted(Comparator.comparing((Booking booking) -> booking.getSlot().getStartTime())
                        .thenComparing(Booking::getId))
                .toList();
        LocalDate earliestDate = nextBusinessDay(today);
        Set<Long> assignedSlotIds = new HashSet<>();
        Set<LocalDate> changedDates = new HashSet<>();

        for (Booking booking : selected) {
            Slot destination = findNextAvailableSlot(instructor, booking.getStudentGroup(), earliestDate,
                    assignedSlotIds);
            LocalDateTime oldExpected = booking.getExpectedStartTime();
            booking.setMovedForward(true);
            booking.setCarryForwardDate(destination == null ? earliestDate : destination.getStartTime().toLocalDate());

            if (destination == null) {
                booking.setCarryForward(true);
                booking.setReservesSlot(false);
                booking.setExpectedStartTime(earliestDate.atTime(LocalTime.of(7, 30)));
            } else {
                booking.setSlot(destination);
                booking.setCarryForward(false);
                booking.setReservesSlot(true);
                booking.setExpectedStartTime(destination.getStartTime());
                assignedSlotIds.add(destination.getId());
                changedDates.add(destination.getStartTime().toLocalDate());
                notifications.create(
                        booking.getStudentGroup(),
                        "Your consultation was moved",
                        "Your consultation was moved to "
                                + destination.getStartTime().format(CARRY_FORWARD_DATE_TIME)
                                + ". If this schedule does not work, please cancel this booking and book another slot.");
            }

            QueueUpdate update = new QueueUpdate();
            update.setBooking(booking);
            update.setOldExpectedStart(oldExpected);
            update.setNewExpectedStart(booking.getExpectedStartTime());
            update.setUpdateReason("Instructor ended consultations for today");
            update.setUpdatedAt(now());
            updates.save(update);
        }

        recalculate(instructor, today, "Remaining groups moved after early close");
        changedDates.forEach(day -> recalculate(instructor, day, "Groups carried forward"));
        InstructorDayClosure closure = new InstructorDayClosure();
        closure.setInstructor(instructorAccount);
        closure.setConsultationDate(today);
        closure.setEndedAt(now());
        dayClosures.save(closure);

        List<BookingResponse> updatedBookings = selected.stream().map(this::response).toList();
        int pending = (int) selected.stream().filter(Booking::isCarryForward).count();
        return new EndForTodayResponse(today, true, selected.size() - pending, pending, 0, updatedBookings);
    }

    public void assignCarryForwardToAvailableSlots() {
        accounts.findAccountIdsByRoleName(cit.appdev.wilq.entity.account.RoleName.INSTRUCTOR)
                .forEach(this::assignCarryForwardToAvailableSlots);
    }

    private void assignCarryForwardToAvailableSlots(UUID instructor) {
        accounts.lockById(instructor)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Instructor not found"));
        List<Slot> futureSlots = slots.findByInstructor_IdOrderByStartTimeAsc(instructor).stream()
                .filter(Slot::isOpen)
                .filter(slot -> slot.getStartTime().isAfter(now()))
                .filter(slot -> !isDayClosed(instructor, slot.getStartTime().toLocalDate()))
                .toList();

        for (Slot slot : futureSlots) {
            Slot lockedSlot = slots.lockById(slot.getId())
                    .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Consultation slot not found"));
            if (!lockedSlot.isOpen() || !lockedSlot.getStartTime().isAfter(now())
                    || hasActiveBookingInSlot(lockedSlot.getId())) continue;
            Booking waiting = queue(instructor).stream()
                    .filter(Booking::isCarryForward)
                    .filter(booking -> booking.isMovedForward()
                            && booking.getCarryForwardDate() != null
                            && !lockedSlot.getStartTime().toLocalDate().isBefore(booking.getCarryForwardDate()))
                    .filter(booking -> !groupHasActiveBookingOnDate(
                            booking.getStudentGroup(), lockedSlot.getStartTime().toLocalDate()))
                    .sorted(Comparator.comparing(Booking::getCarryForwardDate)
                            .thenComparing(booking -> booking.getSlot().getStartTime())
                            .thenComparing(Booking::getId))
                    .findFirst()
                    .orElse(null);
            if (waiting == null) continue;

            LocalDateTime oldExpected = waiting.getExpectedStartTime();
            waiting.setSlot(lockedSlot);
            waiting.setCarryForward(false);
            waiting.setCarryForwardDate(lockedSlot.getStartTime().toLocalDate());
            waiting.setReservesSlot(true);
            waiting.setExpectedStartTime(lockedSlot.getStartTime());

            QueueUpdate update = new QueueUpdate();
            update.setBooking(waiting);
            update.setOldExpectedStart(oldExpected);
            update.setNewExpectedStart(lockedSlot.getStartTime());
            update.setUpdateReason("Assigned to the first available instructor slot");
            update.setUpdatedAt(now());
            updates.save(update);
                notifications.create(
                    waiting.getStudentGroup(),
                    "A new consultation slot is available",
                        "Your group has been assigned the priority slot on "
                            + lockedSlot.getStartTime().format(CARRY_FORWARD_DATE_TIME)
                        + ". If this schedule does not work, please cancel this booking and book another slot.");
                recalculate(instructor, lockedSlot.getStartTime().toLocalDate(), "Carried-forward group assigned");
        }
    }

    private Slot findNextAvailableSlot(UUID instructor, StudentGroup group, LocalDate earliestDate,
            Set<Long> assignedSlotIds) {
        return slots.findByInstructor_IdOrderByStartTimeAsc(instructor).stream()
                .filter(Slot::isOpen)
                .filter(slot -> slot.getStartTime().isAfter(now()))
                .filter(slot -> !slot.getStartTime().toLocalDate().isBefore(earliestDate))
                .filter(slot -> !isDayClosed(instructor, slot.getStartTime().toLocalDate()))
                .filter(slot -> !assignedSlotIds.contains(slot.getId()))
                .filter(slot -> !hasActiveBookingInSlot(slot.getId()))
                .filter(slot -> !groupHasActiveBookingOnDate(group, slot.getStartTime().toLocalDate()))
                .findFirst()
                .orElse(null);
    }

    private boolean groupHasActiveBookingOnDate(StudentGroup group, LocalDate day) {
        return bookings.findByStudentGroup_IdOrderBySubmittedAtDesc(group.getId()).stream()
                .anyMatch(booking -> active(booking)
                        && booking.getSlot().getStartTime().toLocalDate().equals(day));
    }

    private LocalDate nextBusinessDay(LocalDate day) {
        LocalDate next = day.plusDays(1);
        while (next.getDayOfWeek() == DayOfWeek.SATURDAY || next.getDayOfWeek() == DayOfWeek.SUNDAY) {
            next = next.plusDays(1);
        }
        return next;
    }

    public void recalculate(UUID instructor, LocalDate day, String reason) {
        LocalDateTime cursor = null;
        LocalDateTime t = now();
        for (Booking b : queue(instructor)) {
            if (b.isCarryForward() || !b.getSlot().getStartTime().toLocalDate().equals(day))
                continue;

            refreshReservesSlot(b);

            long duration = Duration.between(b.getSlot().getStartTime(), b.getSlot().getEndTime()).getSeconds();
            ConsultationSession s = b.getConsultation();
            if (state(b).equals("Completed") && s != null) {
                cursor = s.getActualEnd();
                continue;
            }
            if (!active(b) || (state(b).equals("Approved") && !"VALID".equals(reviewResult(b))))
                continue;
            if (s != null) {
                long paused = s.getPausedSeconds()
                        + (s.isPaused() ? Math.max(0, Duration.between(s.getPausedAt(), t).getSeconds()) : 0);
                cursor = s.getActualStart().plusSeconds(duration + paused);
                if (cursor.isBefore(t))
                    cursor = t;
                continue;
            }
            LocalDateTime scheduledStart = b.getSlot().getStartTime();
            LocalDateTime next = cursor == null || cursor.isBefore(scheduledStart)
                    ? scheduledStart
                    : cursor;
            if (day.equals(t.toLocalDate()) && next.isBefore(t))
                next = t;
            if (!next.equals(b.getExpectedStartTime())) {
                QueueUpdate u = new QueueUpdate();
                u.setBooking(b);
                u.setOldExpectedStart(b.getExpectedStartTime());
                u.setNewExpectedStart(next);
                u.setUpdateReason(reason);
                u.setUpdatedAt(t);
                updates.save(u);
                b.setExpectedStartTime(next);
            }
            cursor = next.plusSeconds(duration);
        }
    }

    private void refreshReservesSlot(Booking b) {
        b.setReservesSlot(!b.isCarryForward()
                && reservesSlot(state(b), reviewResult(b), b.isDeleted()));
    }
}