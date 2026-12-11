import { useEffect, useRef, useState } from "react";
import {
    getStudentNotifications,
    markStudentNotificationRead,
    type StudentNotification,
} from "../api/notifications";
import profileImage from "../assets/profile.png";
import wilqnavbar from "../assets/wilqnavbar.png";
import { useAuth } from "../context/AuthContext";
import { useStudentData } from "../context/StudentDataContext";
import { Icon, type IconName } from "./Icon";

export type Route =
    | "/"
    | "/login"
    | "/student/dashboard"
    | "/student/slots"
    | "/student/booking-confirmation"
    | "/student/bookings"
    | "/student/bookings/:bookingId"
    | "/student/profile"
    | "/student/support"
    | "/nas/dashboard"
    | "/nas/bookings"
    | "/nas/queue"
    | "/nas/profile"
    | "/instructor/dashboard"
    | "/instructor/profile"
    | "/instructor/session-management";

type NavigationProps = {
    route: Route | string;
    navigate: (route: Route) => void;
};

type SidebarProps = NavigationProps & {
    mobileOpen: boolean;
    onClose: () => void;
};

function SidebarBrand({ onClose }: { onClose: () => void }) {
    return (
        <div className="side-top">
            <div className="flex items-center gap-3 min-w-0">
                <img
                    src={wilqnavbar}
                    alt="WILQ Logo"
                    className="w-12 h-auto object-contain shrink-0"
                />
                <div className="min-w-0">
                    <strong className="block text-base font-bold text-[#F5F0E5]">
                        WILQ
                    </strong>
                    <span className="block text-[9px] tracking-wider text-[#B9B2BB]">
                        WILDCATS INNOVATION LAB
                    </span>
                </div>
            </div>
            <button
                className="icon-button mobile-close shrink-0"
                type="button"
                onClick={onClose}
                aria-label="Close menu"
            >
                <Icon name="close" />
            </button>
        </div>
    );
}

function ProfileAvatar() {
    return (
        <img
            src={profileImage}
            alt=""
            className="w-11 h-11 rounded-lg p-2 object-contain shrink-0"
        />
    );
}

function useSidebarLogout(
    navigate: NavigationProps["navigate"],
    onClose: () => void,
) {
    const { logout } = useAuth();
    const [logoutError, setLogoutError] = useState("");
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const handleLogout = async () => {
        setLogoutError("");
        setIsLoggingOut(true);
        try {
            await logout();
            navigate("/login");
            onClose();
        } catch (error) {
            setLogoutError(
                error instanceof Error
                    ? error.message
                    : "Could not end the session.",
            );
        } finally {
            setIsLoggingOut(false);
        }
    };

    return { handleLogout, logoutError, isLoggingOut };
}

function useStudentIdentity() {
    const { currentUser } = useAuth();
    const { profile, isLoading } = useStudentData();
    const groupName =
        (currentUser?.role === "STUDENT_GROUP" && !isLoading
            ? profile.groupName.trim()
            : "") ||
        currentUser?.username ||
        "Student group";
    const groupSubtitle =
        (currentUser?.role === "STUDENT_GROUP" && !isLoading
            ? [profile.program, profile.section].filter(Boolean).join(" ")
            : "") || "Group workspace";
    return { groupName, groupSubtitle };
}

