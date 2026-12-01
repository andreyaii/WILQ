package cit.appdev.wilq.booking.controller;
import cit.appdev.wilq.booking.dto.request.BookingRequest;
import cit.appdev.wilq.groupmember.dto.request.GroupMemberRequest;
import cit.appdev.wilq.auth.dto.request.LoginRequest;
import cit.appdev.wilq.account.dto.request.PasswordRequest;
import cit.appdev.wilq.auth.dto.request.RefreshRequest;
import cit.appdev.wilq.auth.dto.request.RegisterRequest;
import cit.appdev.wilq.booking.dto.request.ReviewRequest;
import cit.appdev.wilq.slot.dto.request.SlotRequest;
import cit.appdev.wilq.account.dto.request.StaffAccountRequest;
import cit.appdev.wilq.studentgroup.dto.request.StudentGroupRequest;
import cit.appdev.wilq.student.dto.request.StudentRequest;
import cit.appdev.wilq.account.dto.response.AccountResponse;
import cit.appdev.wilq.auth.dto.response.AuthResponse;
import cit.appdev.wilq.booking.dto.response.BookingResponse;
import cit.appdev.wilq.dashboard.dto.response.DashboardResponse;
import cit.appdev.wilq.groupmember.dto.response.GroupMemberResponse;
import cit.appdev.wilq.slot.dto.response.SlotResponse;
import cit.appdev.wilq.studentgroup.dto.response.StudentGroupResponse;
import cit.appdev.wilq.student.dto.response.StudentResponse;
import cit.appdev.wilq.security.AuthenticatedAccount;
import cit.appdev.wilq.booking.service.BookingService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.*;
@RestController
public class BookingController {
    @Autowired private BookingService service;
    @GetMapping("/student/slots") public List<SlotResponse> slots(){return service.available();}
    @GetMapping("/student/bookings") public List<BookingResponse> mine(@AuthenticationPrincipal AuthenticatedAccount a){return service.mine(a.id());}
    @PostMapping("/student/bookings") public BookingResponse book(@AuthenticationPrincipal AuthenticatedAccount a,@Valid @RequestBody BookingRequest r){return service.book(a.id(),r);}
    @GetMapping("/nas/bookings") public List<BookingResponse> all(){return service.all();}
    @PostMapping("/nas/bookings/{id}/review") public BookingResponse review(@AuthenticationPrincipal AuthenticatedAccount a,@PathVariable Long id,@Valid @RequestBody ReviewRequest r){return service.review(a.id(),id,r);}
    @DeleteMapping("/nas/bookings/{id}") public BookingResponse remove(@AuthenticationPrincipal AuthenticatedAccount a,@PathVariable Long id,@RequestParam String reason){return service.remove(a.id(),id,reason);}
    @PostMapping("/instructor/slots") public SlotResponse open(@AuthenticationPrincipal AuthenticatedAccount a,@Valid @RequestBody SlotRequest r){return service.openSlot(a.id(),r);}
    @GetMapping("/instructor/slots") public List<SlotResponse> instructorSlots(@AuthenticationPrincipal AuthenticatedAccount a){return service.instructorSlots(a.id());}
    @GetMapping("/instructor/bookings") public List<BookingResponse> queue(@AuthenticationPrincipal AuthenticatedAccount a){return service.instructorQueue(a.id());}
    @PostMapping("/instructor/bookings/{id}/{action}") public BookingResponse action(@AuthenticationPrincipal AuthenticatedAccount a,@PathVariable Long id,@PathVariable String action){return service.transition(a.id(),id,action);}
}