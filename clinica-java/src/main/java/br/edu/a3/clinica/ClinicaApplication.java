package br.edu.a3.clinica;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;

/** Ponto de entrada do sistema. Sobe o Tomcat embutido e serve a API e as telas. */
@SpringBootApplication
public class ClinicaApplication {

    public static void main(String[] args) {
        SpringApplication.run(ClinicaApplication.class, args);
    }

    @Bean
    CommandLineRunner avisoInicial(Environment env) {
        return args -> System.out.println("\nClínica disponível em http://localhost:"
                + env.getProperty("server.port", "8080") + "\n");
    }
}
