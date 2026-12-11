package cit.appdev.wilq.mapper;
import cit.appdev.wilq.entity.booking.Booking;
import cit.appdev.wilq.entity.booking.BookingStatus;
import cit.appdev.wilq.entity.consultation.ConsultationSession;
import cit.appdev.wilq.entity.slot.Slot;
import cit.appdev.wilq.entity.studentgroup.StudentGroup;
import cit.appdev.wilq.dto.request.booking.BookingRequest;
import cit.appdev.wilq.dto.response.BookingResponse;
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
        return new BookingResponse(b.getId(),b.getReference(),slot.getId(),group.getGroupName(),b.getPurpose(),b.getNotes(),b.getStatus().getStatusName(),b.getSubmittedAt(),b.getExpectedStartTime(),b.getExpectedStartTime(),position,s==null?null:s.getActualStart(),s==null?null:s.getActualEnd(),"WILQ-G"+group.getId(),group.getProgram(),group.getSection(),representative,group.getEmail(),slot.getStartTime().toLocalDate(),slot.getStartTime().toLocalTime(),slot.getEndTime().toLocalTime(),slot.getInstructor().getUsername(),reviewResult,b.isDeleted(),slot.isOpen(),1,s==null?null:s.getPausedAt(),s==null?0:s.getPausedSeconds(),b.isMovedForward(),b.isCarryForward(),b.getCarryForwardDate());
    }
}