function NotificationMenu() {
    const { currentUser } = useAuth();
    const [notificationsOpen, setNotificationsOpen] = useState(false);
    const [notifications, setNotifications] = useState<StudentNotification[]>(
        [],
    );
    const [notificationsLoading, setNotificationsLoading] = useState(false);
    const [notificationsError, setNotificationsError] = useState("");
    const notifRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (currentUser?.role !== "STUDENT_GROUP") return;
        let active = true;
        setNotificationsLoading(true);
        setNotificationsError("");
        getStudentNotifications()
            .then((items) => {
                if (active) setNotifications(items);
            })
            .catch((error: unknown) => {
                if (active) {
                    setNotificationsError(
                        error instanceof Error
                            ? error.message
                            : "Notifications could not be loaded.",
                    );
                }
            })
            .finally(() => {
                if (active) setNotificationsLoading(false);
            });
        return () => {
            active = false;
        };
    }, [currentUser?.role]);

    const markRead = async (notification: StudentNotification) => {
        if (notification.read) return;
        try {
            const updated = await markStudentNotificationRead(notification.id);
            setNotifications((current) =>
                current.map((item) =>
                    item.id === updated.id ? updated : item,
                ),
            );
        } catch (error) {
            setNotificationsError(
                error instanceof Error
                    ? error.message
                    : "The notification could not be updated.",
            );
        }
    };

    useEffect(() => {
        if (!notificationsOpen) return;
        function handleClickOutside(event: MouseEvent) {
            if (
                notifRef.current &&
                !notifRef.current.contains(event.target as Node)
            ) {
                setNotificationsOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () =>
            document.removeEventListener("mousedown", handleClickOutside);
    }, [notificationsOpen]);

    return (
        <div className="notification-wrapper" ref={notifRef}>
            <button
                className={
                    "notification " + (notificationsOpen ? "active" : "")
                }
                type="button"
                aria-label="View notifications"
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen((current) => !current)}
            >
                <Icon name="bell" />
                {currentUser?.role === "STUDENT_GROUP" &&
                    notifications.some((item) => !item.read) && <i />}
            </button>
            {notificationsOpen && (
                <div
                    className="notification-popup"
                    role="dialog"
                    aria-label="Notifications"
                >
                    <div className="notification-header">
                        <strong>Notifications</strong>
                    </div>
                    <div className="notification-list">
                        {notificationsLoading ? (
                            <div className="notification-item">
                                <div className="notification-item-content">
                                    <p>Loading notifications...</p>
                                </div>
                            </div>
                        ) : notificationsError ? (
                            <div className="notification-item" role="alert">
                                <div className="notification-item-content">
                                    <p>{notificationsError}</p>
                                </div>
                            </div>
                        ) : currentUser?.role !== "STUDENT_GROUP" ? (
                            <div className="notification-item">
                                <div className="notification-item-content">
                                    <p>No notifications for this account.</p>
                                </div>
                            </div>
                        ) : notifications.length === 0 ? (
                            <div className="notification-item">
                                <div className="notification-item-content">
                                    <p>You’re all caught up.</p>
                                </div>
                            </div>
                        ) : (
                            notifications.map((notification) => (
                                <div
                                    className={`notification-item${notification.read ? "" : " unread"}`}
                                    key={notification.id}
                                >
                                    <div className="notification-item-dot" />
                                    <div className="notification-item-content">
                                        <div className="notification-item-header">
                                            <strong>
                                                {notification.title}
                                            </strong>
                                            <small>
                                                {new Date(
                                                    notification.createdAt,
                                                ).toLocaleDateString("en-PH", {
                                                    month: "short",
                                                    day: "numeric",
                                                })}
                                            </small>
                                        </div>
                                        <p>{notification.message}</p>
                                        {!notification.read && (
                                            <button
                                                className="notification-mark-read"
                                                type="button"
                                                onClick={() =>
                                                    void markRead(notification)
                                                }
                                            >
                                                Mark as read
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                    <div className="notification-footer">
                        <button
                            type="button"
                            onClick={() => setNotificationsOpen(false)}
                        >
                            Dismiss
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

const navItems: { label: string; path: Route; icon: IconName }[] = [
    { label: "Dashboard", path: "/student/dashboard", icon: "grid" },
    { label: "Available Slots", path: "/student/slots", icon: "calendar" },
    { label: "My Bookings", path: "/student/bookings", icon: "file" },
    { label: "Profile", path: "/student/profile", icon: "user" },
];

export function StudentSidebar({
    route,
    navigate,
    mobileOpen,
    onClose,
}: SidebarProps) {
    const { groupName, groupSubtitle } = useStudentIdentity();
    const { handleLogout, logoutError, isLoggingOut } = useSidebarLogout(
        navigate,
        onClose,
    );
    const isActive = (path: Route) =>
        path === "/student/bookings"
            ? route === path || route.startsWith(path + "/")
            : route === path ||
              (path === "/student/slots" &&
                  route.startsWith("/student/booking-confirmation"));

    const goTo = (path: Route) => {
        navigate(path);
        onClose();
    };

    return (
        <>
            {mobileOpen && (
                <button
                    className="scrim"
                    type="button"
                    aria-label="Close navigation"
                    onClick={onClose}
                />
            )}
            <aside className={"sidebar " + (mobileOpen ? "sidebar-open" : "")}>
                <SidebarBrand onClose={onClose} />
                <nav aria-label="Student navigation">
                    <span className="nav-label">Workspace</span>
                    {navItems.map((item) => (
                        <button
                            key={item.path}
                            type="button"
                            className={
                                "nav-item " +
                                (isActive(item.path) ? "active" : "")
                            }
                            aria-current={
                                isActive(item.path) ? "page" : undefined
                            }
                            onClick={() => goTo(item.path)}
                        >
                            <Icon name={item.icon} />
                            <span>{item.label}</span>
                        </button>
                    ))}
                </nav>
                <div className="mt-auto">
                    {logoutError && (
                        <p role="alert" className="form-error">
                            {logoutError}
                        </p>
                    )}
                    <button
                        type="button"
                        className={
                            "nav-item " +
                            (route === "/student/support" ? "active" : "")
                        }
                        aria-current={
                            route === "/student/support" ? "page" : undefined
                        }
                        onClick={() => goTo("/student/support")}
                    >
                        <Icon name="info" size={20} />
                        <span>Help</span>
                    </button>
                </div>
                <div className="side-profile">
                    <ProfileAvatar />

                    <div>
                        <strong className="text-[#F5F0E5]">{groupName}</strong>
                        <span className="text-[#B9B2BB]!">{groupSubtitle}</span>
                    </div>

                    <button
                        type="button"
                        aria-label="Log out"
                        title="Log out"
                        onClick={handleLogout}
                        disabled={isLoggingOut}
                        className="text-[#D4B15A]! hover:text-[#F5F0E5]! transition-colors"
                    >
                        <Icon name="logout" size={18} />
                    </button>
                </div>
            </aside>
        </>
    );
}

const nasNavItems: { label: string; path: Route; icon: IconName }[] = [
    { label: "Dashboard", path: "/nas/dashboard", icon: "grid" },
    { label: "Submitted Bookings", path: "/nas/bookings", icon: "file" },
    { label: "Consultation Queue", path: "/nas/queue", icon: "users" },
    { label: "Profile", path: "/nas/profile", icon: "user" },
];

export function NasSidebar({
    route,
    navigate,
    mobileOpen,
    onClose,
}: SidebarProps) {
    const { currentUser } = useAuth();
    const username = currentUser?.username || "";
    const { handleLogout, logoutError, isLoggingOut } = useSidebarLogout(
        navigate,
        onClose,
    );
    const goTo = (path: Route) => {
        navigate(path);
        onClose();
    };
    return (
        <>
            {mobileOpen && (
                <button
                    className="scrim"
                    type="button"
                    aria-label="Close navigation"
                    onClick={onClose}
                />
            )}
            <aside className={"sidebar " + (mobileOpen ? "sidebar-open" : "")}>
                <SidebarBrand onClose={onClose} />
                <nav aria-label="NAS moderator navigation">
                    <span className="nav-label">Workspace</span>
                    {nasNavItems.map((item) => (
                        <button
                            key={item.path}
                            type="button"
                            className={
                                "nav-item " +
                                (route === item.path ? "active" : "")
                            }
                            aria-current={
                                route === item.path ? "page" : undefined
                            }
                            onClick={() => goTo(item.path)}
                        >
                            <Icon name={item.icon} />
                            <span>{item.label}</span>
                        </button>
                    ))}
                </nav>
                <div className="mt-auto">
                    {logoutError && (
                        <p role="alert" className="form-error">
                            {logoutError}
                        </p>
                    )}
                </div>
                <div className="side-profile">
                    <ProfileAvatar />
                    <div>
                        <strong className="text-[#F5F0E5]">
                            {username || "NAS Moderator"}
                        </strong>
                        <span className="text-[#B9B2BB]!">
                            Administrative workspace
                        </span>
                    </div>
                    <button
                        type="button"
                        aria-label="Log out"
                        title="Log out"
                        onClick={handleLogout}
                        disabled={isLoggingOut}
                        className="text-[#D4B15A]! hover:text-[#F5F0E5]! transition-colors"
                    >
                        <Icon name="logout" size={18} />
                    </button>
                </div>
            </aside>
        </>
    );
}

export function NasTopbar({ onOpen }: { onOpen: () => void }) {
    return (
        <header className="topbar">
            <button
                className="icon-button menu-button"
                type="button"
                onClick={onOpen}
                aria-label="Open menu"
            >
                <Icon name="menu" />
            </button>
            <div className="top-context">
                <span>NAS Moderator Workspace</span>
                <strong>Booking review and queue management</strong>
            </div>
            <div className="top-actions">
                <NotificationMenu />
            </div>
        </header>
    );
}

export function InstructorSidebar({
    route,
    navigate,
    mobileOpen,
    onClose,
}: SidebarProps) {
    const { currentUser } = useAuth();
    const username = currentUser?.username || "";
    const { handleLogout, logoutError, isLoggingOut } = useSidebarLogout(
        navigate,
        onClose,
    );
    const navItems: { label: string; path: Route; icon: IconName }[] = [
        { label: "Dashboard", path: "/instructor/dashboard", icon: "grid" },
        {
            label: "Session Management",
            path: "/instructor/session-management",
            icon: "calendar",
        },
        { label: "Profile", path: "/instructor/profile", icon: "user" },
    ];
    const goTo = (path: Route) => {
        navigate(path);
        onClose();
    };

    return (
        <>
            {mobileOpen && (
                <button
                    className="scrim"
                    type="button"
                    aria-label="Close navigation"
                    onClick={onClose}
                />
            )}
            <aside className={"sidebar " + (mobileOpen ? "sidebar-open" : "")}>
                <SidebarBrand onClose={onClose} />
                <nav aria-label="Instructor navigation">
                    <span className="nav-label">Workspace</span>
                    {navItems.map((item) => {
                        const active = route === item.path;
                        return (
                            <button
                                key={item.path}
                                type="button"
                                className={
                                    "nav-item " + (active ? "active" : "")
                                }
                                aria-current={active ? "page" : undefined}
                                onClick={() => goTo(item.path)}
                            >
                                <Icon name={item.icon} />
                                <span>{item.label}</span>
                            </button>
                        );
                    })}
                </nav>
                <div className="mt-auto">
                    {logoutError && (
                        <p role="alert" className="form-error">
                            {logoutError}
                        </p>
                    )}
                </div>
                <div className="side-profile">
                    <ProfileAvatar />
                    <div>
                        <strong className="text-[#F5F0E5]">
                            {username || "Instructor"}
                        </strong>
                        <span className="text-[#B9B2BB]!">
                            Consultation facilitator
                        </span>
                    </div>
                    <button
                        type="button"
                        aria-label="Log out"
                        title="Log out"
                        onClick={handleLogout}
                        disabled={isLoggingOut}
                        className="text-[#D4B15A]! hover:text-[#F5F0E5]! transition-colors"
                    >
                        <Icon name="logout" size={18} />
                    </button>
                </div>
            </aside>
        </>
    );
}

export function InstructorTopbar({ onOpen }: { onOpen: () => void }) {
    return (
        <header className="topbar">
            <button
                className="icon-button menu-button"
                type="button"
                onClick={onOpen}
                aria-label="Open menu"
            >
                <Icon name="menu" />
            </button>
            <div className="top-context">
                <span>Instructor Workspace</span>
                <strong>Consultation session management</strong>
            </div>
        </header>
    );
}

export function StudentTopbar({
    onOpen,
    navigate: _navigate,
}: {
    onOpen: () => void;
    navigate: (route: Route) => void;
}) {
    return (
        <header className="topbar">
            <button
                className="icon-button menu-button"
                type="button"
                onClick={onOpen}
                aria-label="Open menu"
            >
                <Icon name="menu" />
            </button>
            <div className="top-context">
                <span>Student Group Workspace</span>
                <strong>Consultation booking and queue</strong>
            </div>
            <div className="top-actions">
                <NotificationMenu />
            </div>
        </header>
    );
}
