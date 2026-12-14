export default function BookingStatusBadge({
    status,
    label,
}: {
    status: string;
    label?: string;
}) {
    const variant = status === "Pending review" ? "Pending" : status;
    return (
        <span
            className={
                "status status-" + variant.toLowerCase().replaceAll(" ", "-")
            }
        >
            <i />
            {label ?? (status === "Pending" ? "Pending review" : status)}
        </span>
    );
}
