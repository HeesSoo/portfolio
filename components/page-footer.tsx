const SOCIAL_ICONS = [
    { id: 1, label: 'G+' },
    { id: 2, label: '↻' },
    { id: 3, label: '♥' },
    { id: 4, label: '⚐' },
];

export default function PageFooter() {
    return (
        <div className="absolute bottom-8 right-8 flex gap-4">
            {SOCIAL_ICONS.map((icon) => (
                <div
                    key={icon.id}
                    className="w-10 h-10 rounded-full bg-magazine-yellow flex items-center justify-center cursor-pointer hover:scale-110 transition-transform"
                >
                    <span className="text-sm font-bold">{icon.label}</span>
                </div>
            ))}
        </div>
    );
}
