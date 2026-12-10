package cit.appdev.wilq.mapper;

import cit.appdev.wilq.entity.slot.Slot;
import cit.appdev.wilq.dto.response.SlotResponse;

public class SlotMapper {
    public static SlotResponse toResponse(Slot s, boolean available) {
        return new SlotResponse(s.getId(), s.getStartTime().toLocalDate(), s.getStartTime().toLocalTime(),
                s.getEndTime().toLocalTime(), s.getInstructor().getUsername(), available ? 1 : 0, s.isOpen());
    }
}