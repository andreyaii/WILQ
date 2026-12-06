package cit.appdev.wilq.service.booking;

import cit.appdev.wilq.entity.account.Account;
import cit.appdev.wilq.entity.booking.Booking;
import cit.appdev.wilq.entity.booking.BookingReview;
import cit.appdev.wilq.entity.booking.BookingStatus;
import cit.appdev.wilq.entity.consultation.ConsultationSession;
import cit.appdev.wilq.repository.groupmember.GroupMemberRepository;
import cit.appdev.wilq.entity.queue.QueueUpdate;
import cit.appdev.wilq.entity.slot.Slot;
import cit.appdev.wilq.entity.studentgroup.StudentGroup;
import cit.appdev.wilq.repository.account.AccountRepository;
import cit.appdev.wilq.repository.booking.BookingRepository;
import cit.appdev.wilq.repository.booking.BookingReviewRepository;
import cit.appdev.wilq.repository.booking.BookingStatusRepository;
import cit.appdev.wilq.repository.consultation.ConsultationSessionRepository;
import cit.appdev.wilq.repository.queue.QueueUpdateRepository;
import cit.appdev.wilq.repository.slot.SlotRepository;
import cit.appdev.wilq.repository.studentgroup.StudentGroupRepository;
import cit.appdev.wilq.dto.request.booking.BookingRequest;
import cit.appdev.wilq.dto.request.booking.ReviewRequest;
import cit.appdev.wilq.dto.request.slot.SlotRequest;
import cit.appdev.wilq.dto.response.BookingResponse;
import cit.appdev.wilq.dto.response.SlotResponse;
import cit.appdev.wilq.mapper.BookingMapper;
import cit.appdev.wilq.mapper.SlotMapper;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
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
    private QueueUpdateRepository updates;
    @Autowired
    private BookingReviewRepository reviews;
    @Autowired
    private GroupMemberRepository groupMembers;
    @PersistenceContext
    private EntityManager entityManager;

    private LocalDateTime now() {
        return LocalDateTime.now(ZoneId.of("Asia/Manila"));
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
        if (b.isDeleted())
            return false;
        String bookingState = state(b);
        String result = bookingState.equals("Approved") ? reviewResult(b) : null;
        return reservesSlot(bookingState, result, false);
    }

    static boolean reservesSlot(String bookingState, String reviewResult, boolean deleted) {
        if (deleted || !ACTIVE.contains(bookingState))
            return false;
        return !bookingState.equals("Approved")
                || (!"INVALID".equals(reviewResult)
                        && !"FAKE".equals(reviewResult)
                        && !"DUPLICATE".equals(reviewResult));
    }

    private boolean hasActiveBookingInSlot(Long slotId) {
        return bookings.findBySlot_Id(slotId).stream().anyMatch(this::active);
    }

    private Set<Long> activeBookedSlotIds(List<Slot> candidateSlots) {
        if (candidateSlots.isEmpty()) {
            return Set.of();
        }

        List<Long> slotIds = candidateSlots.stream().map(Slot::getId).toList();
        List<Booking> candidates = bookings.findActiveBySlotIds(slotIds, ACTIVE);
        List<Long> approvedBookingIds = candidates.stream()
                .filter(booking -> state(booking).equals("Approved"))
                .map(Booking::getId)
                .toList();
        Map<Long, String> latestReviewResults = new HashMap<>();

        if (!approvedBookingIds.isEmpty()) {
            Set<Long> seenBookingIds = new HashSet<>();
            for (BookingReview review : reviews.findByBookingIdsOrderByLatestReview(approvedBookingIds)) {
                Long bookingId = review.getBooking().getId();
                if (seenBookingIds.add(bookingId)) {
                    latestReviewResults.put(bookingId, review.getReviewResult());
                }
            }
        }

        return candidates.stream()
                .filter(booking -> {
                    String bookingState = state(booking);
                    String reviewResult = bookingState.equals("Approved")
                            ? latestReviewResults.get(booking.getId())
                            : null;
                    return reservesSlot(bookingState, reviewResult, booking.isDeleted());
                })
                .map(booking -> booking.getSlot().getId())
                .collect(Collectors.toSet());
    }

    private String reviewResult(Booking b) {
        return reviews.findByBooking_IdOrderByReviewedAtDesc(b.getId()).stream()
                .findFirst().map(BookingReview::getReviewResult).orElse(null);
    }

    private boolean queueEligible(Booking b) {
        return state(b).equals("Ongoing") || state(b).equals("Paused")
                || (state(b).equals("Approved") && "VALID".equals(reviewResult(b)));
    }

    private List<Booking> queue(UUID instructor) {
        List<Booking> rows = new ArrayList<>(bookings.findBySlot_Instructor_IdOrderBySlot_StartTimeAsc(instructor));
        rows.sort(Comparator
                .comparing((Booking b) -> b.getSlot().getStartTime())
                .thenComparing(Booking::getId));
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
        return BookingMapper.toResponse(b, pos, reviewResult(b), representative);
    }

    public List<SlotResponse> available() {
        List<Slot> availableSlots = slots.findByOpenTrueAndStartTimeAfterOrderByStartTimeAsc(now());
        Set<Long> bookedSlotIds = activeBookedSlotIds(availableSlots);
        return availableSlots.stream()
                .filter(slot -> !bookedSlotIds.contains(slot.getId()))
                .map(s -> SlotMapper.toResponse(s, true)).toList();
    }

    public SlotResponse openSlot(UUID instructor, SlotRequest req) {
        accounts.lockById(instructor).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Instructor not found"));
        if (!req.getEndTime().isAfter(req.getStartTime()) || !req.getStartTime().isAfter(now())
                || !req.getStartTime().toLocalDate().equals(req.getEndTime().toLocalDate()))
            throw error(HttpStatus.BAD_REQUEST, "Invalid consultation period");
        if (slots.existsByInstructor_IdAndStartTimeLessThanAndEndTimeGreaterThan(instructor, req.getEndTime(),
                req.getStartTime()))
            throw error(HttpStatus.CONFLICT, "Consultation period overlaps");
        Slot s = new Slot();
        s.setInstructor(account(instructor));
        s.setStartTime(req.getStartTime());
        s.setEndTime(req.getEndTime());
        return SlotMapper.toResponse(slots.save(s), true);
    }

    public List<SlotResponse> instructorSlots(UUID id) {
        List<Slot> instructorSlots = slots.findByInstructor_IdOrderByStartTimeAsc(id);
        Set<Long> bookedSlotIds = activeBookedSlotIds(instructorSlots);
        return instructorSlots.stream()
                .map(slot -> SlotMapper.toResponse(
                        slot,
                        slot.isOpen() && !bookedSlotIds.contains(slot.getId())))
                .toList();
    }

    public BookingResponse book(UUID accountId, BookingRequest req) {
        StudentGroup g = group(accountId);
        Slot initial = slots.findById(req.getSlotId()).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Slot not found"));

        accounts.lockById(initial.getInstructor().getId()).orElseThrow();
        accounts.lockById(accountId).orElseThrow();
        Slot s = slots.lockById(req.getSlotId()).orElseThrow();

        if (!s.isOpen() || !s.getStartTime().isAfter(now())
                || hasActiveBookingInSlot(s.getId())) {
            throw error(HttpStatus.CONFLICT, "Slot unavailable");
        }

        if (bookings.findByStudentGroup_IdOrderBySubmittedAtDesc(g.getId()).stream().anyMatch(
                b -> active(b) && b.getSlot().getStartTime().toLocalDate().equals(s.getStartTime().toLocalDate()))) {
            throw error(HttpStatus.CONFLICT, "Group already has a booking on this day");
        }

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
                .filter(b -> queueEligible(b) || state(b).equals("Completed"))
                .map(this::response).toList();
    }

    public BookingResponse cancel(UUID accountId, Long id) {
        StudentGroup studentGroup = group(accountId);
        Booking b = lock(id);
        if (!b.getStudentGroup().getId().equals(studentGroup.getId()))
            throw error(HttpStatus.NOT_FOUND, "Booking not found");
        if (!state(b).equals("Approved"))
            throw error(HttpStatus.CONFLICT, "Only waiting bookings may be cancelled");
        b.setStatus(status("Cancelled"));
        recalculate(b.getSlot().getInstructor().getId(), b.getSlot().getStartTime().toLocalDate(),
                "Booking cancelled");
        return response(b);
    }

    public SlotResponse setSlotOpen(UUID instructor, Long id, boolean open) {
        accounts.lockById(instructor).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Instructor not found"));
        Slot slot = slots.lockById(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Slot not found"));
        if (!slot.getInstructor().getId().equals(instructor))
            throw error(HttpStatus.FORBIDDEN, "Not your consultation slot");
        if (!slot.getStartTime().isAfter(now()))
            throw error(HttpStatus.CONFLICT, "Past consultation slots cannot be changed");
        if (!open && hasActiveBookingInSlot(slot.getId()))
            throw error(HttpStatus.CONFLICT, "A booked consultation slot cannot be closed");
        slot.setOpen(open);
        return SlotMapper.toResponse(slot, open);
    }

    public List<BookingResponse> swapScheduledSlots(Long sourceId, Long targetId) {
        if (sourceId == null || targetId == null || sourceId.equals(targetId))
            throw error(HttpStatus.BAD_REQUEST, "Choose two different bookings");

        Booking sourceInitial = bookings.findById(sourceId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Booking not found"));
        Booking targetInitial = bookings.findById(targetId)
                .orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Booking not found"));
        UUID instructor = sourceInitial.getSlot().getInstructor().getId();
        LocalDate day = sourceInitial.getSlot().getStartTime().toLocalDate();
        if (!targetInitial.getSlot().getInstructor().getId().equals(instructor)
                || !targetInitial.getSlot().getStartTime().toLocalDate().equals(day))
            throw error(HttpStatus.BAD_REQUEST, "Bookings must be in the same instructor queue and day");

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
                || !target.getSlot().getStartTime().toLocalDate().equals(lockedDay))
            throw error(HttpStatus.BAD_REQUEST, "Bookings must be in the same instructor queue and day");
        if (!state(source).equals("Approved") || !state(target).equals("Approved")
                || !"VALID".equals(reviewResult(source)) || !"VALID".equals(reviewResult(target)))
            throw error(HttpStatus.CONFLICT, "Only waiting bookings can swap scheduled time slots");

        Long sourceSlotId = source.getSlot().getId();
        Long targetSlotId = target.getSlot().getId();
        if (sourceSlotId.equals(targetSlotId))
            throw error(HttpStatus.CONFLICT, "Bookings already use the same time slot");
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
        for (int i = 0; i < rows.size(); i++)
            rows.get(i).setQueueOrder(i);
    }

    public BookingResponse review(UUID reviewer, Long id, ReviewRequest req) {
        Booking initial = bookings.findById(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Booking not found"));
        UUID instructor = initial.getSlot().getInstructor().getId();
        accounts.lockById(instructor).orElseThrow();
        Booking b = lock(id);
        String result = req.getResult().trim().toUpperCase(Locale.ROOT);
        if (!List.of("VALID", "INVALID", "DUPLICATE", "FAKE").contains(result))
            throw error(HttpStatus.BAD_REQUEST, "Unknown review result");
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
            if (!current.equals("Approved") || !b.getSlot().getStartTime().toLocalDate().equals(t.toLocalDate())
                    || !"VALID".equals(reviewResult(b))
                    || queue(instructor).stream().anyMatch(x -> List.of("Ongoing", "Paused").contains(state(x))))
                throw error(HttpStatus.CONFLICT, "Cannot start consultation");
            var first = queue(instructor).stream().filter(x -> state(x).equals("Approved")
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
        } else
            throw error(HttpStatus.CONFLICT, "Invalid session transition");
        recalculate(instructor, b.getSlot().getStartTime().toLocalDate(), action);
        return response(b);
    }

    public void recalculate(UUID instructor, LocalDate day, String reason) {
        LocalDateTime cursor = null;
        LocalDateTime t = now();
        for (Booking b : queue(instructor)) {
            if (!b.getSlot().getStartTime().toLocalDate().equals(day))
                continue;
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
}