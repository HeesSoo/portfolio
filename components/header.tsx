import { useState, useEffect } from "react";

export default function Header() {
    const [scrollPercent, setScrollPercent] = useState<string>("0");

    const getScrollPercentage = () => {
        const scroll = document.documentElement.scrollTop;
        const scrollHeight = document.documentElement.scrollHeight;
        const clientHeight = document.documentElement.clientHeight;
    
        const viewport = scrollHeight - clientHeight;
        const percentage = (scroll / viewport) * 100;
      
        return setScrollPercent(String(Math.floor(percentage)));
    };

    useEffect(() => {
        getScrollPercentage();
        window.addEventListener('scroll', getScrollPercentage);

        return () => window.removeEventListener('scroll', getScrollPercentage);
    }, []);

    return (
        <div className="w-full sticky bg-white top-0 z-1">
            <ul className="flex w-[820px] h-[60px] m-auto items-center gap-8">
                <li className="w-[auto]">
                    <a href="javascript:void(0)">Home</a>
                </li>
                <li className="w-[auto]">
                    <a href="javascript:void(0)">Skill</a>
                </li>
                <li className="w-[auto]">
                    <a href="javascript:void(0)">Career</a>
                </li>
                <li className="w-[auto]">
                    <a href="javascript:void(0)">Side Project</a>
                </li>
                <li className="w-[auto]">
                    <a href="javascript:void(0)">Contact</a>
                </li>
            </ul>
            <div className="h-[1px] bg-black transition-all duration-500 ease-in-out" style={{width: `${scrollPercent}%`}}></div>
        </div>
    );
}