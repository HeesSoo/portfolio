interface PageNavigationProps {
    pageNumber: number;
    totalPages: number;
    onNext: () => void;
    onPrev: () => void;
}

export default function PageNavigation({ pageNumber, totalPages, onNext, onPrev }: PageNavigationProps) {
    return (
        <>
            {pageNumber > 1 && (
                <button
                    onClick={onPrev}
                    className="absolute top-1/2 left-8 -translate-y-1/2 w-10 h-10 rounded-full border-2 border-magazine-yellow cursor-pointer hover:shadow-[0_0_0_10px_rgba(255,206,20,0.3)] transition-all flex items-center justify-center z-20"
                    aria-label="Previous page"
                >
                    <span className="text-magazine-yellow text-2xl">‹</span>
                </button>
            )}

            {pageNumber < totalPages && (
                <button
                    onClick={onNext}
                    className="absolute top-1/2 right-8 -translate-y-1/2 w-10 h-10 rounded-full border-2 border-magazine-yellow cursor-pointer hover:shadow-[0_0_0_10px_rgba(255,206,20,0.3)] transition-all flex items-center justify-center z-20"
                    aria-label="Next page"
                >
                    <span className="text-magazine-yellow text-2xl">›</span>
                </button>
            )}
        </>
    );
}
