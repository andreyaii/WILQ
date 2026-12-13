import type { CSSProperties, ReactNode } from "react";

type SkeletonKind =
    | "student-dashboard"
    | "staff-dashboard"
    | "instructor-dashboard"
    | "bookings"
    | "submitted-bookings"
    | "queue"
    | "student-profile"
    | "staff-profile"
    | "slots"
    | "confirmation"
    | "booking-details"
    | "session-management";

function Block({
    className = "",
    style,
}: {
    className?: string;
    style?: CSSProperties;
}) {
    return (
        <span
            aria-hidden="true"
            className={`skeleton-block ${className}`}
            style={style}
        />
    );
}

function PageHeader({
    titleWidth = "42%",
    withAction = false,
}: {
    titleWidth?: string;
    withAction?: boolean;
}) {
    return (
        <div className="page-header skeleton-page-header">
            <div>
                <Block className="skeleton-eyebrow" />
                <Block
                    className="skeleton-heading"
                    style={{ width: titleWidth }}
                />
                <Block className="skeleton-description" />
            </div>
            {withAction && <Block className="skeleton-button" />}
        </div>
    );
}

function Stats({ count = 4 }: { count?: number }) {
    return (
        <section className="stats-grid skeleton-stats-grid" aria-hidden="true">
            {Array.from({ length: count }, (_, index) => (
                <article className="stat-card skeleton-stat-card" key={index}>
                    <Block className="skeleton-stat-icon" />
                    <div>
                        <Block
                            className="skeleton-line"
                            style={{ width: 82 }}
                        />
                        <Block
                            className="skeleton-line skeleton-stat-value"
                            style={{ width: 48 }}
                        />
                        <Block
                            className="skeleton-line"
                            style={{ width: 112 }}
                        />
                    </div>
                </article>
            ))}
        </section>
    );
}

function Lines({
    count = 3,
    className = "",
}: {
    count?: number;
    className?: string;
}) {
    return (
        <div className={`skeleton-lines ${className}`} aria-hidden="true">
            {Array.from({ length: count }, (_, index) => (
                <Block
                    className="skeleton-line"
                    key={index}
                    style={{ width: `${[88, 66, 78, 54][index % 4]}%` }}
                />
            ))}
        </div>
    );
}

