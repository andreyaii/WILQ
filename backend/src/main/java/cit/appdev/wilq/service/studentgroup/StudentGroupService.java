package cit.appdev.wilq.service.studentgroup;

import cit.appdev.wilq.dto.request.studentgroup.StudentGroupRequest;
import cit.appdev.wilq.dto.response.StudentGroupResponse;
import cit.appdev.wilq.entity.studentgroup.StudentGroup;
import cit.appdev.wilq.mapper.StudentGroupMapper;
import cit.appdev.wilq.repository.account.AccountRepository;
import cit.appdev.wilq.repository.groupmember.GroupMemberRepository;
import cit.appdev.wilq.repository.studentgroup.StudentGroupRepository;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.util.UUID;

@Service
@Transactional
public class StudentGroupService {

    @Autowired
    private StudentGroupRepository groups;

    @Autowired
    private GroupMemberRepository members;

    @Autowired
    private AccountRepository accounts;

    public StudentGroup findGroupById(Long id) {
        return groups.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Group not found"
                ));
    }

    private StudentGroupResponse buildResponse(StudentGroup group) {
        return StudentGroupMapper.toResponse(
                group,
                members.findByStudentGroup_Id(group.getId())
        );
    }

    public StudentGroupResponse getMyGroup(UUID id) {
        return buildResponse(
                groups.findByAccount_Id(id)
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Group not found"
                        ))
        );
    }

    public StudentGroupResponse updateMyGroup(UUID id, StudentGroupRequest request) {

        accounts.lockById(id).orElseThrow();

        StudentGroup group = groups.findByAccount_Id(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Group not found"
                ));

        return buildResponse(
                groups.save(StudentGroupMapper.updateEntity(group, request))
        );
    }
}