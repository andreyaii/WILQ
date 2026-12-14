package cit.appdev.wilq.service.group_member;

import cit.appdev.wilq.service.studentgroup.StudentGroupService;
import cit.appdev.wilq.service.student.StudentService;
import cit.appdev.wilq.dto.request.groupmember.GroupMemberRequest;
import cit.appdev.wilq.dto.response.GroupMemberResponse;
import cit.appdev.wilq.exception.GroupProfileIncompleteException;
import cit.appdev.wilq.entity.student.Student;
import cit.appdev.wilq.entity.studentgroup.StudentGroup;
import cit.appdev.wilq.mapper.GroupMemberMapper;
import cit.appdev.wilq.repository.account.AccountRepository;
import cit.appdev.wilq.repository.groupmember.GroupMemberRepository;

import java.util.Locale;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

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

    private StudentGroup lock(Long groupId) {
        StudentGroup group = groups.findGroupById(groupId);
        accounts.lockById(group.getAccount().getId()).orElseThrow();
        return group;
    }

    public void remove(Long groupId, Long memberId) {
        lock(groupId);
        var membership = members.findById(memberId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Group member not found"));
        if (!membership.getStudentGroup().getId().equals(groupId))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Member belongs to another group");
        if (membership.isLeader())
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The group leader cannot be removed");
        members.delete(membership);
    }

    public GroupMemberResponse add(Long groupId, GroupMemberRequest request) {
        StudentGroup group = lock(groupId);
        if (!isProfileComplete(group)) {
            throw new GroupProfileIncompleteException();
        }
        if (members.findByStudentGroup_Id(groupId).stream().filter(member -> !member.isLeader()).count() >= 4) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A group can have at most four additional members");
        }
        String studentNumber = request.getStudentNumber().trim().toUpperCase(Locale.ROOT);
        if (members.existsByStudent_StudentNumber(studentNumber)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Student already belongs to a group");
        }
        Student student = students.saveProfile(request);
        return GroupMemberMapper
                .toResponse(members.save(GroupMemberMapper.toEntity(group, student, false)));
    }

    private boolean isProfileComplete(StudentGroup group) {
        if (group.getGroupName() == null || group.getGroupName().isBlank()) return false;
        if (group.getProgram() == null || group.getProgram().isBlank()) return false;
        if (!"Not applicable".equals(group.getProgram())
                && ("BSCS".equals(group.getProgram()) || "BSIT".equals(group.getProgram()))
                && (group.getSection() == null || group.getSection().isBlank())) return false;
        return members.findByStudentGroup_IdAndIsLeaderTrue(group.getId())
                .map(m -> {
                    Student student = m.getStudent();
                    return student != null
                            && student.getStudentNumber() != null && !student.getStudentNumber().isBlank()
                            && student.getFirstName() != null && !student.getFirstName().isBlank()
                            && student.getLastName() != null && !student.getLastName().isBlank()
                            && student.getEmail() != null && !student.getEmail().isBlank();
                })
                .orElse(false);
    }

}