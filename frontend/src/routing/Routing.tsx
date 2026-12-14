import { lazy, Suspense, useState } from "react";
import {
    Navigate,
    Route,
    Routes,
    useLocation,
    useNavigate,
} from "react-router";
import {
    type Route as AppRoute,
    InstructorSidebar,
    NasSidebar,
    StudentSidebar,
    WorkspaceTopbar,
} from "../components/Navbar";
import PageSkeleton from "../components/PageSkeleton";

import { useAuth } from "../context/AuthContext";
import { NasDataProvider } from "../context/NasDataContext";
import { StudentDataProvider } from "../context/StudentDataContext";
import Bookings from "../pages/common/Bookings";
import BookingVerification from "../pages/common/BookingVerification";
import Dashboard from "../pages/common/Dashboard";
import Landing from "../pages/common/Landing";
import Profile from "../pages/common/Profile";
import SessionManagement from "../pages/instructor/SessionManagement";

import NasDashboard from "../pages/nas/Dashboard";
import NasProfile from "../pages/nas/Profile";
import QueueManagement from "../pages/nas/QueueManagement";
import SubmittedBookings from "../pages/nas/SubmittedBookings";

import BookingDetails from "../pages/studentgroup/BookingDetails";

const Slots = lazy(() => import("../pages/studentgroup/Slots"));

import Support from "../pages/studentgroup/Support";
import type { RoleName } from "../types/account";

import ScrollToTop from "./ScrollToTop";

