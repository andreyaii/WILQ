import { useEffect, useRef, useState } from "react";

export default function CalendarStatusLegend({
    isInstructorView,
}: {
    isInstructorView: boolean;
}) {
    const [isOpen, setIsOpen] = useState(false);
    const controlRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const statuses = isInstructorView
        ? [
              { className: "valid", label: "Valid" },
              { className: "current", label: "In progress" },
          ]
        : [
              { className: "valid", label: "Valid" },
              { className: "invalid", label: "Invalid" },
              { className: "pending", label: "Pending" },
              { className: "current", label: "In progress" },
          ];

    useEffect(() => {
        if (!isOpen) return;

        const closeOnOutsidePointer = (event: PointerEvent) => {
            if (
                event.target instanceof Node &&
                !controlRef.current?.contains(event.target)
            ) {
                setIsOpen(false);
            }
        };
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key !== "Escape") return;
            setIsOpen(false);
            buttonRef.current?.focus();
        };

        document.addEventListener("pointerdown", closeOnOutsidePointer);
        document.addEventListener("keydown", closeOnEscape);
        return () => {
            document.removeEventListener("pointerdown", closeOnOutsidePointer);
            document.removeEventListener("keydown", closeOnEscape);
        };
    }, [isOpen]);

    return (
        <div className="nas-calendar-legend-control" ref={controlRef}>
            <button
                type="button"
                className="nas-calendar-legend-toggle"
                aria-label="View booking status legend"
                aria-expanded={isOpen}
                aria-controls="nas-booking-status-legend"
                onClick={() => setIsOpen((open) => !open)}
                ref={buttonRef}
            >
                ?
            </button>
            {isOpen && (
                <div
                    className="nas-calendar-legend"
                    id="nas-booking-status-legend"
                    role="region"
                    aria-label="Booking status legend"
                >
                    <ul>
                        {statuses.map((status) => (
                            <li key={status.className}>
                                <span
                                    className={
                                        "nas-calendar-legend-dot " +
                                        status.className
                                    }
                                />
                                {status.label}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}
