interface PageHeaderProps {
    pageNumber: number;
}

export default function PageHeader({ pageNumber }: PageHeaderProps) {
    return (
        <>
            <div className="absolute top-8 left-8 text-2xl font-bold tracking-widest">
                FASHION
            </div>

            <div className="absolute top-8 right-8 text-lg font-light">
                {String(pageNumber).padStart(2, '0')}
            </div>

            <div className="absolute top-8 right-20 w-8 h-6 flex flex-col justify-between cursor-pointer hover:opacity-70 transition-opacity">
                <div className="w-full h-0.5 bg-black"></div>
                <div className="w-full h-0.5 bg-black"></div>
                <div className="w-full h-0.5 bg-black"></div>
            </div>
        </>
    );
}
