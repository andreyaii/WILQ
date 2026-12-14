import {
    type KeyboardEvent,
    useCallback,
    useEffect,
    useId,
    useRef,
    useState,
} from "react";
import { createPortal } from "react-dom";
import {
    type BookingSubmissionResult,
    type ConsultationSlot,
    formatDate,
    formatTime,
} from "../context/StudentDataContext.tsx";
import {
    BOOKING_TYPES,
    type BookingPurpose,
} from "../pages/studentgroup/bookingWorkflow.ts";
import { Icon } from "./Icon.tsx";

const BOOKING_TYPE_DESCRIPTIONS: Record<BookingPurpose, string> = {
    "Project Consultation": "General project guidance and planning.",
    "Proposal Review": "Feedback on a proposed project or concept.",
    "Progress Review": "Review of ongoing work and project milestones.",
    "Technical Consultation":
        "Assistance with technical issues and implementation.",
    Other: "Concerns outside the listed consultation types.",
};

const SUCCESS_PARTICLES = Array.from({ length: 18 }, (_, index) => index);

function scheduleDatePresentation(value: string) {
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) return undefined;

    return {
        month: formatDate(value, {
            weekday: undefined,
            day: undefined,
            year: undefined,
        }),
        day: String(date.getDate()),
        weekday: formatDate(value, {
            month: undefined,
            day: undefined,
            year: undefined,
        }),
        year: value.slice(0, 4),
    };
}

type PopupPosition = {
    top: number;
    left: number;
    width: number;
    maxHeight: number;
};

type BookingTypeDropdownProps = {
    labelId: string;
    purpose: BookingPurpose | "";
    busy: boolean;
    modalOpen: boolean;
    portalRoot: HTMLDialogElement | null;
    onPurposeChange: (purpose: BookingPurpose) => void;
};

