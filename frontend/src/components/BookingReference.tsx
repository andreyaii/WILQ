import { useEffect, useState } from "react";
import { Icon } from "./Icon";

export default function BookingReference({ reference }: { reference: string }) {
    const [copyStatus, setCopyStatus] = useState<
        "idle" | "copying" | "copied" | "failed"
    >("idle");
    useEffect(() => {
        if (copyStatus === "idle" || copyStatus === "copying") return;
        const timer = window.setTimeout(
            () => setCopyStatus("idle"),
            copyStatus === "copied" ? 2000 : 5000,
        );
        return () => window.clearTimeout(timer);
    }, [copyStatus]);
    const copyReference = async () => {
        if (copyStatus === "copying") return;
        setCopyStatus("copying");
        try {
            await navigator.clipboard.writeText(reference);
            setCopyStatus("copied");
        } catch {
            setCopyStatus("failed");
        }
    };
    return (
        <div className="booking-meta-field booking-reference-field">
            <span className="booking-detail-label">Booking reference</span>
            <div className="booking-reference-value">
                <strong>{reference}</strong>
                <button
                    className="booking-copy-button"
                    type="button"
                    onClick={() => void copyReference()}
                    disabled={copyStatus === "copying"}
                    aria-label="Copy full booking reference"
                    aria-busy={copyStatus === "copying"}
                    title="Copy booking reference"
                >
                    {copyStatus === "copied" ? (
                        <Icon name="check" size={17} />
                    ) : (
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
                            <rect x="8" y="8" width="12" height="12" rx="2" />
                            <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
                        </svg>
                    )}
                </button>
            </div>
            <span
                className="booking-copy-feedback"
                role="status"
                aria-live="polite"
            >
                {copyStatus === "copied"
                    ? "Reference copied."
                    : copyStatus === "failed"
                      ? "Copy unavailable. Select the reference to copy it."
                      : ""}
            </span>
        </div>
    );
}