export default function Routing() {
    const navigate = useNavigate();
    const location = useLocation();
    const { currentUser } = useAuth();

    const [mobileOpen, setMobileOpen] = useState(false);

    const isBookingVerificationPath =
        location.pathname === "/booking-verification" ||
        location.pathname.startsWith("/booking-verification/");
    const isInstructorPage =
        location.pathname.startsWith("/instructor") ||
        (isBookingVerificationPath && currentUser?.role === "INSTRUCTOR");
    const isStudentPage =
        location.pathname.startsWith("/student") ||
        (isBookingVerificationPath && currentUser?.role === "STUDENT_GROUP");
    const isNasPage =
        location.pathname.startsWith("/nas") ||
        (isBookingVerificationPath && currentUser?.role === "NAS");

    const handleNavigate = (path: AppRoute) => {
        navigate(path);
    };

    const handleLogin = (role: RoleName) => {
        if (isBookingVerificationPath && role !== "STUDENT_GROUP") {
            navigate(location.pathname, { replace: true });
            return;
        }

        const dashboardPaths: Record<RoleName, string> = {
            STUDENT_GROUP: "/student/dashboard",
            NAS: "/nas/dashboard",
            INSTRUCTOR: "/instructor/dashboard",
        };

        navigate(dashboardPaths[role], { replace: true });
    };

    return (
        <StudentDataProvider>
            <ScrollToTop />

            {isInstructorPage ? (
                <NasDataProvider>
                    <div className="student-layout">
                        <InstructorSidebar
                            route={location.pathname}
                            navigate={handleNavigate}
                            mobileOpen={mobileOpen}
                            onClose={() => setMobileOpen(false)}
                        />

                        <div className="student-main">
                            <WorkspaceTopbar
                                showNotifications={false}
                                onOpen={() => setMobileOpen(true)}
                            />

                            <div className="student-content">
                                <Routes>
                                    <Route
                                        path="/instructor/dashboard"
                                        element={
                                            <NasDashboard mode="instructor" />
                                        }
                                    />

                                    <Route
                                        path="/instructor/session-management"
                                        element={<SessionManagement />}
                                    />

                                    <Route
                                        path="/instructor/profile"
                                        element={
                                            <NasProfile mode="instructor" />
                                        }
                                    />

                                    <Route
                                        path="/booking-verification"
                                        element={<BookingVerification />}
                                    />

                                    <Route
                                        path="/booking-verification/:reference"
                                        element={<BookingVerification />}
                                    />

                                    <Route
                                        path="*"
                                        element={
                                            <NasDashboard mode="instructor" />
                                        }
                                    />
                                </Routes>
                            </div>
                        </div>
                    </div>
                </NasDataProvider>
            ) : isNasPage ? (
                <NasDataProvider>
                    <div className="student-layout">
                        <NasSidebar
                            route={location.pathname}
                            navigate={handleNavigate}
                            mobileOpen={mobileOpen}
                            onClose={() => setMobileOpen(false)}
                        />

                        <div className="student-main">
                            <WorkspaceTopbar
                                onOpen={() => setMobileOpen(true)}
                            />

                            <div className="student-content">
                                <Routes>
                                    <Route
                                        path="/nas/dashboard"
                                        element={<NasDashboard />}
                                    />

                                    <Route
                                        path="/nas/bookings"
                                        element={<SubmittedBookings />}
                                    />

                                    <Route
                                        path="/nas/queue"
                                        element={<QueueManagement />}
                                    />

                                    <Route
                                        path="/nas/profile"
                                        element={<NasProfile />}
                                    />

                                    <Route
                                        path="/booking-verification"
                                        element={<BookingVerification />}
                                    />

                                    <Route
                                        path="/booking-verification/:reference"
                                        element={<BookingVerification />}
                                    />

                                    <Route
                                        path="*"
                                        element={<NasDashboard />}
                                    />
                                </Routes>
                            </div>
                        </div>
                    </div>
                </NasDataProvider>
            ) : isStudentPage ? (
                <div className="student-layout">
                    <StudentSidebar
                        route={location.pathname}
                        navigate={handleNavigate}
                        mobileOpen={mobileOpen}
                        onClose={() => setMobileOpen(false)}
                    />

                    <div className="student-main">
                        <WorkspaceTopbar onOpen={() => setMobileOpen(true)} />

                        <div className="student-content">
                            <Routes>
                                <Route
                                    path="/student/slots"
                                    element={
                                        <Suspense
                                            fallback={
                                                <PageSkeleton kind="slots" />
                                            }
                                        >
                                            <Slots />
                                        </Suspense>
                                    }
                                />

                                <Route
                                    path="/student/slots"
                                    element={<Slots />}
                                />

                                <Route
                                    path="/student/booking-confirmation"
                                    element={
                                        <Navigate
                                            to="/student/slots"
                                            replace
                                            state={location.state}
                                        />
                                    }
                                />

                                <Route
                                    path="/student/booking-confirmation/review"
                                    element={
                                        <Navigate
                                            to="/student/slots"
                                            replace
                                            state={location.state}
                                        />
                                    }
                                />

                                <Route
                                    path="/student/bookings"
                                    element={<Bookings />}
                                />

                                <Route
                                    path="/student/bookings/:bookingId"
                                    element={<BookingDetails />}
                                />

                                <Route
                                    path="/student/profile"
                                    element={<Profile />}
                                />

                                <Route
                                    path="/student/support"
                                    element={<Support />}
                                />

                                <Route
                                    path="/booking-verification"
                                    element={
                                        <Navigate
                                            to="/student/dashboard"
                                            replace
                                        />
                                    }
                                />

                                <Route
                                    path="/booking-verification/:reference"
                                    element={
                                        <Navigate
                                            to="/student/dashboard"
                                            replace
                                        />
                                    }
                                />

                                <Route path="*" element={<Dashboard />} />
                            </Routes>
                        </div>
                    </div>
                </div>
            ) : (
                <Routes>
                    <Route
                        path="/"
                        element={<Landing onLogin={handleLogin} />}
                    />

                    <Route
                        path="/register"
                        element={
                            <Landing
                                key="register"
                                registerPage
                                onLogin={handleLogin}
                            />
                        }
                    />
                    <Route
                        path="/login"
                        element={<Landing onLogin={handleLogin} />}
                    />

                    <Route
                        path="*"
                        element={<Landing onLogin={handleLogin} />}
                    />
                </Routes>
            )}
        </StudentDataProvider>
    );
}
