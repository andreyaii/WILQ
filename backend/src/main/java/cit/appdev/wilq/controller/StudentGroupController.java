package cit.appdev.wilq.controller;
import cit.appdev.wilq.service.*;
import cit.appdev.wilq.dto.request.*;
import cit.appdev.wilq.dto.response.*;
import cit.appdev.wilq.security.AuthenticatedAccount;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;
import java.util.*;
@RestController
public class StudentGroupController {
    @Autowired private StudentGroupService service;
    @GetMapping("/student/profile") public StudentGroupResponse mine(@AuthenticationPrincipal AuthenticatedAccount a){return service.mine(a.id());}
    @PutMapping("/student/profile") public StudentGroupResponse updateMine(@AuthenticationPrincipal AuthenticatedAccount a,@Valid @RequestBody StudentGroupRequest request){return service.updateMine(a.id(),request);}
    @GetMapping("/admin/groups") public List<StudentGroupResponse> all(){return service.all();}
    @GetMapping("/admin/groups/{id}") public StudentGroupResponse get(@PathVariable Long id){return service.get(id);}
    @PostMapping("/admin/groups/{accountId}") public StudentGroupResponse create(@PathVariable UUID accountId,@Valid @RequestBody StudentGroupRequest request){return service.create(accountId,request);}
    @PutMapping("/admin/groups/{id}") public StudentGroupResponse update(@PathVariable Long id,@Valid @RequestBody StudentGroupRequest request){return service.update(id,request);}
}