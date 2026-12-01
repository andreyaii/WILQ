package cit.appdev.wilq.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.PathMatchConfigurer;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebMvcConfig implements WebMvcConfigurer {
    @org.springframework.beans.factory.annotation.Value("${app.cors.origins}")
    private String origins;

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        // TODO: Restrict allowed origins to specific domains in production for security
        // reasons
        registry.addMapping("/**")
                .allowedOrigins(origins.split(","))
                .allowCredentials(true)
                .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                .allowedHeaders("*");
    }

    @Override
    public void configurePathMatch(PathMatchConfigurer configurer) {
        configurer.addPathPrefix("/api",
                pathMatchConfigurer -> pathMatchConfigurer.isAnnotationPresent(RestController.class));
    }
}
