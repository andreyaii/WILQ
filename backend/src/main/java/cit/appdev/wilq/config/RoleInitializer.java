package cit.appdev.wilq.config;

import java.nio.file.Path;
import java.util.List;

import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;

import cit.appdev.wilq.account.entity.Role;
import cit.appdev.wilq.account.entity.RoleName;
import cit.appdev.wilq.account.repository.RoleRepository;
import cit.appdev.wilq.account.service.AccountProvisioningService;
import cit.appdev.wilq.booking.entity.BookingStatus;
import cit.appdev.wilq.booking.repository.BookingStatusRepository;

@Configuration
public class RoleInitializer {

    @Bean
    ApplicationRunner initializeRoles(RoleRepository roleRepository, BookingStatusRepository bookingStatusRepository,
            AccountProvisioningService accountProvisioningService, JdbcTemplate jdbcTemplate, Environment environment) {
        return args -> {
            Integer unsupportedAccounts = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM app.tbl_account a JOIN app.tbl_role r ON a.role_id = r.id "
                            + "WHERE r.role_name NOT IN ('NAS', 'INSTRUCTOR', 'STUDENT_GROUP')",
                    Integer.class);

            if (unsupportedAccounts != null && unsupportedAccounts > 0) {
                throw new IllegalStateException("Unsupported legacy account roles must be resolved before startup");
            }

            jdbcTemplate.update("DELETE FROM app.tbl_role WHERE role_name NOT IN ('NAS', 'INSTRUCTOR', 'STUDENT_GROUP')");

            for (RoleName roleName : RoleName.values()) {
                if (roleRepository.findByRoleName(roleName).isEmpty()) {
                    roleRepository.save(Role.builder().roleName(roleName).build());
                }
            }

            for (String statusName : List.of("Approved", "Ongoing", "Paused", "Completed", "Removed", "Cancelled")) {
                if (bookingStatusRepository.findByStatusName(statusName).isEmpty()) {
                    BookingStatus bookingStatus = new BookingStatus();
                    bookingStatus.setStatusName(statusName);
                    bookingStatusRepository.save(bookingStatus);
                }
            }

            String accountsFile = environment.getProperty("WILQ_ACCOUNTS_FILE");
            if (accountsFile != null && !accountsFile.isBlank()) {
                accountProvisioningService.importAccounts(Path.of(accountsFile));
            }
        };
    }
}
