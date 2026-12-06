
package cit.appdev.wilq.entity.groupmember;
import cit.appdev.wilq.entity.studentgroup.StudentGroup;
import cit.appdev.wilq.entity.student.Student;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "tbl_group_member")
@Getter
@lombok.Setter
@NoArgsConstructor
public class GroupMember {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(
            name = "group_id",
            referencedColumnName = "id",
            nullable = false
    )
    private StudentGroup studentGroup;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(
            name = "student_number",
            referencedColumnName = "student_number",
            nullable = false,
            unique = true
    )
    private Student student;

    @Column(name = "is_leader", nullable = false)
    private boolean isLeader;
}
