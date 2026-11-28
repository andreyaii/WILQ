package cit.appdev.wilq;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class WilqApplication {

	public static void main(String[] args) {
		SpringApplication.run(WilqApplication.class, args);
	}

}
