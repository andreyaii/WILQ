import { Icon } from "./Icon";

export function shortenReference(reference: string) {
    return reference.length > 18
        ? `${reference.slice(0, 10)}…${reference.slice(-5)}`
        : reference;
}

export function BookingToolbar<T extends string>({
    filters,
    filter,
    countFor,
    query,
    onFilter,
    onSearch,
}: {
    filters: readonly T[];
    filter: T;
    countFor: (value: T) => number;
    query: string;
    onFilter: (value: T) => void;
    onSearch: (value: string) => void;
}) {
    return (
        <div className="table-toolbar">
            <div
                className="booking-filters-viewport"
                role="group"
                aria-label="Filter bookings"
            >
                <div className="tabs booking-filters">
                    {filters.map((value) => {
                        const count = countFor(value);
                        return (
                            <button
                                key={value}
                                type="button"
                                aria-label={`${value} bookings (${count})`}
                                aria-pressed={filter === value}
                                className={filter === value ? "active" : ""}
                                onClick={() => onFilter(value)}
                            >
                                {value}
                                <span>{count}</span>
                            </button>
                        );
                    })}
                </div>
            </div>
            <label className="search-box booking-search">
                <Icon name="search" size={16} />
                <input
                    type="search"
                    value={query}
                    onChange={(event) => onSearch(event.target.value)}
                    placeholder="Search bookings"
                    aria-label="Search bookings"
                    autoComplete="off"
                />
            </label>
        </div>
    );
}

export function BookingFooter({
    total,
    currentPage,
    pageSize,
    onPage,
}: {
    total: number;
    currentPage: number;
    pageSize: number;
    onPage: (page: number) => void;
}) {
    const totalPages = Math.ceil(total / pageSize);
    const startIndex = (currentPage - 1) * pageSize;
    const displayedStart = total === 0 ? 0 : startIndex + 1;
    const displayedEnd = Math.min(startIndex + pageSize, total);

    return (
        <div className="table-footer">
            <span>
                Showing {displayedStart}–{displayedEnd} of {total} booking
                {total === 1 ? "" : "s"}
            </span>
            {totalPages > 1 && (
                <nav className="pagination-controls" aria-label="Booking pages">
                    <button
                        type="button"
                        aria-label="Previous page"
                        disabled={currentPage === 1}
                        onClick={() => onPage(currentPage - 1)}
                    >
                        ‹
                    </button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                        (page) => (
                            <button
                                key={page}
                                type="button"
                                className={currentPage === page ? "active" : ""}
                                onClick={() => onPage(page)}
                                aria-current={
                                    currentPage === page ? "page" : undefined
                                }
                            >
                                {page}
                            </button>
                        ),
                    )}
                    <button
                        type="button"
                        aria-label="Next page"
                        disabled={currentPage === totalPages}
                        onClick={() => onPage(currentPage + 1)}
                    >
                        ›
                    </button>
                </nav>
            )}
        </div>
    );
}
