package cit.appdev.wilq.mapper;
import cit.appdev.wilq.entity.*;
import cit.appdev.wilq.dto.request.BookingRequest;
import cit.appdev.wilq.dto.response.BookingResponse;
public class BookingMapper {
    public static Booking toEntity(BookingRequest request,StudentGroup group,Slot slot,BookingStatus status) {
        Booking b=new Booking();
        b.setStudentGroup(group); b.setSlot(slot); b.setStatus(status);
        b.setPurpose(request.getPurpose()); b.setNotes(request.getNotes());
        return b;
    }
    public static BookingResponse toResponse(Booking b,Integer position) {
        ConsultationSession s=b.getConsultation();
        return new BookingResponse(b.getId(),b.getReference(),b.getSlot().getId(),b.getStudentGroup().getGroupName(),b.getPurpose(),b.getNotes(),b.getStatus().getStatusName(),b.getSubmittedAt(),b.getExpectedStartTime(),b.getExpectedStartTime(),position,s==null?null:s.getActualStart(),s==null?null:s.getActualEnd());
    }
}