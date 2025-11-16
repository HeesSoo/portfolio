interface PageIndicatorProps {
    pages: { id: number }[];
    currentPage: number;
    onPageChange: (pageId: number) => void;
}

export default function PageIndicator({ pages, currentPage, onPageChange }: PageIndicatorProps) {
    return (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-2 z-50">
            {pages.map((page) => (
                <button
                    key={page.id}
                    onClick={() => onPageChange(page.id)}
                    className={`h-2 rounded-full transition-all duration-300 ${
                        currentPage === page.id
                            ? 'bg-magazine-yellow w-8'
                            : 'bg-gray-400 hover:bg-gray-600 w-2'
                    }`}
                    aria-label={`Go to page ${page.id + 1}`}
                />
            ))}
        </div>
    );
}
