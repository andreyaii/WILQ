import { useEffect, useRef } from "react";
import {
    type ConsultationSlot,
    formatDate,
    formatTime,
} from "../context/StudentDataContext.tsx";
import { Icon } from "./Icon.tsx";

type SummaryProps = {
    slot: ConsultationSlot;
    busy: boolean;
    disabled: boolean;
    error?: string;
    onContinue: () => void;
};

// Reused by the modal and the summary below the time columns.
function BookingSummaryContent({
    slot,
    busy,
    disabled,
    error,
    onContinue,
}: SummaryProps) {
    return (
        <>
            <div className="mt-5 rounded-xl bg-[var(--mustard-soft)] p-4">
                <p className="text-xs font-semibold text-[var(--secondary)]">
                    {formatDate(slot.date, { weekday: "long" })}
                </p>
                <h3 className="mt-1 text-lg font-bold">{slot.topic}</h3>
            </div>
            <div className="summary-list mt-5">
                <div>
                    <Icon name="clock" size={17} />
                    <span>
                        Time
                        <strong>
                            {formatTime(slot.startTime)} –{" "}
                            {formatTime(slot.endTime)}
                        </strong>
                    </span>
                </div>
                <div>
                    <Icon name="user" size={17} />
                    <span>
                        Facilitator<strong>{slot.instructor}</strong>
                    </span>
                </div>
            </div>
            {error && (
                <p
                    role="alert"
                    className="mb-3 rounded-lg bg-[var(--red-soft)] p-3 text-sm text-[var(--red)]"
                >
                    {error}
                </p>
            )}
            <button
                type="button"
                className="primary-button full"
                disabled={disabled || busy}
                onClick={onContinue}
            >
                {busy ? "Checking availability…" : "Continue to booking"}
                <Icon name="arrow" size={17} />
            </button>
            <p className="selection-footnote">
                Your slot is not reserved until you submit the booking.
            </p>
        </>
    );
}

type ModalProps = Omit<SummaryProps, "slot"> & {
    slot: ConsultationSlot | undefined;
    open: boolean;
    onDismiss: () => void;
};

export default function BookingSummaryModal({
    slot,
    open,
    onDismiss,
    ...summary
}: ModalProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const closeRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog || !open) return;
        const previousFocus = document.activeElement;
        const htmlOverflow = document.documentElement.style.overflow;
        const bodyOverflow = document.body.style.overflow;
        document.documentElement.style.overflow = "hidden";
        document.body.style.overflow = "hidden";
        if (!dialog.open) dialog.showModal();
        closeRef.current?.focus();
        return () => {
            if (dialog.open) dialog.close();
            document.documentElement.style.overflow = htmlOverflow;
            document.body.style.overflow = bodyOverflow;
            if (
                previousFocus instanceof HTMLElement &&
                previousFocus.isConnected
            ) {
                previousFocus.focus();
            }
        };
    }, [open]);

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby="wilq-booking-summary-title"
            onCancel={(event) => {
                event.preventDefault();
                onDismiss();
            }}
            onClick={(event) => {
                if (event.target === event.currentTarget) onDismiss();
            }}
            className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-transparent p-4 opacity-0 transition-[opacity,display,overlay] transition-discrete duration-150 open:grid open:place-items-center open:opacity-100 starting:open:opacity-0 backdrop:bg-black/45 motion-reduce:transition-none"
        >
            <section className="w-full max-w-md rounded-2xl border border-[var(--line)] bg-white p-5 text-[var(--ink)] shadow-2xl sm:p-6">
                <header className="flex items-center justify-between gap-3">
                    <h2
                        id="wilq-booking-summary-title"
                        className="text-lg font-bold"
                    >
                        Booking Summary
                    </h2>
                    <button
                        ref={closeRef}
                        type="button"
                        aria-label="Close booking summary"
                        onClick={onDismiss}
                        className="grid size-9 shrink-0 place-items-center rounded-lg text-[var(--secondary)] hover:bg-[var(--blue-soft)] focus-visible:outline-2 focus-visible:outline-[var(--navy)]"
                    >
                        <Icon name="close" size={20} />
                    </button>
                </header>
                {slot && <BookingSummaryContent slot={slot} {...summary} />}
            </section>
        </dialog>
    );
}
