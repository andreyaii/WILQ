package cit.appdev.wilq.service.studentgroup;

import cit.appdev.wilq.dto.request.student.StudentRequest;
import cit.appdev.wilq.exception.LeaderConflictException;
import cit.appdev.wilq.dto.request.studentgroup.StudentGroupRequest;
import cit.appdev.wilq.dto.response.StudentGroupResponse;
import cit.appdev.wilq.entity.groupmember.GroupMember;
import cit.appdev.wilq.entity.student.Student;
import cit.appdev.wilq.entity.studentgroup.StudentGroup;
import cit.appdev.wilq.mapper.GroupMemberMapper;
import cit.appdev.wilq.mapper.StudentGroupMapper;
import cit.appdev.wilq.repository.account.AccountRepository;
import cit.appdev.wilq.repository.groupmember.GroupMemberRepository;
import cit.appdev.wilq.repository.studentgroup.StudentGroupRepository;
import cit.appdev.wilq.service.student.StudentService;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;


import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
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

    @Autowired
    private StudentService students;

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

        validateAcademicCombination(group, request);
        var existingLeader = members.findByStudentGroup_IdAndIsLeaderTrue(group.getId());
        validateLeader(group, request.getLeader(), existingLeader);
        groups.save(StudentGroupMapper.updateEntity(group, request));
        Student student = students.saveProfile(request.getLeader());
        if (existingLeader.isEmpty()) {
            GroupMember leader = GroupMemberMapper.toEntity(group, student, true);
            members.save(leader);
        }
        return buildResponse(group);
    }

    private void validateAcademicCombination(StudentGroup existing, StudentGroupRequest request) {
        String oldProgram = existing.getProgram();
        String oldSection = existing.getSection();
        String program = request.getProgram() == null ? null : request.getProgram().trim();
        String section = request.getSection() == null ? null : request.getSection().trim();

        boolean programChanged = !java.util.Objects.equals(oldProgram, program);
        boolean sectionChanged = !java.util.Objects.equals(oldSection, section);
        if (!programChanged && !sectionChanged) return;

        if ("Not applicable".equals(program)) {
            if (section != null && !section.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Section must be null when Program is Not applicable");
            }
            return;
        }
        if (!"BSCS".equals(program) && !"BSIT".equals(program)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Select a valid Program");
        }
        if (section == null || section.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Section is required for the selected Program");
        }
        if ("BSCS".equals(program) && !java.util.Set.of("F1", "F2", "F3").contains(section)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid section for BSCS");
        }
        if ("BSIT".equals(program) && !java.util.stream.IntStream.rangeClosed(1, 10)
                .mapToObj(i -> "G" + i).anyMatch(section::equals)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid section for BSIT");
        }
    }

    private void validateLeader(StudentGroup group, StudentRequest input, Optional<GroupMember> current) {
        String number = students.normalizedNumber(input);
        var membership = members.findByStudent_StudentNumber(number);
        var emailOwner = students.emailOwner(input);
        boolean differentOwner = emailOwner.isPresent()
                && !emailOwner.get().getStudentNumber().equals(number);
        Map<String, String> errors = new HashMap<>();

        if (current.isPresent() && !current.get().getStudent().getStudentNumber().equals(number)) {
            errors.put("studentNumber", "The saved leader’s student number cannot be changed.");
        } else if (current.isEmpty() && membership.isPresent()) {
            GroupMember member = membership.get();
            Student student = member.getStudent();
            boolean otherGroup = !member.getStudentGroup().getId().equals(group.getId());
            if (otherGroup && !differentOwner && emailOwner.isPresent()
                    && student.getFirstName().trim().equalsIgnoreCase(input.getFirstName().trim())
                    && student.getLastName().trim().equalsIgnoreCase(input.getLastName().trim())) {
                throw new LeaderConflictException(Map.of());
            }
            errors.put("studentNumber", otherGroup ? "This student already belongs to a group."
                    : "This student is already a member of your group.");
        }

        if (differentOwner) {
            errors.put("email", membership.isPresent() || students.existsByNumber(number)
                    ? "The student number and email belong to different students."
                    : "Another student uses this email address.");
        }
        if (!errors.isEmpty()) throw new LeaderConflictException(errors);
    }
}
