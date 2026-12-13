import { lazy, Suspense, useState } from "react";
import { Route, Routes, useLocation, useNavigate } from "react-router";
import {
    type Route as AppRoute,
    InstructorSidebar,
    InstructorTopbar,
    NasSidebar,
    NasTopbar,
    StudentSidebar,
    StudentTopbar,
} from "../components/Navbar";
import PageSkeleton from "../components/PageSkeleton";

import { NasDataProvider } from "../context/NasDataContext";
import { StudentDataProvider } from "../context/StudentDataContext";
import Bookings from "../pages/common/Bookings";
import Dashboard from "../pages/common/Dashboard";
import Landing from "../pages/common/Landing";
import Profile from "../pages/common/Profile";
import SessionManagement from "../pages/instructor/SessionManagement";

import NasDashboard from "../pages/nas/Dashboard";
import NasProfile from "../pages/nas/Profile";
import QueueManagement from "../pages/nas/QueueManagement";
import SubmittedBookings from "../pages/nas/SubmittedBookings";

import BookingConfirmation from "../pages/studentgroup/BookingConfirmation";
import BookingDetails from "../pages/studentgroup/BookingDetails";

const Slots = lazy(() => import("../pages/studentgroup/Slots"));

import Support from "../pages/studentgroup/Support";
import type { RoleName } from "../types/account";

import ScrollToTop from "./ScrollToTop";

export default function Routing() {
    const navigate = useNavigate();
    const location = useLocation();

    const [mobileOpen, setMobileOpen] = useState(false);

    const isInstructorPage = location.pathname.startsWith("/instructor");
    const isStudentPage = location.pathname.startsWith("/student");
    const isNasPage = location.pathname.startsWith("/nas");

    const handleNavigate = (path: AppRoute) => {
        navigate(path);
    };

    const handleLogin = (role: RoleName) => {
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
                            <InstructorTopbar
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
                            <NasTopbar onOpen={() => setMobileOpen(true)} />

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
                        <StudentTopbar
                            onOpen={() => setMobileOpen(true)}
                            navigate={handleNavigate}
                        />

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
                                    element={<BookingConfirmation />}
                                />

                                <Route
                                    path="/student/booking-confirmation/review"
                                    element={<BookingConfirmation isReview />}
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
