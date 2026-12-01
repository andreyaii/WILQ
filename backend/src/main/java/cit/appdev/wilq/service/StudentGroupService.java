package cit.appdev.wilq.service;
import cit.appdev.wilq.dto.request.StudentGroupRequest;
import cit.appdev.wilq.dto.response.StudentGroupResponse;
import cit.appdev.wilq.entity.*;
import cit.appdev.wilq.mapper.StudentGroupMapper;
import cit.appdev.wilq.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.util.*;
@Service
@Transactional
public class StudentGroupService {
    @Autowired private StudentGroupRepository groups;
    @Autowired private GroupMemberRepository members;
    @Autowired private AccountRepository accounts;
    public StudentGroup find(Long id){return groups.findById(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Group not found"));}
    private StudentGroupResponse response(StudentGroup group){return StudentGroupMapper.toResponse(group,members.findByStudentGroup_Id(group.getId()));}
    public List<StudentGroupResponse> all(){return groups.findAll().stream().map(this::response).toList();}
    public StudentGroupResponse mine(UUID id){return response(groups.findByAccount_Id(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Group not found")));}
    public StudentGroupResponse get(Long id){return response(find(id));}
    public StudentGroupResponse create(UUID accountId,StudentGroupRequest request){
        Account account=accounts.lockById(accountId).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Account not found"));
        if(account.getRole().getRoleName()!=RoleName.STUDENT_GROUP||groups.findByAccount_Id(accountId).isPresent())throw new ResponseStatusException(HttpStatus.CONFLICT,"Account cannot own another group");
        return response(groups.save(StudentGroupMapper.toEntity(request,account)));
    }
    public StudentGroupResponse update(Long id,StudentGroupRequest request){return response(groups.save(StudentGroupMapper.updateEntity(find(id),request)));}
    public StudentGroupResponse updateMine(UUID id,StudentGroupRequest request){
        accounts.lockById(id).orElseThrow();
        StudentGroup group=groups.findByAccount_Id(id).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Group not found"));
        return response(groups.save(StudentGroupMapper.updateEntity(group,request)));
    }
}