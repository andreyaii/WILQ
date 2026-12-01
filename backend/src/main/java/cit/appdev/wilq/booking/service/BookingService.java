package cit.appdev.wilq.booking.service;

import cit.appdev.wilq.account.entity.Account;
import cit.appdev.wilq.booking.entity.Booking;
import cit.appdev.wilq.booking.entity.BookingReview;
import cit.appdev.wilq.booking.entity.BookingStatus;
import cit.appdev.wilq.consultation.entity.ConsultationSession;
import cit.appdev.wilq.queue.entity.QueueUpdate;
import cit.appdev.wilq.slot.entity.Slot;
import cit.appdev.wilq.studentgroup.entity.StudentGroup;
import cit.appdev.wilq.account.repository.AccountRepository;
import cit.appdev.wilq.booking.repository.BookingRepository;
import cit.appdev.wilq.booking.repository.BookingReviewRepository;
import cit.appdev.wilq.booking.repository.BookingStatusRepository;
import cit.appdev.wilq.consultation.repository.ConsultationSessionRepository;
import cit.appdev.wilq.queue.repository.QueueUpdateRepository;
import cit.appdev.wilq.slot.repository.SlotRepository;
import cit.appdev.wilq.studentgroup.repository.StudentGroupRepository;
import cit.appdev.wilq.booking.dto.request.BookingRequest;
import cit.appdev.wilq.booking.dto.request.ReviewRequest;
import cit.appdev.wilq.slot.dto.request.SlotRequest;
import cit.appdev.wilq.booking.dto.response.BookingResponse;
import cit.appdev.wilq.slot.dto.response.SlotResponse;
import cit.appdev.wilq.booking.mapper.BookingMapper;
import cit.appdev.wilq.slot.mapper.SlotMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.time.*;
import java.util.*;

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
        return ACTIVE.contains(state(b));
    }

    private List<Booking> queue(UUID instructor) {
        return bookings.findBySlot_Instructor_IdOrderBySlot_StartTimeAsc(instructor);
    }

    private BookingResponse response(Booking b) {
        Integer pos = null;
        if (active(b)) {
            int i = 0;
            for (Booking row : queue(b.getSlot().getInstructor().getId())) {
                if (active(row) && row.getSlot().getStartTime().toLocalDate()
                        .equals(b.getSlot().getStartTime().toLocalDate())) {
                    i++;
                    if (row.getId().equals(b.getId())) {
                        pos = i;
                        break;
                    }
                }
            }
        }
        return BookingMapper.toResponse(b, pos);
    }

    public List<SlotResponse> available() {
        return slots.findByOpenTrueAndStartTimeAfterOrderByStartTimeAsc(now()).stream()
                .filter(s -> !bookings.existsBySlot_IdAndStatus_StatusNameIn(s.getId(), ACTIVE))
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
        return slots.findByInstructor_IdOrderByStartTimeAsc(id).stream().map(s -> SlotMapper.toResponse(s,
                s.isOpen() && !bookings.existsBySlot_IdAndStatus_StatusNameIn(s.getId(), ACTIVE))).toList();
    }

    public BookingResponse book(UUID accountId, BookingRequest req) {
        StudentGroup g = group(accountId);
        Slot initial = slots.findById(req.getSlotId()).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Slot not found"));
        accounts.lockById(initial.getInstructor().getId()).orElseThrow();
        accounts.lockById(accountId).orElseThrow();
        Slot s = slots.lockById(req.getSlotId()).orElseThrow();
        if (!s.isOpen() || !s.getStartTime().isAfter(now())
                || bookings.existsBySlot_IdAndStatus_StatusNameIn(s.getId(), ACTIVE))
            throw error(HttpStatus.CONFLICT, "Slot unavailable");
        if (bookings.findByStudentGroup_IdOrderBySubmittedAtDesc(g.getId()).stream().anyMatch(
                b -> active(b) && b.getSlot().getStartTime().toLocalDate().equals(s.getStartTime().toLocalDate())))
            throw error(HttpStatus.CONFLICT, "Group already has a booking on this day");
        Booking b = BookingMapper.toEntity(req, g, s, status("Approved"));
        b.setReference("WILQ-" + UUID.randomUUID());
        b.setSubmittedAt(now());
        b.setExpectedStartTime(s.getStartTime());
        bookings.saveAndFlush(b);
        recalculate(s.getInstructor().getId(), s.getStartTime().toLocalDate(), "Booking created");
        return response(b);
    }

    public List<BookingResponse> mine(UUID id) {
        return bookings.findByStudentGroup_IdOrderBySubmittedAtDesc(group(id).getId()).stream().map(this::response)
                .toList();
    }

    public List<BookingResponse> all() {
        return bookings.findAllByOrderBySubmittedAtDesc().stream().map(this::response).toList();
    }

    public List<BookingResponse> instructorQueue(UUID id) {
        return queue(id).stream().map(this::response).toList();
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
        return response(b);
    }

    public BookingResponse remove(UUID reviewer, Long id, String reason) {
        Booking initial = bookings.findById(id).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Booking not found"));
        UUID instructor = initial.getSlot().getInstructor().getId();
        accounts.lockById(instructor).orElseThrow();
        Booking b = lock(id);
        if (!state(b).equals("Approved"))
            throw error(HttpStatus.CONFLICT, "Only waiting bookings may be removed");
        var previous = reviews.findByBooking_IdOrderByReviewedAtDesc(id);
        if (previous.isEmpty() || previous.getFirst().getReviewResult().equals("VALID"))
            throw error(HttpStatus.CONFLICT, "Review the booking as invalid first");
        if (reason == null || reason.isBlank() || reason.length() > 255)
            throw error(HttpStatus.BAD_REQUEST, "Removal reason required (maximum 255 characters)");
        b.setStatus(status("Removed"));
        b.setDeleted(true);
        b.setDeletedAt(now());
        b.setDeletionReason(reason);
        recalculate(instructor, b.getSlot().getStartTime().toLocalDate(), "Invalid booking removed");
        return response(b);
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
                    || queue(instructor).stream().anyMatch(x -> List.of("Ongoing", "Paused").contains(state(x))))
                throw error(HttpStatus.CONFLICT, "Cannot start consultation");
            var first = queue(instructor).stream().filter(x -> state(x).equals("Approved")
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
            if (!active(b))
                continue;
            if (s != null) {
                long paused = s.getPausedSeconds()
                        + (s.isPaused() ? Math.max(0, Duration.between(s.getPausedAt(), t).getSeconds()) : 0);
                cursor = s.getActualStart().plusSeconds(duration + paused);
                if (cursor.isBefore(t))
                    cursor = t;
                continue;
            }
            LocalDateTime next = cursor == null ? b.getSlot().getStartTime() : cursor;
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