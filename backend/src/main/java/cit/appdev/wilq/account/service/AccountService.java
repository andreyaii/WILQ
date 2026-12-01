package cit.appdev.wilq.account.service;
import cit.appdev.wilq.account.entity.Account;
import cit.appdev.wilq.booking.entity.Booking;
import cit.appdev.wilq.booking.entity.BookingReview;
import cit.appdev.wilq.booking.entity.BookingStatus;
import cit.appdev.wilq.consultation.entity.ConsultationSession;
import cit.appdev.wilq.groupmember.entity.GroupMember;
import cit.appdev.wilq.queue.entity.QueueUpdate;
import cit.appdev.wilq.auth.entity.RefreshToken;
import cit.appdev.wilq.account.entity.Role;
import cit.appdev.wilq.account.entity.RoleName;
import cit.appdev.wilq.slot.entity.Slot;
import cit.appdev.wilq.student.entity.Student;
import cit.appdev.wilq.studentgroup.entity.StudentGroup;
import cit.appdev.wilq.account.repository.AccountRepository;
import cit.appdev.wilq.booking.repository.BookingRepository;
import cit.appdev.wilq.booking.repository.BookingReviewRepository;
import cit.appdev.wilq.booking.repository.BookingStatusRepository;
import cit.appdev.wilq.consultation.repository.ConsultationSessionRepository;
import cit.appdev.wilq.groupmember.repository.GroupMemberRepository;
import cit.appdev.wilq.queue.repository.QueueUpdateRepository;
import cit.appdev.wilq.auth.repository.RefreshTokenRepository;
import cit.appdev.wilq.account.repository.RoleRepository;
import cit.appdev.wilq.slot.repository.SlotRepository;
import cit.appdev.wilq.studentgroup.repository.StudentGroupRepository;
import cit.appdev.wilq.student.repository.StudentRepository;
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
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.util.*;
@Service
@Transactional
public class AccountService {
    @Autowired private AccountRepository accounts;
    @Autowired private RoleRepository roles;
    @Autowired private RefreshTokenRepository tokens;
    @Autowired private PasswordEncoder encoder;
    private AccountResponse response(Account a){return new AccountResponse(a.getId(),a.getUsername(),a.getRole().getRoleName());}
    public AccountResponse get(UUID id){return response(accounts.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Account not found")));}
    public List<AccountResponse> all(){return accounts.findAll().stream().map(this::response).toList();}
    public AccountResponse create(StaffAccountRequest request){
        if(accounts.findByUsername(request.username()).isPresent())throw new ResponseStatusException(HttpStatus.CONFLICT,"Username already exists");
        if(request.role()==RoleName.STUDENT_GROUP)throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Use group registration");
        return response(accounts.save(Account.builder().username(request.username()).password(encoder.encode(request.password())).role(roles.findByRoleName(request.role()).orElseThrow()).build()));
    }
    public void password(UUID id,PasswordRequest request){
        Account a=accounts.lockById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Account not found"));
        if(!encoder.matches(request.currentPassword(),a.getPassword()))throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Current password is incorrect");
        a.setPassword(encoder.encode(request.newPassword()));tokens.revokeAllByAccountId(id);
    }
}