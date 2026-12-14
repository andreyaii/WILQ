import type { BrowserQRCodeReader as BrowserQRCodeReaderType } from "@zxing/browser";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
    type BookingVerification as BookingVerificationData,
    verifyInstructorBooking,
    verifyNasBooking,
} from "../../api/booking";
import { ApiError } from "../../api/client";
import { Icon } from "../../components/Icon";
import { useAuth } from "../../context/AuthContext";

type ScannerControls = Awaited<
    ReturnType<BrowserQRCodeReaderType["decodeFromVideoDevice"]>
>;

function formatConsultationTime(value: string) {
    const date = new Date(`${value}Z`);
    return new Intl.DateTimeFormat("en-PH", {
        dateStyle: "full",
        timeStyle: "short",
        timeZone: "UTC",
    }).format(date);
}

export default function BookingVerification() {
    const { reference } = useParams();
    const navigate = useNavigate();
    const { currentUser } = useAuth();
    const [referenceInput, setReferenceInput] = useState(reference ?? "");
    const [lookupRequestId, setLookupRequestId] = useState(0);
    const lookupRequestIdRef = useRef(0);
    const [booking, setBooking] = useState<BookingVerificationData | null>(
        null,
    );
    const [isLoading, setIsLoading] = useState(false);
    const [lookupError, setLookupError] = useState("");
    const [isRecordNotFound, setIsRecordNotFound] = useState(false);
    const [isScanning, setIsScanning] = useState(false);
    const [scannerError, setScannerError] = useState("");
    const videoRef = useRef<HTMLVideoElement>(null);
    const scannerControlsRef = useRef<ScannerControls | null>(null);
    const scannerGenerationRef = useRef(0);

    useEffect(() => {
        setReferenceInput(reference ?? "");
    }, [reference]);

    useEffect(() => {
        if (!reference) {
            setBooking(null);
            setLookupError("");
            setIsRecordNotFound(false);
            setIsLoading(false);
            return;
        }

        if (currentUser?.role !== "NAS" && currentUser?.role !== "INSTRUCTOR") {
            return;
        }

        let active = true;
        const requestId = lookupRequestId;
        setBooking(null);
        setLookupError("");
        setIsRecordNotFound(false);
        setIsLoading(true);

        const request =
            currentUser.role === "NAS"
                ? verifyNasBooking(reference)
                : verifyInstructorBooking(reference);

        request
            .then((response) => {
                if (active && requestId === lookupRequestIdRef.current) {
                    setBooking(response);
                }
            })
            .catch((error: unknown) => {
                if (active && requestId === lookupRequestIdRef.current) {
                    setIsRecordNotFound(
                        error instanceof ApiError && error.status === 404,
                    );
                    setLookupError(
                        error instanceof Error
                            ? error.message
                            : "Unable to verify this booking.",
                    );
                }
            })
            .finally(() => {
                if (active && requestId === lookupRequestIdRef.current) {
                    setIsLoading(false);
                }
            });

        return () => {
            active = false;
        };
    }, [currentUser?.role, lookupRequestId, reference]);

    useEffect(
        () => () => {
            scannerGenerationRef.current += 1;
            scannerControlsRef.current?.stop();
        },
        [],
    );

    const stopScanner = () => {
        scannerGenerationRef.current += 1;
        scannerControlsRef.current?.stop();
        scannerControlsRef.current = null;
        setIsScanning(false);
    };

    const requestLookupAgain = () => {
        const requestId = lookupRequestIdRef.current + 1;
        lookupRequestIdRef.current = requestId;
        setLookupRequestId(requestId);
    };

    const handleScannedValue = (value: string, stop: () => void) => {
        let scannedUrl: URL;
        try {
            scannedUrl = new URL(value);
        } catch {
            setScannerError("This is not a WILQ booking QR code.");
            return;
        }

        const match = /^\/booking-verification\/([^/]+)$/.exec(
            scannedUrl.pathname,
        );
        if (scannedUrl.origin !== window.location.origin || !match) {
            setScannerError("This is not a WILQ booking QR code.");
            return;
        }

        let scannedReference: string;
        try {
            scannedReference = decodeURIComponent(match[1]);
        } catch {
            setScannerError("This is not a valid booking QR code.");
            return;
        }

        stop();
        scannerGenerationRef.current += 1;
        scannerControlsRef.current = null;
        setIsScanning(false);
        setScannerError("");
        setReferenceInput(scannedReference);
        setBooking(null);
        requestLookupAgain();
        navigate(
            `/booking-verification/${encodeURIComponent(scannedReference)}`,
        );
    };

    const startScanner = async () => {
        const video = videoRef.current;
        if (!video) {
            setScannerError("Camera preview is unavailable.");
            return;
        }

        stopScanner();
        const scannerGeneration = ++scannerGenerationRef.current;
        setScannerError("");
        setIsScanning(true);
        try {
            const { BrowserQRCodeReader } = await import("@zxing/browser");
            const reader = new BrowserQRCodeReader();
            const controls = await reader.decodeFromVideoDevice(
                undefined,
                video,
                (result, _error, controls) => {
                    if (result) {
                        handleScannedValue(result.getText(), () =>
                            controls.stop(),
                        );
                    }
                },
            );
            if (scannerGeneration !== scannerGenerationRef.current) {
                controls.stop();
                return;
            }
            scannerControlsRef.current = controls;
        } catch (error) {
            if (scannerGeneration === scannerGenerationRef.current) {
                setIsScanning(false);
                setScannerError(
                    error instanceof Error
                        ? error.message
                        : "Unable to start the camera. Enter the booking reference instead.",
                );
            }
        }
    };

    const handleLookup = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const value = referenceInput.trim();
        if (!value) {
            return;
        }
        stopScanner();
        setLookupError("");
        setIsRecordNotFound(false);
        setBooking(null);
        requestLookupAgain();
        navigate(`/booking-verification/${encodeURIComponent(value)}`);
    };

    const isAuthorizedRole =
        currentUser?.role === "NAS" || currentUser?.role === "INSTRUCTOR";
    const displayedBooking = booking?.reference === reference ? booking : null;

    return (
        <main className="student-page booking-verification-page">
            <div className="page-header">
                <div>
                    <span className="eyebrow">Booking management</span>
                    <h1>Booking verification</h1>
                    <p>
                        Scan a Booking QR or look up a booking reference to
                        retrieve its current status.
                    </p>
                </div>
            </div>

            {!isAuthorizedRole ? (
                <section className="panel booking-verification-result">
                    <p role="alert">
                        Booking verification is available to NAS moderators and
                        assigned instructors.
                    </p>
                </section>
            ) : (
                <>
                    <section
                        className="panel booking-verification-tools"
                        aria-label="Scan or look up a booking"
                    >
                        <form
                            className="booking-verification-form"
                            onSubmit={handleLookup}
                        >
                            <label
                                className="booking-verification-field"
                                htmlFor="booking-reference-lookup"
                            >
                                Booking reference
                                <input
                                    id="booking-reference-lookup"
                                    type="text"
                                    value={referenceInput}
                                    onChange={(event) =>
                                        setReferenceInput(event.target.value)
                                    }
                                    placeholder="WILQ-..."
                                    autoComplete="off"
                                    required
                                />
                            </label>
                            <button className="primary-button" type="submit">
                                <Icon name="search" size={16} />
                                Look up booking
                            </button>
                        </form>

                        <button
                            className="secondary-button booking-verification-scan-button"
                            type="button"
                            onClick={
                                isScanning
                                    ? stopScanner
                                    : () => void startScanner()
                            }
                        >
                            {isScanning ? "Stop scanner" : "Scan Booking QR"}
                        </button>

                        <div
                            className="booking-verification-scanner"
                            hidden={!isScanning}
                        >
                            <video
                                ref={videoRef}
                                muted
                                playsInline
                                aria-label="Camera preview for scanning a Booking QR"
                            />
                        </div>

                        {scannerError && (
                            <p
                                className="booking-verification-error"
                                role="alert"
                            >
                                {scannerError}
                            </p>
                        )}
                    </section>

                    {isLoading && (
                        <p
                            className="booking-verification-loading"
                            role="status"
                        >
                            Checking the latest booking record…
                        </p>
                    )}

                    {lookupError && (
                        <section
                            className="panel booking-verification-result"
                            role="alert"
                        >
                            <h2>
                                {isRecordNotFound
                                    ? "Booking record not found."
                                    : "Unable to verify booking."}
                            </h2>
                            {!isRecordNotFound && <p>{lookupError}</p>}
                        </section>
                    )}

                    {displayedBooking && (
                        <section
                            className="panel booking-verification-result"
                            aria-live="polite"
                        >
                            <div className="booking-verification-status-row">
                                <div>
                                    <span className="booking-verification-label">
                                        Booking status
                                    </span>
                                    <h2>{displayedBooking.bookingStatus}</h2>
                                </div>
                                <span
                                    className="booking-verification-badge"
                                    data-status={displayedBooking.bookingStatus
                                        .toLowerCase()
                                        .replace(/\s+/g, "-")}
                                >
                                    {displayedBooking.bookingStatus}
                                </span>
                            </div>

                            <dl className="booking-verification-details">
                                <div>
                                    <dt>Booking reference</dt>
                                    <dd>{displayedBooking.reference}</dd>
                                </div>
                                <div>
                                    <dt>Student group</dt>
                                    <dd>
                                        {displayedBooking.groupName} (
                                        {displayedBooking.groupCode})
                                    </dd>
                                </div>
                                <div>
                                    <dt>Consultation schedule</dt>
                                    <dd>
                                        <time
                                            dateTime={
                                                displayedBooking.consultationStart
                                            }
                                        >
                                            {formatConsultationTime(
                                                displayedBooking.consultationStart,
                                            )}
                                        </time>
                                        {" – "}
                                        <time
                                            dateTime={
                                                displayedBooking.consultationEnd
                                            }
                                        >
                                            {new Intl.DateTimeFormat("en-PH", {
                                                timeStyle: "short",
                                                timeZone: "UTC",
                                            }).format(
                                                new Date(
                                                    `${displayedBooking.consultationEnd}Z`,
                                                ),
                                            )}
                                        </time>
                                    </dd>
                                </div>
                                <div>
                                    <dt>Booking type</dt>
                                    <dd>{displayedBooking.bookingType}</dd>
                                </div>
                                <div>
                                    <dt>Instructor</dt>
                                    <dd>{displayedBooking.instructor}</dd>
                                </div>
                                <div>
                                    <dt>Operational status</dt>
                                    <dd>
                                        {displayedBooking.operationalStatus}
                                    </dd>
                                </div>
                                <div>
                                    <dt>NAS review status</dt>
                                    <dd>{displayedBooking.reviewStatus}</dd>
                                </div>
                            </dl>
                        </section>
                    )}
                </>
            )}
        </main>
    );
}
