
package cit.appdev.wilq.studentgroup.service;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import cit.appdev.wilq.studentgroup.dto.request.GroupMemberRequest;
import cit.appdev.wilq.studentgroup.dto.response.GroupMemberResponse;
import cit.appdev.wilq.studentgroup.entity.GroupMember;
import cit.appdev.wilq.studentgroup.entity.Student;
import cit.appdev.wilq.studentgroup.entity.StudentGroup;
import cit.appdev.wilq.studentgroup.mapper.GroupMemberMapper;
import cit.appdev.wilq.studentgroup.repository.GroupMemberRepository;

@Service
@Transactional
public class GroupMemberService {

    @Autowired
    private GroupMemberRepository groupMemberRepository;

    @Autowired
    private StudentService studentService;

    @Autowired
    private StudentGroupService studentGroupService;

    // Retrieve all group members
    public List<GroupMemberResponse> getAllMembers() {
        return groupMemberRepository.findAll().stream()
                .map(GroupMemberMapper::toResponse)
                .toList();
    }

    // Find group member entity
    private GroupMember findMember(Long memberId) {
        return groupMemberRepository.findById(memberId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Group member not found"));
    }

    // Retrieve group member by ID
    public GroupMemberResponse getMemberById(Long memberId) {
        return GroupMemberMapper.toResponse(findMember(memberId));
    }

    // Retrieve members of a specific group
    public List<GroupMemberResponse> getMembersByGroup(Long groupId) {

        studentGroupService.findGroup(groupId);

        return groupMemberRepository.findByStudentGroup_Id(groupId)
                .stream()
                .map(GroupMemberMapper::toResponse)
                .toList();
    }

    // Add student to a group
    public GroupMemberResponse addMember(GroupMemberRequest request) {

        StudentGroup studentGroup =
                studentGroupService.findGroup(request.getGroupId());

        Student student =
                studentService.findStudent(request.getStudentNumber());

        if (groupMemberRepository.existsByStudent_StudentNumber(
                request.getStudentNumber())) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Student already belongs to a group");
        }

        boolean isFirstMember = groupMemberRepository
                .findByStudentGroup_Id(request.getGroupId())
                .isEmpty();

        boolean leader = Boolean.TRUE.equals(request.getLeader());

        if (isFirstMember && !leader) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "The first group member must be the leader");
        }

        if (leader && groupMemberRepository
                .findByStudentGroup_IdAndIsLeaderTrue(
                        request.getGroupId())
                .isPresent()) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Group already has a leader");
        }

        GroupMember groupMember = GroupMemberMapper.toEntity(
                request, studentGroup, student);

        return GroupMemberMapper.toResponse(
                groupMemberRepository.save(groupMember));
    }

    // Assign or transfer group leadership
    public GroupMemberResponse assignLeader(Long memberId) {

        GroupMember groupMember = findMember(memberId);

        Long groupId = groupMember.getStudentGroup().getId();

        groupMemberRepository
                .findByStudentGroup_IdAndIsLeaderTrue(groupId)
                .ifPresent(currentLeader -> {

                    if (!currentLeader.getId().equals(memberId)) {
                        currentLeader.setLeader(false);
                        groupMemberRepository.save(currentLeader);
                    }
                });

        groupMember.setLeader(true);

        return GroupMemberMapper.toResponse(
                groupMemberRepository.save(groupMember));
    }

    // Remove group member
    public void removeMember(Long memberId) {

        GroupMember groupMember = findMember(memberId);

        if (groupMember.isLeader() && groupMemberRepository
                .findByStudentGroup_Id(
                        groupMember.getStudentGroup().getId())
                .size() > 1) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Assign another leader before removing this member");
        }

        groupMemberRepository.delete(groupMember);
    }
}
