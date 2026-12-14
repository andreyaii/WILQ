import type { ReactNode } from "react";
import { formatDate, useStudentData } from "../context/StudentDataContext";
export default function DashboardHeader({
    today,
    name,
    children,
}: {
    today: string;
    name?: string;
    children?: ReactNode;
}) {
    const { isLoading, refresh } = useStudentData();
    return (
        <header className="sd-header">
            {name && (
                <div>
                    <time dateTime={today}>
                        {formatDate(today, {
                            weekday: "long",
                            month: "long",
                        })}
                    </time>
                    <h1>Good day, {name}</h1>
                </div>
            )}
            <div className="sd-actions">
                <button
                    type="button"
                    className="sd-refresh"
                    aria-disabled={isLoading}
                    aria-busy={isLoading}
                    aria-label={
                        isLoading ? "Refreshing dashboard" : "Refresh dashboard"
                    }
                    title={isLoading ? "Refreshing…" : "Refresh dashboard"}
                    onClick={() => {
                        if (!isLoading) void refresh().catch(() => undefined);
                    }}
                >
                    <svg
                        width="17"
                        height="17"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M20 11a8 8 0 1 0-2 6.4M20 5v6h-6" />
                    </svg>
                    <span>{isLoading ? "Refreshing…" : "Refresh"}</span>
                </button>
                {children}
            </div>
        </header>
    );
}
