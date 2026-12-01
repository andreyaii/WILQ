package cit.appdev.wilq.config;
import cit.appdev.wilq.entity.Role;
import cit.appdev.wilq.entity.RoleName;
import cit.appdev.wilq.repository.RoleRepository;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
@Configuration
public class RoleInitializer {
    @Bean
    ApplicationRunner initializeRoles(RoleRepository roles) {
        return args -> {
            for (RoleName name : RoleName.values()) {
                if (roles.findByRoleName(name).isEmpty()) roles.save(Role.builder().roleName(name).build());
            }
        };
    }
}
