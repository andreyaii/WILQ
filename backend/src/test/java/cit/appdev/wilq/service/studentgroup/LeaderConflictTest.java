package cit.appdev.wilq.service.studentgroup;

import cit.appdev.wilq.dto.request.student.StudentRequest;
import cit.appdev.wilq.dto.request.studentgroup.StudentGroupRequest;
import cit.appdev.wilq.entity.account.Account;
import cit.appdev.wilq.entity.groupmember.GroupMember;
import cit.appdev.wilq.entity.student.Student;
import cit.appdev.wilq.entity.studentgroup.StudentGroup;
import cit.appdev.wilq.exception.ApiExceptionHandler;
import cit.appdev.wilq.exception.LeaderConflictException;
import cit.appdev.wilq.repository.account.AccountRepository;
import cit.appdev.wilq.repository.groupmember.GroupMemberRepository;
import cit.appdev.wilq.repository.studentgroup.StudentGroupRepository;
import cit.appdev.wilq.service.student.StudentService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class LeaderConflictTest {
    @Mock StudentGroupRepository groups;
    @Mock GroupMemberRepository members;
    @Mock AccountRepository accounts;
    @Mock StudentService students;
    @InjectMocks StudentGroupService service;

    private LeaderConflictException conflict(boolean sameIdentity, boolean sameGroup) {
        UUID account = UUID.randomUUID();
        StudentGroup group = new StudentGroup();
        group.setId(1L);
        StudentGroup other = new StudentGroup();
        other.setId(2L);
        Student student = new Student();
        student.setStudentNumber("A");
        student.setFirstName("First");
        student.setLastName("Last");
        GroupMember member = new GroupMember();
        member.setStudentGroup(sameGroup ? group : other);
        member.setStudent(student);
        member.setLeader(!sameGroup);
        StudentGroupRequest request = mock(StudentGroupRequest.class);
        StudentRequest leader = mock(StudentRequest.class);
        when(request.getLeader()).thenReturn(leader);
        when(accounts.lockById(account)).thenReturn(Optional.of(mock(Account.class)));
        when(groups.findByAccount_Id(account)).thenReturn(Optional.of(group));
        when(students.normalizedNumber(leader)).thenReturn("A");
        when(members.findByStudent_StudentNumber("A")).thenReturn(Optional.of(member));
        Student owner = new Student();
        owner.setStudentNumber("B");
        when(students.emailOwner(leader)).thenReturn(Optional.of(sameIdentity ? student : owner));
        if (sameIdentity && !sameGroup) {
            when(leader.getFirstName()).thenReturn(" first ");
            when(leader.getLastName()).thenReturn("LAST");
        }
        var failure = assertThrows(LeaderConflictException.class, () -> service.updateMyGroup(account, request));
        verify(groups, never()).save(any());
        verify(students, never()).saveProfile(any());
        verify(members, never()).save(any());
        return failure;
    }

    @Test void completeMatchUsesOnlySectionError() {
        var error = conflict(true, false);
        assertEquals("LEADER_ALREADY_IN_ANOTHER_GROUP", error.code());
        assertTrue(error.fieldErrors().isEmpty());
    }

    @Test void anotherGroupsSavedLeaderReturnsOneSectionConflictOnFirstSave() {
        var response = new ApiExceptionHandler().leaderConflict(conflict(true, false));
        assertEquals(409, response.getStatusCode().value());
        assertEquals(Map.of(
                "code", "LEADER_ALREADY_IN_ANOTHER_GROUP",
                "message", "Student already belongs to another group.",
                "fieldErrors", Map.of()), response.getBody());
    }

    @Test void differentRecordsReturnBothConflicts() {
        assertEquals(Set.of("studentNumber", "email"), conflict(false, false).fieldErrors().keySet());
    }

    @Test void sameGroupDoesNotTriggerOtherGroupMessage() {
        assertEquals(Set.of("studentNumber"), conflict(true, true).fieldErrors().keySet());
    }
}
