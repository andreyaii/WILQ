package cit.appdev.wilq.service.notification;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import cit.appdev.wilq.dto.response.StudentNotificationResponse;
import cit.appdev.wilq.entity.notification.StudentNotification;
import cit.appdev.wilq.entity.studentgroup.StudentGroup;
import cit.appdev.wilq.repository.notification.StudentNotificationRepository;
import cit.appdev.wilq.repository.studentgroup.StudentGroupRepository;

@Service
@Transactional
public class StudentNotificationService {
    private final StudentNotificationRepository notifications;
    private final StudentGroupRepository groups;

    public StudentNotificationService(
            StudentNotificationRepository notifications,
            StudentGroupRepository groups) {
        this.notifications = notifications;
        this.groups = groups;
    }

    public void create(StudentGroup group, String title, String message) {
        StudentNotification notification = new StudentNotification();
        notification.setStudentGroup(group);
        notification.setTitle(title);
        notification.setMessage(message);
        notification.setCreatedAt(LocalDateTime.now(ZoneId.of("Asia/Manila")));
        notifications.save(notification);
    }

    @Transactional(readOnly = true)
    public List<StudentNotificationResponse> list(UUID accountId) {
        Long groupId = groups.findByAccount_Id(accountId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Group not found"))
                .getId();
        return notifications.findByStudentGroup_IdOrderByCreatedAtDesc(groupId).stream()
                .map(this::response)
                .toList();
    }

    public StudentNotificationResponse markRead(UUID accountId, Long notificationId) {
        Long groupId = groups.findByAccount_Id(accountId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Group not found"))
                .getId();
        StudentNotification notification = notifications.findById(notificationId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification not found"));
        if (!notification.getStudentGroup().getId().equals(groupId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification not found");
        }
        if (notification.getReadAt() == null) {
            notification.setReadAt(LocalDateTime.now(ZoneId.of("Asia/Manila")));
        }
        return response(notification);
    }

    private StudentNotificationResponse response(StudentNotification notification) {
        return new StudentNotificationResponse(
                notification.getId(),
                notification.getTitle(),
                notification.getMessage(),
                notification.getCreatedAt(),
                notification.getReadAt() != null);
    }
}
