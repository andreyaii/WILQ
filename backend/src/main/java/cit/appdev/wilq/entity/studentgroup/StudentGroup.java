
package cit.appdev.wilq.entity.studentgroup;

import cit.appdev.wilq.entity.account.Account;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "tbl_student_group")
@Getter
@lombok.Setter
@NoArgsConstructor
public class StudentGroup {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(
            name = "account_id",
            referencedColumnName = "id",
            nullable = false,
            unique = true
    )
    private Account account;

    @Column(name = "group_name", nullable = false)
    private String groupName;

    @Column(name = "project_type", nullable = false)
    private String projectType;

    private String program;
    @Column(name = "section", nullable = true)
    private String section;
    private String email;
    private String contactNumber;
    private String representative;
}
