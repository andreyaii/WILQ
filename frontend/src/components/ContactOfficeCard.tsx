import { useState } from "react";
import wilqlogo from "../assets/wilqlogo.png";
import { Icon } from "./Icon";

interface ContactOfficeCardProps {
    onBack: () => void;
}

const officeEmail = "";
const officeLocation = "2nd Floor, NGE Building, CIT-U";

export default function ContactOfficeCard({ onBack }: ContactOfficeCardProps) {
    const [copyStatus, setCopyStatus] = useState("");

    const copyEmail = async () => {
        if (!officeEmail) {
            return;
        }

        try {
            await navigator.clipboard.writeText(officeEmail);
            setCopyStatus("Email address copied.");
        } catch {
            setCopyStatus("Unable to copy. Please select the email manually.");
        }
    };

    return (
        <>
            {/* Centered support icon */}
            <img className="landing-auth-logo" src={wilqlogo} alt="WILQ" />

            <h1 id="contact-heading">Contact the WIL Office</h1>

            <p>
                Having trouble accessing your group account? Our office can
                assist you.
            </p>

            <div
                className="divide-y divide-[#e4dfe7] border-t border-[#e4dfe7]
                            text-left text-[var(--ink)]"
            >
                {/* Email address */}
                <div className="flex items-center gap-3 py-4">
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
                        className="shrink-0 text-[var(--muted)]"
                    >
                        <rect x="2" y="4" width="20" height="16" rx="2" />
                        <path d="m2 6 10 7 10-7" />
                    </svg>

                    <div className="min-w-0 flex-1">
                        <h2 className="text-[10px] font-semibold leading-[1.4]">
                            Email address
                        </h2>
                        {officeEmail ? (
                            <a
                                href={`mailto:${officeEmail}`}
                                className="mt-1 block break-all text-[11px] leading-[1.5]
                                           text-[var(--muted)] hover:underline"
                            >
                                {officeEmail}
                            </a>
                        ) : (
                            <span className="mt-1 block text-[11px] leading-[1.5] text-[var(--muted)]">
                                wildcatinnovationlabs@cit.edu
                            </span>
                        )}

                        {copyStatus && (
                            <span
                                role="status"
                                className="mt-1 block text-[9px] text-[var(--muted)]"
                            >
                                {copyStatus}
                            </span>
                        )}
                    </div>

                    {officeEmail && (
                        <button
                            type="button"
                            onClick={copyEmail}
                            aria-label="Copy WIL Office email address"
                            className="shrink-0 cursor-pointer rounded-md border-0
                                       bg-transparent p-2 text-[var(--muted)]
                                       hover:bg-[#f2eff3] focus-visible:outline-2"
                        >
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
                        </button>
                    )}
                </div>

                {/* Office location */}
                <div className="flex items-center gap-3 py-4">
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
                        className="shrink-0 text-[var(--muted)]"
                    >
                        <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
                        <circle cx="12" cy="10" r="2.5" />
                    </svg>
                    <div className="min-w-0 flex-1">
                        <h2 className="text-[10px] font-semibold leading-[1.4]">
                            Office location
                        </h2>
                        <span className="mt-1 block text-[11px] leading-[1.5] text-[var(--muted)]">
                            {officeLocation}
                        </span>
                    </div>
                </div>

                {/* Office hours */}
                <div className="flex items-center gap-3 py-4">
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
                        className="shrink-0 text-[var(--muted)]"
                    >
                        <circle cx="12" cy="12" r="10" />
                        <path d="M12 6v6l4 2" />
                    </svg>
                    <div className="min-w-0 flex-1">
                        <h2 className="text-[10px] font-semibold leading-[1.4]">
                            Office hours
                        </h2>
                        <span className="mt-1 block text-[11px] leading-[1.5] text-[var(--muted)]">
                            8:00 AM - 5:00 PM
                        </span>
                    </div>
                </div>
            </div>

            {/* Account assistance reminder */}
            <div
                className="rounded-lg bg-[var(--blue-soft)] p-3 text-[9px]
                            text-left leading-[1.6] text-[var(--muted)]"
            >
                Please provide your group name and username when requesting
                account assistance. Never share your password.
            </div>

            <button type="button" className="landing-submit" onClick={onBack}>
                Back to Login
                <Icon name="arrow" size={18} />
            </button>
        </>
    );
}
