package cit.appdev.wilq.account.service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import cit.appdev.wilq.account.entity.Account;
import cit.appdev.wilq.account.entity.RoleName;
import cit.appdev.wilq.account.repository.AccountRepository;
import cit.appdev.wilq.account.repository.RoleRepository;
import cit.appdev.wilq.studentgroup.entity.StudentGroup;
import cit.appdev.wilq.studentgroup.repository.StudentGroupRepository;
import cit.appdev.wilq.student.entity.Student;
import cit.appdev.wilq.student.repository.StudentRepository;
import cit.appdev.wilq.groupmember.repository.GroupMemberRepository;
import cit.appdev.wilq.groupmember.mapper.GroupMemberMapper;

@Service
public class AccountProvisioningService {

    @Autowired
    private AccountRepository accountRepository;

    @Autowired
    private RoleRepository roleRepository;

    @Autowired
    private StudentGroupRepository studentGroupRepository;

    @Autowired
    private StudentRepository studentRepository;

    @Autowired
    private GroupMemberRepository groupMemberRepository;

    // Deployment-only import. There is no HTTP account provisioning endpoint.
    @Transactional(rollbackFor = IOException.class)
    public void importAccounts(Path file) throws IOException {
        Properties properties = new Properties();

        try (var reader = Files.newBufferedReader(file)) {
            properties.load(reader);
        }

        for (String key : properties.stringPropertyNames().stream()
                .filter(name -> name.startsWith("account.") && name.endsWith(".role")).sorted().toList()) {
            String prefix = key.substring(0, key.length() - "role".length());
            String username = required(properties, prefix + "username");
            RoleName roleName = RoleName.valueOf(required(properties, key));
            String passwordHash = required(properties, prefix + "passwordHash");

            if (!passwordHash.matches("\\$2[aby]\\$1[0-6]\\$[./A-Za-z0-9]{53}")) {
                throw new IllegalArgumentException("Provisioning requires a BCrypt password hash with cost 10-16");
            }

            Account account = accountRepository.findByUsername(username).orElse(null);

            if (account == null) {
                account = accountRepository.save(Account.builder()
                        .username(username)
                        .password(passwordHash)
                        .role(roleRepository.findByRoleName(roleName).orElseThrow())
                        .build());
            } else if (account.getRole().getRoleName() != roleName) {
                throw new IllegalStateException("Provisioning cannot change an existing account role");
            }

            if (roleName == RoleName.STUDENT_GROUP) {
                provisionGroup(properties, prefix, account);
            }
        }
    }

    private void provisionGroup(Properties properties, String prefix, Account account) {
        StudentGroup studentGroup = studentGroupRepository.findByAccount_Id(account.getId()).orElse(null);

        if (studentGroup == null) {
            studentGroup = new StudentGroup();
            studentGroup.setAccount(account);
            studentGroup.setGroupName(required(properties, prefix + "groupName"));
            studentGroup.setProjectType(required(properties, prefix + "projectType"));
            studentGroup.setProgram(properties.getProperty(prefix + "program"));
            studentGroup.setSection(properties.getProperty(prefix + "section"));
            studentGroup.setEmail(properties.getProperty(prefix + "email"));
            studentGroup = studentGroupRepository.save(studentGroup);
        }

        for (String key : properties.stringPropertyNames().stream()
                .filter(name -> name.startsWith(prefix + "member.") && name.endsWith(".studentNumber"))
                .sorted().toList()) {
            String memberPrefix = key.substring(0, key.length() - "studentNumber".length());
            String studentNumber = required(properties, key);
            Student student = studentRepository.findById(studentNumber).orElse(null);

            if (student == null) {
                student = new Student();
                student.setStudentNumber(studentNumber);
                student.setFirstName(required(properties, memberPrefix + "firstName"));
                student.setLastName(required(properties, memberPrefix + "lastName"));
                student.setEmail(required(properties, memberPrefix + "email"));
                student = studentRepository.save(student);
            }

            var existingMember = groupMemberRepository.findByStudent_StudentNumber(studentNumber);
            if (existingMember.isPresent()) {
                if (!existingMember.get().getStudentGroup().getId().equals(studentGroup.getId())) {
                    throw new IllegalStateException("Student already belongs to another group");
                }
                continue;
            }

            boolean leader = Boolean.parseBoolean(properties.getProperty(memberPrefix + "leader", "false"));
            if (leader && groupMemberRepository.findByStudentGroup_IdAndIsLeaderTrue(studentGroup.getId()).isPresent()) {
                throw new IllegalStateException("A group may have only one leader");
            }

            groupMemberRepository.save(GroupMemberMapper.toEntity(studentGroup, student, leader));
        }
    }

    private static String required(Properties properties, String key) {
        String value = properties.getProperty(key);

        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("Missing provisioning property: " + key);
        }

        return value.trim();
    }
}
