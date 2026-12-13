import { useEffect, useState } from "react";
import wilqlogo from "../assets/wilqlogo.png";
import { Icon } from "./Icon";

interface ContactOfficeCardProps {
    onBack: () => void;
}

const officeEmail = "wildcatinnovationlabs@cit.edu";
const officeLocation = "2nd Floor, NGE Building, CIT-U";

export default function ContactOfficeCard({ onBack }: ContactOfficeCardProps) {
    const [copyStatus, setCopyStatus] = useState<
        "idle" | "pending" | "copied" | "failed"
    >("idle");
    const feedback =
        copyStatus === "copied"
            ? "Copied!"
            : copyStatus === "failed"
              ? "Copy failed. Select and copy the email manually."
              : "";

    useEffect(() => {
        if (copyStatus !== "copied" && copyStatus !== "failed") return;
        const timer = window.setTimeout(
            () => setCopyStatus("idle"),
            copyStatus === "copied" ? 2000 : 5000,
        );
        return () => window.clearTimeout(timer);
    }, [copyStatus]);

    const copyEmail = async () => {
        if (copyStatus === "pending") return;
        setCopyStatus("pending");
        try {
            await navigator.clipboard.writeText(officeEmail);
            setCopyStatus("copied");
        } catch {
            setCopyStatus("failed");
        }
    };

    return (
        <>
            <img className="landing-auth-logo" src={wilqlogo} alt="WILQ" />
            <h1 id="contact-heading">Contact the WIL Office</h1>

            <div className="office-details">
                <div className="office-row">
                    <Icon name="mail" size={18} />
                    <div>
                        <h2>Email address</h2>
                        <a href={`mailto:${officeEmail}`}>{officeEmail}</a>
                        <span role="status" className="sr-only">
                            {feedback}
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={copyEmail}
                        aria-busy={copyStatus === "pending"}
                        aria-label="Copy WIL Office email address"
                    >
                        {copyStatus === "copied" ? (
                            <Icon name="check" size={18} />
                        ) : (
                            <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.8"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <rect
                                    x="8"
                                    y="8"
                                    width="12"
                                    height="12"
                                    rx="2"
                                />
                                <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
                            </svg>
                        )}
                        {feedback && (
                            <span className="office-tooltip" aria-hidden="true">
                                {feedback}
                            </span>
                        )}
                    </button>
                </div>
                <div className="office-row">
                    <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
                        <circle cx="12" cy="10" r="2.5" />
                    </svg>
                    <div>
                        <h2>Office location</h2>
                        {officeLocation}
                    </div>
                </div>
                <div className="office-row">
                    <Icon name="clock" size={18} />
                    <div>
                        <h2>Office hours</h2>
                        8:00 AM - 5:00 PM
                    </div>
                </div>
            </div>

            <aside className="office-reminder">
                <Icon name="info" size={16} />
                Include your group name and username when contacting us. Never
                share your password.
            </aside>

            <button type="button" className="landing-submit" onClick={onBack}>
                Back to login
            </button>
        </>
    );
}
