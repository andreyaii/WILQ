
package cit.appdev.wilq.studentgroup.service;

import java.util.List;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import cit.appdev.wilq.account.repository.AccountRepository;
import cit.appdev.wilq.account.entity.Account;
import cit.appdev.wilq.studentgroup.dto.request.StudentGroupRequest;
import cit.appdev.wilq.studentgroup.dto.response.StudentGroupResponse;
import cit.appdev.wilq.studentgroup.entity.StudentGroup;
import cit.appdev.wilq.studentgroup.mapper.StudentGroupMapper;
import cit.appdev.wilq.studentgroup.repository.StudentGroupRepository;
import cit.appdev.wilq.studentgroup.repository.GroupMemberRepository;

@Service
@Transactional
public class StudentGroupService {

    @Autowired
    private StudentGroupRepository studentGroupRepository;

    @Autowired
    private AccountRepository accountRepository;

    @Autowired
    private GroupMemberRepository groupMemberRepository;

    // Retrieve all student groups
    public List<StudentGroupResponse> getAllGroups() {
        return studentGroupRepository.findAll().stream()
                .map(StudentGroupMapper::toResponse)
                .toList();
    }

    // Find student group entity
    public StudentGroup findGroup(Long groupId) {
        return studentGroupRepository.findById(groupId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Student group not found"));
    }

    // Retrieve student group by ID
    public StudentGroupResponse getGroupById(Long groupId) {
        return StudentGroupMapper.toResponse(findGroup(groupId));
    }

    // Retrieve student group by account ID
    public StudentGroupResponse getGroupByAccountId(UUID accountId) {
        return studentGroupRepository.findByAccount_Id(accountId)
                .map(StudentGroupMapper::toResponse)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Student group not found"));
    }

    // Create student group
    public StudentGroupResponse createGroup(StudentGroupRequest request) {

        Account account = accountRepository.findById(request.getAccountId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Account not found"));

        if (!"STUDENT".equalsIgnoreCase(account.getRole().getRoleName())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only student accounts can have a group");
        }

        if (studentGroupRepository
                .findByAccount_Id(request.getAccountId()).isPresent()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Account already has a student group");
        }

        StudentGroup studentGroup =
                StudentGroupMapper.toEntity(request, account);

        return StudentGroupMapper.toResponse(
                studentGroupRepository.save(studentGroup));
    }

    // Update student group
    public StudentGroupResponse updateGroup(
            Long groupId, StudentGroupRequest request) {

        StudentGroup studentGroup = findGroup(groupId);

        if (!studentGroup.getAccount().getId().equals(request.getAccountId())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Group account cannot be changed");
        }

        return StudentGroupMapper.toResponse(
                studentGroupRepository.save(
                        StudentGroupMapper.updateEntity(studentGroup, request)));
    }

    // Delete student group
    public void deleteGroup(Long groupId) {

        StudentGroup studentGroup = findGroup(groupId);

        if (!groupMemberRepository.findByStudentGroup_Id(groupId).isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Remove group members before deleting the group");
        }

        studentGroupRepository.delete(studentGroup);
    }
}