function BookingTypeDropdown({
    labelId,
    purpose,
    busy,
    modalOpen,
    portalRoot,
    onPurposeChange,
}: BookingTypeDropdownProps) {
    const id = useId();
    const valueId = `${id}-value`;
    const listboxId = `${id}-listbox`;
    const triggerRef = useRef<HTMLButtonElement>(null);
    const listboxRef = useRef<HTMLDivElement>(null);
    const [isOpen, setIsOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const [popupPosition, setPopupPosition] = useState<PopupPosition | null>(
        null,
    );
    const popupOpen =
        isOpen && modalOpen && !busy && Boolean(portalRoot && popupPosition);

    const selectedIndex = () => {
        const index = BOOKING_TYPES.findIndex(
            (bookingType) => bookingType === purpose,
        );
        return index < 0 ? 0 : index;
    };

    const updatePopupPosition = useCallback(() => {
        const trigger = triggerRef.current;
        if (!trigger) return;

        const bounds = trigger.getBoundingClientRect();
        const spaceAbove = bounds.top - 8;
        const spaceBelow = window.innerHeight - bounds.bottom - 8;
        const estimatedHeight = Math.min(260, BOOKING_TYPES.length * 64 + 8);
        const openAbove =
            spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
        const availableSpace = openAbove ? spaceAbove : spaceBelow;
        const maxHeight = Math.max(80, Math.min(260, availableSpace));
        const width = Math.min(bounds.width, window.innerWidth - 32);
        const left = Math.max(
            16,
            Math.min(bounds.left, window.innerWidth - width - 16),
        );
        const top = openAbove
            ? Math.max(8, bounds.top - maxHeight - 8)
            : Math.max(
                  8,
                  Math.min(
                      bounds.bottom + 8,
                      window.innerHeight - maxHeight - 8,
                  ),
              );

        setPopupPosition({ top, left, width, maxHeight });
    }, []);

    const openMenu = () => {
        setActiveIndex(selectedIndex());
        setIsOpen(true);
    };

    const selectOption = (bookingType: BookingPurpose) => {
        onPurposeChange(bookingType);
        setIsOpen(false);
        setPopupPosition(null);
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (!isOpen) {
                openMenu();
                return;
            }
            setActiveIndex((current) =>
                event.key === "ArrowDown"
                    ? (current + 1) % BOOKING_TYPES.length
                    : (current - 1 + BOOKING_TYPES.length) %
                      BOOKING_TYPES.length,
            );
            return;
        }

        if (event.key === "Home" || event.key === "End") {
            event.preventDefault();
            setIsOpen(true);
            setActiveIndex(
                event.key === "Home" ? 0 : BOOKING_TYPES.length - 1,
            );
            return;
        }

        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (isOpen) {
                selectOption(BOOKING_TYPES[activeIndex]);
            } else {
                openMenu();
            }
            return;
        }

        if (event.key === "Escape" && isOpen) {
            event.preventDefault();
            setIsOpen(false);
            setPopupPosition(null);
            return;
        }

        if (event.key.length === 1 && /\S/.test(event.key)) {
            const search = event.key.toLocaleLowerCase();
            const startIndex = isOpen ? activeIndex + 1 : selectedIndex();
            const nextIndex = Array.from(
                { length: BOOKING_TYPES.length },
                (_, offset) => (startIndex + offset) % BOOKING_TYPES.length,
            ).find((index) =>
                BOOKING_TYPES[index].toLocaleLowerCase().startsWith(search),
            );

            if (nextIndex !== undefined) {
                event.preventDefault();
                setActiveIndex(nextIndex);
                setIsOpen(true);
            }
        }
    };

    useEffect(() => {
        if (!modalOpen || busy) {
            setIsOpen(false);
            setPopupPosition(null);
        }
    }, [busy, modalOpen]);

    useEffect(() => {
        if (!isOpen || !modalOpen || busy || !portalRoot) return;

        const handleOutsidePointer = (event: PointerEvent) => {
            const target = event.target;
            if (!(target instanceof Node)) return;
            if (
                !triggerRef.current?.contains(target) &&
                !listboxRef.current?.contains(target)
            ) {
                setIsOpen(false);
                setPopupPosition(null);
            }
        };

        updatePopupPosition();
        document.addEventListener("pointerdown", handleOutsidePointer);
        window.addEventListener("resize", updatePopupPosition);
        window.addEventListener("scroll", updatePopupPosition, true);
        return () => {
            document.removeEventListener("pointerdown", handleOutsidePointer);
            window.removeEventListener("resize", updatePopupPosition);
            window.removeEventListener("scroll", updatePopupPosition, true);
        };
    }, [busy, isOpen, modalOpen, portalRoot, updatePopupPosition]);

    useEffect(() => {
        if (!popupOpen) return;
        document
            .getElementById(`${id}-option-${activeIndex}`)
            ?.scrollIntoView({ block: "nearest" });
    }, [activeIndex, id, popupOpen]);

    const listbox =
        popupOpen && popupPosition && portalRoot
            ? createPortal(
                  <div
                      ref={listboxRef}
                      id={listboxId}
                      role="listbox"
                      aria-labelledby={labelId}
                      className="booking-summary-purpose-listbox"
                      style={{
                          top: popupPosition.top,
                          left: popupPosition.left,
                          width: popupPosition.width,
                          maxHeight: popupPosition.maxHeight,
                      }}
                  >
                      {BOOKING_TYPES.map((bookingType, index) => {
                          const selected = purpose === bookingType;
                          return (
                              <div
                                  key={bookingType}
                                  id={`${id}-option-${index}`}
                                  role="option"
                                  aria-selected={selected}
                                  data-active={activeIndex === index}
                                  className="booking-summary-purpose-option"
                                  onMouseDown={(event) =>
                                      event.preventDefault()
                                  }
                                  onMouseEnter={() =>
                                      setActiveIndex(index)
                                  }
                                  onClick={() => selectOption(bookingType)}
                              >
                                  <span>
                                      <strong>{bookingType}</strong>
                                      <small>
                                          {BOOKING_TYPE_DESCRIPTIONS[
                                              bookingType
                                          ]}
                                      </small>
                                  </span>
                                  {selected && (
                                      <Icon name="check" size={16} />
                                  )}
                              </div>
                          );
                      })}
                  </div>,
                  portalRoot,
              )
            : null;

    return (
        <>
            <button
                ref={triggerRef}
                id={`${id}-control`}
                type="button"
                role="combobox"
                aria-labelledby={`${labelId} ${valueId}`}
                aria-haspopup="listbox"
                aria-expanded={popupOpen}
                aria-controls={popupOpen ? listboxId : undefined}
                aria-activedescendant={
                    popupOpen ? `${id}-option-${activeIndex}` : undefined
                }
                aria-required="true"
                disabled={busy}
                className="booking-summary-purpose-trigger"
                data-placeholder={!purpose}
                onClick={() => {
                    if (isOpen) {
                        setIsOpen(false);
                        setPopupPosition(null);
                    } else {
                        openMenu();
                    }
                }}
                onKeyDown={handleKeyDown}
            >
                <span id={valueId}>
                    {purpose || "Select a booking type"}
                </span>
                <Icon name="chevron" size={16} />
            </button>
            {listbox}
        </>
    );
}

