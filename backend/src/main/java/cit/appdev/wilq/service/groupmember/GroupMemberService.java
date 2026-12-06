package cit.appdev.wilq.service.groupmember;

import cit.appdev.wilq.service.studentgroup.StudentGroupService;
import cit.appdev.wilq.service.student.StudentService;
import cit.appdev.wilq.dto.request.groupmember.GroupMemberRequest;
import cit.appdev.wilq.dto.response.GroupMemberResponse;
import cit.appdev.wilq.entity.groupmember.GroupMember;
import cit.appdev.wilq.entity.student.Student;
import cit.appdev.wilq.entity.studentgroup.StudentGroup;
import cit.appdev.wilq.mapper.GroupMemberMapper;
import cit.appdev.wilq.repository.account.AccountRepository;
import cit.appdev.wilq.repository.groupmember.GroupMemberRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.util.*;

@Service
@Transactional
public class GroupMemberService {
    @Autowired
    private GroupMemberRepository members;
    @Autowired
    private StudentGroupService groups;
    @Autowired
    private StudentService students;
    @Autowired
    private AccountRepository accounts;

    public List<GroupMemberResponse> all(Long groupId) {
        groups.find(groupId);
        return members.findByStudentGroup_Id(groupId).stream().map(GroupMemberMapper::toResponse).toList();
    }

    private StudentGroup lock(Long groupId) {
        StudentGroup group = groups.find(groupId);
        accounts.lockById(group.getAccount().getId()).orElseThrow();
        return group;
    }

    public GroupMemberResponse add(Long groupId, GroupMemberRequest request) {
        StudentGroup group = lock(groupId);
        if (members.findByStudentGroup_Id(groupId).stream().filter(member -> !member.isLeader()).count() >= 4)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A group can have at most four additional members");
        Student student = students.find(request.getStudentNumber());
        if (members.existsByStudent_StudentNumber(student.getStudentNumber()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Student already belongs to a group");
        if (request.isLeader() && members.findByStudentGroup_IdAndIsLeaderTrue(groupId).isPresent())
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Group already has a leader");
        return GroupMemberMapper.toResponse(members.save(GroupMemberMapper.toEntity(group, student, request.isLeader())));
    }

    private GroupMember find(Long groupId, Long memberId) {
        GroupMember member = members.findById(memberId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Member not found"));
        if (!member.getStudentGroup().getId().equals(groupId))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Member not found");
        return member;
    }

    public GroupMemberResponse leader(Long groupId, Long memberId) {
        lock(groupId);
        GroupMember next = find(groupId, memberId);
        members.findByStudentGroup_IdAndIsLeaderTrue(groupId).ifPresent(m -> m.setLeader(false));
        next.setLeader(true);
        return GroupMemberMapper.toResponse(next);
    }

    public void remove(Long groupId, Long memberId) {
        lock(groupId);
        members.delete(find(groupId, memberId));
    }
}