function BookingTable({
    columns = 6,
    rows = 6,
}: {
    columns?: number;
    rows?: number;
}) {
    return (
        <div className="table-scroll skeleton-table-scroll" aria-hidden="true">
            <table className="skeleton-table">
                <thead>
                    <tr>
                        {Array.from({ length: columns }, (_, index) => (
                            <th key={index}>
                                <Block
                                    className="skeleton-line"
                                    style={{
                                        width: `${[68, 80, 72, 60, 74, 42][index % 6]}%`,
                                    }}
                                />
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {Array.from({ length: rows }, (_, row) => (
                        <tr key={row}>
                            {Array.from({ length: columns }, (_, column) => (
                                <td key={column}>
                                    <Block
                                        className="skeleton-line"
                                        style={{
                                            width:
                                                column === 0
                                                    ? "78%"
                                                    : `${[64, 82, 70, 56, 74][(row + column) % 5]}%`,
                                        }}
                                    />
                                    {column === 0 && (
                                        <Block
                                            className="skeleton-line skeleton-table-subline"
                                            style={{ width: "48%" }}
                                        />
                                    )}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function Dashboard({
    staff = false,
    instructor = false,
}: {
    staff?: boolean;
    instructor?: boolean;
}) {
    if (staff) {
        return (
            <>
                <PageHeader withAction={!instructor} />
                <Block className="skeleton-note" />
                <Stats />
                <section className="nas-dashboard-grid">
                    <article className="panel nas-panel skeleton-dashboard-calendar">
                        <div className="panel-heading">
                            <Lines count={2} />
                            <Block className="skeleton-toggle" />
                        </div>
                        <div className="skeleton-calendar-controls">
                            <Block className="skeleton-button-small" />
                            <Block className="skeleton-line" />
                            <Block className="skeleton-button-small" />
                        </div>
                        <div className="skeleton-calendar">
                            <div className="skeleton-calendar-days">
                                <div className="skeleton-calendar-time-header" />
                                {Array.from({ length: 7 }, (_, index) => (
                                    <div
                                        className="skeleton-calendar-day"
                                        key={index}
                                    />
                                ))}
                            </div>
                            <div className="skeleton-calendar-grid">
                                <div className="skeleton-calendar-times">
                                    {Array.from({ length: 14 }, (_, index) => (
                                        <div key={index} />
                                    ))}
                                </div>
                                <div className="skeleton-calendar-columns">
                                    {Array.from({ length: 7 }, (_, index) => (
                                        <div
                                            className="skeleton-calendar-column"
                                            key={index}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>
                    </article>
                    <article className="panel nas-panel">
                        <div className="panel-heading">
                            <Lines count={2} />
                        </div>
                        <Lines count={5} className="skeleton-dashboard-list" />
                    </article>
                </section>
            </>
        );
    }

    return (
        <>
            <PageHeader />
            <Stats />
            <section className="dashboard-grid">
                <article className="panel upcoming-panel">
                    <div className="panel-heading">
                        <Lines count={2} />
                        <Block className="skeleton-badge" />
                    </div>
                    <div className="skeleton-schedule">
                        <Block className="skeleton-date-tile" />
                        <Lines count={4} />
                    </div>
                    <div className="skeleton-dashboard-footer">
                        <Block className="skeleton-button" />
                    </div>
                </article>
                <article className="panel activity-panel">
                    <div className="panel-heading">
                        <Lines count={2} />
                    </div>
                    <Lines count={5} className="skeleton-dashboard-list" />
                </article>
            </section>
        </>
    );
}

function Profile({ student = false }: { student?: boolean }) {
    return (
        <>
            <PageHeader titleWidth="25%" />
            <div className="profile-layout">
                <section className="panel profile-card">
                    <div className="profile-hero">
                        <Block className="skeleton-avatar" />
                        <Lines count={3} />
                    </div>
                    <div className="profile-fields skeleton-profile-fields">
                        {Array.from({ length: student ? 5 : 4 }, (_, index) => (
                            <div key={index}>
                                <Block
                                    className="skeleton-line"
                                    style={{ width: "38%" }}
                                />
                                <Block className="skeleton-input" />
                            </div>
                        ))}
                    </div>
                    {student && (
                        <div className="profile-members skeleton-profile-members">
                            <Lines count={2} />
                            <div>
                                {Array.from({ length: 3 }, (_, index) => (
                                    <Block
                                        className="skeleton-member-card"
                                        key={index}
                                    />
                                ))}
                            </div>
                        </div>
                    )}
                </section>
                <aside className="skeleton-profile-aside">
                    <section className="panel security-card">
                        <Block className="skeleton-stat-icon" />
                        <Lines count={3} />
                        <Block className="skeleton-button" />
                    </section>
                    {student && (
                        <section className="panel danger-zone-card">
                            <Lines count={3} />
                            <Block className="skeleton-button" />
                        </section>
                    )}
                </aside>
            </div>
        </>
    );
}

function Calendar() {
    return (
        <div className="panel slot-picker skeleton-slot-panel">
            <div className="skeleton-calendar-controls">
                <Block className="skeleton-button-small" />
                <Block className="skeleton-line" />
                <Block className="skeleton-button-small" />
            </div>
            <div className="skeleton-slot-dates">
                {Array.from({ length: 8 }, (_, index) => (
                    <Block className="skeleton-slot-date" key={index} />
                ))}
            </div>
            <div className="skeleton-slot-periods">
                {Array.from({ length: 3 }, (_, period) => (
                    <section key={period}>
                        <Block className="skeleton-line" />
                        <div>
                            {Array.from({ length: 4 }, (_, index) => (
                                <Block
                                    className="skeleton-slot-time"
                                    key={index}
                                />
                            ))}
                        </div>
                    </section>
                ))}
            </div>
        </div>
    );
}

function BookingDetails() {
    return (
        <>
            <PageHeader titleWidth="35%" withAction />
            <div className="details-layout">
                <div>
                    <section className="panel booking-detail-card">
                        <div className="detail-card-heading">
                            <Block className="skeleton-stat-icon" />
                            <Lines count={2} />
                        </div>
                        <div className="detail-grid skeleton-detail-grid">
                            {Array.from({ length: 6 }, (_, index) => (
                                <Lines count={2} key={index} />
                            ))}
                        </div>
                    </section>
                    <section className="panel updates-card">
                        <Lines count={5} />
                    </section>
                </div>
                <aside>
                    <section className="panel queue-card">
                        <Lines count={5} />
                        <Block className="skeleton-button" />
                    </section>
                    <section className="panel instructions">
                        <Lines count={4} />
                    </section>
                </aside>
            </div>
        </>
    );
}

function SessionManagement() {
    return (
        <>
            <PageHeader titleWidth="38%" />
            <section className="instructor-session-grid">
                <article className="panel instructor-panel current-consultation">
                    <div className="instructor-panel-heading">
                        <Lines count={2} />
                        <Block className="skeleton-badge" />
                    </div>
                    <div className="skeleton-current-group">
                        <Lines count={3} />
                    </div>
                    <div className="skeleton-session-details">
                        {Array.from({ length: 4 }, (_, index) => (
                            <Lines count={2} key={index} />
                        ))}
                    </div>
                    <div className="skeleton-session-actions">
                        <Block className="skeleton-button" />
                        <Block className="skeleton-button" />
                    </div>
                </article>
                <article className="panel instructor-panel slot-management">
                    <div className="instructor-panel-heading">
                        <Lines count={2} />
                    </div>
                    <Lines count={2} />
                    <Block className="skeleton-input" />
                    <Lines count={4} className="skeleton-session-slot-list" />
                </article>
            </section>
        </>
    );
}

export default function PageSkeleton({ kind }: { kind: SkeletonKind }) {
    let content: ReactNode;
    let className = "";

    switch (kind) {
        case "student-dashboard":
            content = <Dashboard />;
            break;
        case "staff-dashboard":
            content = <Dashboard staff />;
            break;
        case "instructor-dashboard":
            className = "instructor-dashboard";
            content = <Dashboard staff instructor />;
            break;
        case "bookings":
            content = (
                <>
                    <PageHeader withAction />
                    <section className="panel booking-list-panel">
                        <div className="skeleton-table-toolbar">
                            <Block className="skeleton-toggle" />
                            <Block className="skeleton-input" />
                        </div>
                        <BookingTable />
                    </section>
                </>
            );
            break;
        case "submitted-bookings":
            content = (
                <>
                    <PageHeader />
                    <section className="panel booking-list-panel">
                        <div className="skeleton-table-toolbar">
                            <Block className="skeleton-toggle" />
                            <div className="skeleton-toolbar-actions">
                                <Block className="skeleton-input" />
                                <Block className="skeleton-button" />
                            </div>
                        </div>
                        <BookingTable columns={8} rows={8} />
                    </section>
                </>
            );
            break;
        case "queue":
            content = (
                <>
                    <PageHeader titleWidth="35%" />
                    <section className="panel nas-queue-panel">
                        <div className="nas-queue-heading">
                            <Lines count={2} />
                            <Block className="skeleton-toggle" />
                        </div>
                        <BookingTable columns={6} rows={5} />
                    </section>
                </>
            );
            break;
        case "student-profile":
            content = <Profile student />;
            break;
        case "staff-profile":
            content = <Profile />;
            break;
        case "slots":
            content = (
                <>
                    <PageHeader titleWidth="32%" withAction />
                    <Block className="skeleton-stepper" />
                    <Calendar />
                </>
            );
            break;
        case "confirmation":
            content = (
                <>
                    <PageHeader titleWidth="34%" />
                    <Block className="skeleton-stepper" />
                    <div className="review-layout">
                        <section className="panel confirm-card">
                            <div className="review-hero">
                                <Block className="skeleton-stat-icon" />
                                <Lines count={2} />
                            </div>
                            <div className="skeleton-confirm-fields">
                                <Lines count={6} />
                            </div>
                            <Block className="skeleton-button" />
                        </section>
                        <aside className="panel instructions">
                            <Lines count={5} />
                        </aside>
                    </div>
                </>
            );
            break;
        case "booking-details":
            content = <BookingDetails />;
            break;
        case "session-management":
            className = "instructor-page";
            content = <SessionManagement />;
            break;
    }

    return (
        <main
            aria-busy="true"
            aria-label="Loading page content"
            className={`student-page page-skeleton ${kind === "student-dashboard" ? "dashboard-page" : ""} ${className}`}
        >
            <span className="skeleton-status">Loading page content</span>
            {content}
        </main>
    );
}