type SummaryProps = {
    slot: ConsultationSlot | undefined;
    busy: boolean;
    submitting: boolean;
    reconciling: boolean;
    dismissBlocked: boolean;
    disabled: boolean;
    purpose: BookingPurpose | "";
    error?: string;
    submission: BookingSubmissionResult | null;
    onPurposeChange: (purpose: BookingPurpose) => void;
    onSubmit: () => void;
    onCheckSubmissionStatus?: () => void;
    onBackToDashboard: () => void;
    onViewBookingDetails: (reference: string) => void;
    modalOpen: boolean;
    portalRoot: HTMLDialogElement | null;
};

function BookingSummaryContent({
    slot,
    busy,
    submitting,
    reconciling,
    disabled,
    purpose,
    error,
    submission,
    onPurposeChange,
    onSubmit,
    onCheckSubmissionStatus,
    onBackToDashboard,
    onViewBookingDetails,
    modalOpen,
    portalRoot,
}: SummaryProps) {
    const purposeLabelId = useId();
    if (submission) {
        const { booking, schedule, instructor: responseInstructor } =
            submission;
        const datePresentation = scheduleDatePresentation(schedule.date);
        const instructor = responseInstructor.trim();
        const showInstructor =
            instructor && instructor.toLowerCase() !== "instructor";
        const reviewStatus =
            booking.status === "Pending"
                ? "Pending review"
                : booking.status === "Approved"
                  ? "Approved"
                  : booking.status;

        return (
            <div className="booking-summary-result">
                <section
                    className="booking-summary-result-summary"
                    aria-labelledby="wilq-booking-result-purpose"
                >
                    <div className="booking-summary-result-heading">
                        <span className="booking-summary-result-status-label">
                            Booking status
                        </span>
                        <p
                            className={
                                "booking-summary-review-status" +
                                (booking.status === "Pending"
                                    ? " booking-summary-review-status-pending"
                                    : "")
                            }
                        >
                            <Icon
                                name={
                                    booking.status === "Pending"
                                        ? "clock"
                                        : "info"
                                }
                                size={14}
                            />
                            <span>{reviewStatus}</span>
                        </p>
                    </div>
                    <div
                        className={
                            "booking-summary-result-content" +
                            (datePresentation
                                ? ""
                                : " booking-summary-result-content-no-date")
                        }
                    >
                        {datePresentation && (
                            <time
                                className="booking-date-tile"
                                dateTime={schedule.date}
                                aria-label={`${datePresentation.weekday}, ${datePresentation.month} ${datePresentation.day}, ${datePresentation.year}`}
                            >
                                <span>{datePresentation.month}</span>
                                <strong>{datePresentation.day}</strong>
                                <small>{datePresentation.weekday}</small>
                            </time>
                        )}
                        <div className="booking-summary-result-information">
                            <div className="booking-summary-result-field booking-summary-result-field-schedule">
                                <span className="booking-summary-result-label">
                                    {datePresentation
                                        ? `Requested schedule · ${datePresentation.year}`
                                        : "Requested schedule"}
                                </span>
                                <strong>
                                    {datePresentation
                                        ? `${formatTime(schedule.startTime)} – ${formatTime(schedule.endTime)}`
                                        : "Schedule unavailable"}
                                </strong>
                            </div>
                            <div className="booking-summary-result-metadata">
                                {showInstructor && (
                                    <div className="booking-summary-result-field">
                                        <span className="booking-summary-result-label">
                                            Instructor
                                        </span>
                                        <strong>{instructor}</strong>
                                    </div>
                                )}
                                <div className="booking-summary-result-field">
                                    <span className="booking-summary-result-label">
                                        Booking type
                                    </span>
                                    <strong id="wilq-booking-result-purpose">
                                        {booking.purpose}
                                    </strong>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
                <div className="booking-summary-result-actions">
                    <button
                        type="button"
                        className="secondary-button"
                        onClick={onBackToDashboard}
                    >
                        Back to dashboard
                    </button>
                    <button
                        type="button"
                        className="primary-button"
                        onClick={() =>
                            onViewBookingDetails(booking.reference)
                        }
                    >
                        View booking details
                    </button>
                </div>
            </div>
        );
    }

    if (!slot) return null;
    const instructor = slot.instructor.trim();
    const showInstructor =
        instructor && instructor.toLowerCase() !== "instructor";

    return (
        <>
            <div className="booking-summary-schedule">
                <p className="booking-summary-date">
                    <Icon name="calendar" size={16} />
                    {formatDate(slot.date, { weekday: "long" })}
                </p>
                <p className="booking-summary-time">
                    <Icon name="clock" size={16} />
                    <strong>
                        {formatTime(slot.startTime)} –{" "}
                        {formatTime(slot.endTime)}
                    </strong>
                </p>
            </div>
            {showInstructor && (
                <div className="booking-summary-instructor">
                    <Icon name="user" size={18} />
                    <span>
                        <span>Instructor</span>
                        <strong>{instructor}</strong>
                    </span>
                </div>
            )}
            <div className="booking-summary-purpose">
                <span
                    id={purposeLabelId}
                    className="booking-summary-purpose-label"
                >
                    Booking type
                </span>
                <BookingTypeDropdown
                    labelId={purposeLabelId}
                    purpose={purpose}
                    busy={busy}
                    modalOpen={modalOpen}
                    portalRoot={portalRoot}
                    onPurposeChange={onPurposeChange}
                />
            </div>
            {error && (
                <div className="booking-summary-error-wrap">
                    <p role="alert" className="booking-summary-error">
                        <Icon name="info" size={16} />
                        {error}
                    </p>
                    {onCheckSubmissionStatus && (
                        <button
                            type="button"
                            className="booking-summary-reconcile"
                            disabled={busy}
                            onClick={onCheckSubmissionStatus}
                        >
                            Check booking status
                        </button>
                    )}
                </div>
            )}
            <button
                type="button"
                className="primary-button full booking-summary-submit"
                disabled={disabled || busy}
                onClick={onSubmit}
            >
                {submitting
                    ? "Submitting…"
                    : reconciling
                      ? "Checking booking status…"
                      : busy
                        ? "Checking availability…"
                        : "Submit booking"}
            </button>
            <p className="booking-summary-approval">
                <Icon name="info" size={16} />
                <span>
                    Your slot is held only after successful submission. All
                    bookings are subject to approval.
                </span>
            </p>
        </>
    );
}

