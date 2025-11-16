"use client";

import PageHeader from "./page-header";
import PageFooter from "./page-footer";
import PageNavigation from "./page-navigation";
import { renderPageContent } from "./page-content";

interface BookPageProps {
    page: { id: number; type: string };
    pageNumber: number;
    isFlipped: boolean;
    zIndex: number;
    onNext: () => void;
    onPrev: () => void;
    totalPages: number;
    isActive: boolean;
}

export default function BookPage({
    page,
    pageNumber,
    isFlipped,
    zIndex,
    onNext,
    onPrev,
    totalPages,
    isActive,
}: BookPageProps) {
    return (
        <div
            className="absolute w-full h-full transition-all duration-1000 ease-magazine"
            style={{
                transformStyle: 'preserve-3d',
                transformOrigin: 'left center',
                transform: isFlipped ? 'rotateY(-180deg)' : 'rotateY(0deg)',
                zIndex: zIndex,
                filter: isFlipped ? 'brightness(0.9)' : 'brightness(1)',
            }}
        >
            <div
                className="absolute w-full h-full bg-white"
                style={{
                    backfaceVisibility: 'hidden',
                    transform: 'rotateY(0deg)',
                    boxShadow: isFlipped
                        ? 'none'
                        : '-5px 0 15px rgba(0, 0, 0, 0.1), -10px 0 30px rgba(0, 0, 0, 0.05)',
                }}
            >
                <div className="relative w-full h-full">
                    <PageHeader pageNumber={pageNumber} />

                    <PageNavigation
                        pageNumber={pageNumber}
                        totalPages={totalPages}
                        onNext={onNext}
                        onPrev={onPrev}
                    />

                    <div className="absolute inset-0 flex items-center justify-center px-16">
                        {renderPageContent(page.type, isActive)}
                    </div>

                    <PageFooter />
                </div>
            </div>

            <div
                className="absolute w-full h-full bg-gray-50"
                style={{
                    backfaceVisibility: 'hidden',
                    transform: 'rotateY(180deg)',
                    boxShadow: '5px 0 15px rgba(0, 0, 0, 0.1)',
                }}
            />
        </div>
    );
}
