package cit.appdev.wilq.booking.mapper;
import cit.appdev.wilq.account.entity.Account;
import cit.appdev.wilq.booking.entity.Booking;
import cit.appdev.wilq.booking.entity.BookingReview;
import cit.appdev.wilq.booking.entity.BookingStatus;
import cit.appdev.wilq.consultation.entity.ConsultationSession;
import cit.appdev.wilq.groupmember.entity.GroupMember;
import cit.appdev.wilq.queue.entity.QueueUpdate;
import cit.appdev.wilq.auth.entity.RefreshToken;
import cit.appdev.wilq.account.entity.Role;
import cit.appdev.wilq.account.entity.RoleName;
import cit.appdev.wilq.slot.entity.Slot;
import cit.appdev.wilq.student.entity.Student;
import cit.appdev.wilq.studentgroup.entity.StudentGroup;
import cit.appdev.wilq.booking.dto.request.BookingRequest;
import cit.appdev.wilq.booking.dto.response.BookingResponse;
public class BookingMapper {
    public static Booking toEntity(BookingRequest request,StudentGroup group,Slot slot,BookingStatus status) {
        Booking b=new Booking();
        b.setStudentGroup(group); b.setSlot(slot); b.setStatus(status);
        b.setPurpose(request.getPurpose()); b.setNotes(request.getNotes());
        return b;
    }
    public static BookingResponse toResponse(Booking b,Integer position,String reviewResult,String representative) {
        ConsultationSession s=b.getConsultation();
        var group=b.getStudentGroup();
        var slot=b.getSlot();
        return new BookingResponse(b.getId(),b.getReference(),slot.getId(),group.getGroupName(),b.getPurpose(),b.getNotes(),b.getStatus().getStatusName(),b.getSubmittedAt(),b.getExpectedStartTime(),b.getExpectedStartTime(),position,s==null?null:s.getActualStart(),s==null?null:s.getActualEnd(),"WILQ-G"+group.getId(),group.getProgram(),group.getSection(),representative,group.getEmail(),slot.getStartTime().toLocalDate(),slot.getStartTime().toLocalTime(),slot.getEndTime().toLocalTime(),slot.getInstructor().getUsername(),reviewResult,b.isDeleted(),slot.isOpen(),1,s==null?null:s.getPausedAt(),s==null?0:s.getPausedSeconds());
    }
}