type ModalProps = Omit<
    SummaryProps,
    "modalOpen" | "portalRoot"
> & {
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
    const successHeadingRef = useRef<HTMLHeadingElement>(null);
    const animatedBookingReferences = useRef(new Set<string>());
    const [animatedBookingReference, setAnimatedBookingReference] = useState<
        string | null
    >(null);
    const [portalRoot, setPortalRoot] = useState<HTMLDialogElement | null>(
        null,
    );
    const submissionReference = summary.submission?.booking.reference ?? null;

    useEffect(() => {
        setPortalRoot(dialogRef.current);
    }, []);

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

    useEffect(() => {
        if (!open || !summary.submission) return;
        successHeadingRef.current?.focus({ preventScroll: true });
        if (
            !submissionReference ||
            animatedBookingReferences.current.has(submissionReference)
        ) {
            return;
        }
        animatedBookingReferences.current.add(submissionReference);
        setAnimatedBookingReference(submissionReference);
    }, [open, submissionReference, summary.submission]);

    const animateSuccess =
        submissionReference !== null &&
        animatedBookingReference === submissionReference;

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby="wilq-booking-modal-title"
            aria-describedby="wilq-booking-modal-description"
            onCancel={(event) => {
                event.preventDefault();
                if (!summary.dismissBlocked) onDismiss();
            }}
            onKeyDownCapture={(event) => {
                if (event.key !== "Escape") return;
                const openDropdown =
                    dialogRef.current?.querySelector<HTMLButtonElement>(
                        '[role="combobox"][aria-expanded="true"]',
                    );
                if (!openDropdown) return;
                event.preventDefault();
                event.stopPropagation();
                openDropdown.click();
            }}
            onClick={(event) => {
                if (
                    event.target === event.currentTarget &&
                    !summary.dismissBlocked
                ) {
                    onDismiss();
                }
            }}
            className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-transparent p-4 opacity-0 transition-[opacity,display,overlay] transition-discrete duration-150 open:grid open:place-items-center open:opacity-100 starting:open:opacity-0 backdrop:bg-black/45 motion-reduce:transition-none"
        >
            <section className="booking-summary-modal w-full max-w-md rounded-2xl bg-white p-6 text-[var(--ink)]">
                <header className="booking-summary-header">
                    <div className="booking-summary-heading">
                        {summary.submission ? (
                            <div className="booking-summary-success-acknowledgment">
                                <span
                                    className={
                                        "booking-summary-success-mark" +
                                        (animateSuccess
                                            ? " booking-summary-success-mark-animated"
                                            : "")
                                    }
                                    aria-hidden="true"
                                >
                                    <span className="booking-summary-success-check">
                                        <Icon name="check" size={18} />
                                    </span>
                                    {animateSuccess && (
                                        <span className="booking-summary-success-particles">
                                            {SUCCESS_PARTICLES.map(
                                                (particle) => (
                                                    <span
                                                        className="booking-summary-success-particle"
                                                        key={particle}
                                                    />
                                                ),
                                            )}
                                        </span>
                                    )}
                                </span>
                                <div className="booking-summary-success-copy">
                                    <h2
                                        id="wilq-booking-modal-title"
                                        ref={successHeadingRef}
                                        tabIndex={-1}
                                        className="booking-summary-success-title"
                                    >
                                        Booking submitted
                                    </h2>
                                    <p
                                        id="wilq-booking-modal-description"
                                        role="status"
                                        aria-live="polite"
                                    >
                                        Awaiting consultation approval.
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <>
                                <h2 id="wilq-booking-modal-title">
                                    Confirm your booking
                                </h2>
                                <p id="wilq-booking-modal-description">
                                    Review your schedule and select a booking type.
                                </p>
                            </>
                        )}
                    </div>
                    <button
                        ref={closeRef}
                        type="button"
                        aria-label={
                            summary.dismissBlocked
                                ? "Booking submission in progress"
                                : summary.submission
                                  ? "Close booking submission result"
                                  : "Close booking confirmation"
                        }
                        disabled={summary.dismissBlocked}
                        onClick={onDismiss}
                        className="booking-summary-close"
                    >
                        <Icon name="close" size={16} />
                    </button>
                </header>
                <BookingSummaryContent
                    slot={slot}
                    {...summary}
                    modalOpen={open}
                    portalRoot={portalRoot}
                />
            </section>
        </dialog>
    );
}
