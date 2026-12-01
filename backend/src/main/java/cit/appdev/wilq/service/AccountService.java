package cit.appdev.wilq.service;
import cit.appdev.wilq.entity.*;
import cit.appdev.wilq.repository.*;
import cit.appdev.wilq.dto.request.*;
import cit.appdev.wilq.dto.response.AccountResponse;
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