"use client";

import { useState, useEffect } from "react";
import BookPage from "./book-page";
import PageIndicator from "./page-indicator";
import { useTouchNavigation } from "../hooks/useTouchNavigation";

interface PageContent {
    id: number;
    type: string;
}

const PAGES: PageContent[] = [
    { id: 0, type: 'cover' },
    { id: 1, type: 'overlay' },
    { id: 2, type: 'content' },
    { id: 3, type: 'quote' },
    { id: 4, type: 'multi-section' },
    { id: 5, type: 'footer' },
    { id: 6, type: 'image-bg' },
    { id: 7, type: 'content-page' },
];

export default function MagazineBook() {
    const [currentPage, setCurrentPage] = useState<number>(0);

    const handlePageChange = (pageId: number) => {
        if (pageId >= 0 && pageId < PAGES.length) {
            setCurrentPage(pageId);
        }
    };

    const handleNext = () => {
        if (currentPage < PAGES.length - 1) {
            setCurrentPage(prev => prev + 1);
        }
    };

    const handlePrev = () => {
        if (currentPage > 0) {
            setCurrentPage(prev => prev - 1);
        }
    };

    const { handleTouchStart, handleTouchMove, handleTouchEnd } = useTouchNavigation(handleNext, handlePrev);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'ArrowRight') {
                if (currentPage < PAGES.length - 1) {
                    setCurrentPage(prev => prev + 1);
                }
            } else if (e.key === 'ArrowLeft') {
                if (currentPage > 0) {
                    setCurrentPage(prev => prev - 1);
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [currentPage]);

    return (
        <div
            className="relative w-full h-screen overflow-hidden bg-magazine-bg"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
        >
            <div
                className="relative w-full h-full flex items-center justify-center"
                style={{ perspective: '1800px' }}
            >
                <div className="absolute left-0 w-1/2 h-full">
                    <div className="w-full h-full bg-white shadow-2xl"></div>
                </div>

                <div className="absolute right-0 w-1/2 h-full" style={{ transformStyle: 'preserve-3d' }}>
                    {PAGES.map((page, index) => {
                        const isFlipped = currentPage > index;
                        const zIndex = isFlipped ? PAGES.length - index : index;

                        return (
                            <BookPage
                                key={page.id}
                                page={page}
                                pageNumber={index + 1}
                                isFlipped={isFlipped}
                                zIndex={zIndex}
                                onNext={handleNext}
                                onPrev={handlePrev}
                                totalPages={PAGES.length}
                                isActive={currentPage === index}
                            />
                        );
                    })}
                </div>
            </div>

            <PageIndicator
                pages={PAGES}
                currentPage={currentPage}
                onPageChange={handlePageChange}
            />
        </div>
    );
}
