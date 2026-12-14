export function renderPageContent(type: string, isActive: boolean) {
    switch (type) {
        case 'cover':
            return <CoverPage />;
        case 'overlay':
            return <OverlayPage />;
        case 'content':
            return <ContentPage />;
        case 'quote':
            return <QuotePage />;
        case 'multi-section':
            return <MultiSectionPage />;
        case 'footer':
            return <FooterPage />;
        case 'image-bg':
            return <ImageBgPage />;
        case 'content-page':
            return <FinalPage />;
        default:
            return null;
    }
}

function CoverPage() {
    return (
        <div className="text-center">
            <h1 className="text-9xl font-bold tracking-[30px] mb-6">FASHION</h1>
            <p className="text-3xl tracking-[15px] text-gray-600">MAGAZINE</p>
        </div>
    );
}

function OverlayPage() {
    return (
        <div className="text-center">
            <div className="absolute inset-0 bg-gradient-to-br from-purple-100 to-pink-100 -z-10"></div>
            <h2 className="text-7xl font-light mb-6">SPRING</h2>
            <h3 className="text-5xl font-bold">COLLECTION</h3>
            <p className="text-2xl mt-8 text-gray-600">2024</p>
        </div>
    );
}

function ContentPage() {
    return (
        <div className="w-full flex gap-12">
            <div className="w-1/2">
                <div className="w-full h-96 bg-gradient-to-br from-gray-200 to-gray-400 rounded-lg"></div>
            </div>
            <div className="w-1/2 flex flex-col justify-center">
                <h4 className="text-4xl font-bold mb-6">NEW TRENDS</h4>
                <h6 className="text-2xl text-gray-600 mb-8">Discover the latest styles</h6>
                <p className="text-lg text-gray-700 leading-relaxed">
                    Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod
                    tempor incididunt ut labore et dolore magna aliqua.
                </p>
            </div>
        </div>
    );
}

function QuotePage() {
    return (
        <blockquote className="text-5xl font-light italic text-center leading-relaxed max-w-4xl">
            &ldquo;Fashion is the armor to survive the reality of everyday life&rdquo;
            <footer className="text-2xl mt-12 not-italic text-gray-600">
                - Bill Cunningham
            </footer>
        </blockquote>
    );
}

function MultiSectionPage() {
    return (
        <div className="w-full flex gap-8">
            {[1, 2, 3].map((i) => (
                <div key={i} className="flex-1">
                    <div className="w-full h-72 bg-gradient-to-br from-gray-200 to-gray-400 mb-6 rounded-lg"></div>
                    <h5 className="text-2xl font-bold mb-3">Section {i}</h5>
                    <p className="text-base text-gray-600">Description for section {i}</p>
                </div>
            ))}
        </div>
    );
}

function FooterPage() {
    return (
        <div className="text-center">
            <h3 className="text-6xl font-bold mb-12">STAY CONNECTED</h3>
            <div className="flex gap-8 justify-center">
                {['Instagram', 'Facebook', 'Twitter'].map((social) => (
                    <div
                        key={social}
                        className="px-8 py-4 text-xl border-2 border-black hover:bg-black hover:text-white transition-all cursor-pointer"
                    >
                        {social}
                    </div>
                ))}
            </div>
        </div>
    );
}

function ImageBgPage() {
    return (
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-300 to-purple-400 flex items-center justify-center">
            <h2 className="text-8xl font-bold text-white">LOOKBOOK</h2>
        </div>
    );
}

function FinalPage() {
    return (
        <div className="w-full">
            <h3 className="text-6xl font-bold mb-12">FINAL PAGE</h3>
            <div className="grid grid-cols-2 gap-12">
                <div>
                    <h4 className="text-3xl font-bold mb-6">About Us</h4>
                    <p className="text-lg text-gray-700 leading-relaxed">
                        We are a fashion magazine dedicated to bringing you the latest trends
                        and styles from around the world.
                    </p>
                </div>
                <div>
                    <h4 className="text-3xl font-bold mb-6">Contact</h4>
                    <p className="text-lg text-gray-700 leading-relaxed">
                        Email: fashion@magazine.com
                        <br />
                        Phone: +1 234 567 8900
                    </p>
                </div>
            </div>
        </div>
    );
}
