package cit.appdev.wilq.controller;

import cit.appdev.wilq.dto.request.booking.BookingRequest;
import cit.appdev.wilq.dto.request.booking.EndForTodayRequest;
import cit.appdev.wilq.dto.request.booking.MoveRemainingBookingsRequest;
import cit.appdev.wilq.dto.request.booking.ReviewRequest;
import cit.appdev.wilq.dto.request.booking.QueueSwapRequest;
import cit.appdev.wilq.dto.request.slot.SlotRequest;
import cit.appdev.wilq.dto.response.BookingResponse;
import cit.appdev.wilq.dto.response.BookingVerificationResponse;
import cit.appdev.wilq.dto.response.EndForTodayResponse;
import cit.appdev.wilq.dto.response.SlotResponse;
import cit.appdev.wilq.dto.response.StudentNotificationResponse;
import cit.appdev.wilq.security.AuthenticatedAccount;
import cit.appdev.wilq.service.notification.StudentNotificationService;
import cit.appdev.wilq.service.booking.BookingService;
import jakarta.validation.Valid;

import java.time.LocalDate;
import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class BookingController {
    @Autowired
    private BookingService service;

    @Autowired
    private StudentNotificationService notifications;

    @GetMapping("/student/notifications")
    public List<StudentNotificationResponse> notifications(@AuthenticationPrincipal AuthenticatedAccount account) {
        return notifications.list(account.id());
    }

    @PutMapping("/student/notifications/{id}/read")
    public StudentNotificationResponse markNotificationRead(
            @AuthenticationPrincipal AuthenticatedAccount account,
            @PathVariable Long id) {
        return notifications.markRead(account.id(), id);
    }

    @GetMapping("/student/slots")
    public List<SlotResponse> slots() {
        return service.available();
    }

    @GetMapping("/student/bookings")
    public List<BookingResponse> mine(@AuthenticationPrincipal AuthenticatedAccount a) {
        return service.mine(a.id());
    }

    @PostMapping("/student/bookings")
    public BookingResponse book(@AuthenticationPrincipal AuthenticatedAccount a, @Valid @RequestBody BookingRequest r) {
        return service.book(a.id(), r);
    }

    @DeleteMapping("/student/bookings/{id}")
    public BookingResponse cancel(@AuthenticationPrincipal AuthenticatedAccount a, @PathVariable Long id) {
        return service.cancel(a.id(), id);
    }

    @GetMapping("/nas/bookings")
    public List<BookingResponse> all() {
        return service.all();
    }

    @GetMapping("/nas/bookings/verification/{reference}")
    public BookingVerificationResponse verifyNasBooking(@PathVariable String reference) {
        return service.verifyForNas(reference);
    }

    @PostMapping("/nas/bookings/{id}/review")
    public BookingResponse review(@AuthenticationPrincipal AuthenticatedAccount a, @PathVariable Long id,
            @Valid @RequestBody ReviewRequest r) {
        return service.review(a.id(), id, r);
    }

    @DeleteMapping("/nas/bookings/{id}")
    public BookingResponse remove(@AuthenticationPrincipal AuthenticatedAccount a, @PathVariable Long id,
            @RequestParam String reason) {
        return service.remove(a.id(), id, reason);
    }

    @PostMapping("/nas/bookings/swap")
    public List<BookingResponse> swap(@Valid @RequestBody QueueSwapRequest request) {
        return service.swapScheduledSlots(request.sourceId(), request.targetId());
    }

    @PostMapping("/instructor/slots")
    public SlotResponse open(@AuthenticationPrincipal AuthenticatedAccount a, @Valid @RequestBody SlotRequest r) {
        return service.openSlot(a.id(), r);
    }

    @GetMapping("/instructor/slots")
    public List<SlotResponse> instructorSlots(@AuthenticationPrincipal AuthenticatedAccount a) {
        return service.instructorSlots(a.id());
    }

    @PutMapping("/instructor/slots/{id}/open")
    public SlotResponse setSlotOpen(@AuthenticationPrincipal AuthenticatedAccount a, @PathVariable Long id,
            @RequestParam boolean open) {
        return service.setSlotOpen(a.id(), id, open);
    }

    @GetMapping("/instructor/bookings")
    public List<BookingResponse> queue(@AuthenticationPrincipal AuthenticatedAccount a) {
        return service.instructorQueue(a.id());
    }

    @GetMapping("/instructor/bookings/verification/{reference}")
    public BookingVerificationResponse verifyInstructorBooking(
            @AuthenticationPrincipal AuthenticatedAccount a,
            @PathVariable String reference) {
        return service.verifyForInstructor(a.id(), reference);
    }

    @PostMapping("/instructor/bookings/move-remaining")
    public List<BookingResponse> moveRemaining(
            @AuthenticationPrincipal AuthenticatedAccount account,
            @Valid @RequestBody MoveRemainingBookingsRequest request) {
        return service.moveRemaining(account.id(), request.bookingIds());
    }

    @PostMapping("/instructor/end-for-today")
    public EndForTodayResponse endForToday(
            @AuthenticationPrincipal AuthenticatedAccount account,
            @Valid @RequestBody EndForTodayRequest request) {
        return service.endForToday(account.id(), request.bookingIds());
    }

    @GetMapping("/instructor/day-status")
    public boolean instructorDayStatus(
            @AuthenticationPrincipal AuthenticatedAccount account,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return service.isDayClosed(account.id(), date);
    }

    @PostMapping("/instructor/bookings/{id}/{action}")
    public BookingResponse action(@AuthenticationPrincipal AuthenticatedAccount a, @PathVariable Long id,
            @PathVariable String action) {
        return service.transition(a.id(), id, action);
    }
}