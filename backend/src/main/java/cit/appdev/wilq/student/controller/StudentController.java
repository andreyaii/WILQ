package cit.appdev.wilq.student.controller;
import cit.appdev.wilq.student.service.StudentService;
import cit.appdev.wilq.student.dto.request.StudentRequest;
import cit.appdev.wilq.student.dto.response.StudentResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;
import java.util.List;
@RestController
@RequestMapping("/admin/students")
public class StudentController {
    @Autowired private StudentService service;
    @GetMapping public List<StudentResponse> all(){return service.all();}
    @GetMapping("/{number}") public StudentResponse get(@PathVariable String number){return service.get(number);}
    @PostMapping public StudentResponse create(@Valid @RequestBody StudentRequest request){return service.create(request);}
    @PutMapping("/{number}") public StudentResponse update(@PathVariable String number,@Valid @RequestBody StudentRequest request){return service.update(number,request);}
    @DeleteMapping("/{number}") @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT) public void delete(@PathVariable String number){service.delete(number);}
}