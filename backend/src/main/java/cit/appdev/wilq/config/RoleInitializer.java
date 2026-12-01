package cit.appdev.wilq.config;
import cit.appdev.wilq.account.entity.Role;
import cit.appdev.wilq.account.entity.RoleName;
import cit.appdev.wilq.account.repository.RoleRepository;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
@Configuration
public class RoleInitializer {
    @Bean
    ApplicationRunner initializeRoles(RoleRepository roles, cit.appdev.wilq.booking.repository.BookingStatusRepository statuses, cit.appdev.wilq.account.repository.AccountRepository accounts, org.springframework.security.crypto.password.PasswordEncoder encoder, org.springframework.core.env.Environment environment) {
        return args -> {
            for (RoleName name : RoleName.values()) {
                if (roles.findByRoleName(name).isEmpty()) roles.save(Role.builder().roleName(name).build());
            }
            String username=environment.getProperty("WILQ_ADMIN_USERNAME");
            String password=environment.getProperty("WILQ_ADMIN_PASSWORD");
            if(username!=null&&!username.isBlank()&&password!=null&&password.length()>=12&&accounts.findByUsername(username).isEmpty()){
                accounts.save(cit.appdev.wilq.account.entity.Account.builder().username(username).password(encoder.encode(password)).role(roles.findByRoleName(RoleName.ADMIN).orElseThrow()).build());
            }
            for(String name : java.util.List.of("Approved","Ongoing","Paused","Completed","Removed","Cancelled")) {
                if(statuses.findByStatusName(name).isEmpty()) { var status=new cit.appdev.wilq.booking.entity.BookingStatus();status.setStatusName(name);statuses.save(status); }
            }
        };
    }
}
