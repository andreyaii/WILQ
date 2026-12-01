package cit.appdev.wilq.groupmember.controller;
import cit.appdev.wilq.groupmember.service.GroupMemberService;
import cit.appdev.wilq.groupmember.dto.request.GroupMemberRequest;
import cit.appdev.wilq.groupmember.dto.response.GroupMemberResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;
import java.util.List;
@RestController
@RequestMapping("/admin/groups/{groupId}/members")
public class GroupMemberController {
    @Autowired private GroupMemberService service;
    @GetMapping public List<GroupMemberResponse> all(@PathVariable Long groupId){return service.all(groupId);}
    @PostMapping public GroupMemberResponse add(@PathVariable Long groupId,@Valid @RequestBody GroupMemberRequest request){return service.add(groupId,request);}
    @PutMapping("/{id}/leader") public GroupMemberResponse leader(@PathVariable Long groupId,@PathVariable Long id){return service.leader(groupId,id);}
    @DeleteMapping("/{id}") @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT) public void remove(@PathVariable Long groupId,@PathVariable Long id){service.remove(groupId,id);}
}