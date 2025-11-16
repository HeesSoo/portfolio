import { useState, useEffect, useRef } from "react";

export default function Header() {
    const [scrollPercent, setScrollPercent] = useState<string>("0");
    const currentSrollRef = useRef<number>(0);
    const navEl = useRef<HTMLUListElement>(null);

    const getScrollPercentage = () => {
        console.log(window.scrollY, " : scrollY")
        navHighlight();

        const scroll = document.documentElement.scrollTop;
        const scrollHeight = document.documentElement.scrollHeight;
        const clientHeight = document.documentElement.clientHeight;

        const viewport = scrollHeight - clientHeight;
        const percentage = (scroll / viewport) * 100;

        return setScrollPercent(String(Math.floor(percentage)));
    };

    const handleMoveScroll = (e: React.MouseEvent<HTMLElement, MouseEvent>) => {
        e.preventDefault();
        const href = (e?.currentTarget as HTMLElement).dataset.item as string;
        document.getElementById(href)?.scrollIntoView({ behavior: 'smooth' });
    }

    const navHighlight = () => {
        currentSrollRef.current = window.scrollY;
        console.log(currentSrollRef, " : currentSrollRef");
        const homeEl = document.getElementById('home');
        const skillEl = document.getElementById('skill');
        const careerEl = document.getElementById('career');
        const sideEl = document.getElementById('sideProject');
        const contactEl = document.getElementById('contact');

        const currentScroll = currentSrollRef.current as number;

        const getOffset = (el: HTMLElement | null) => {
            if (el) return el.offsetTop as number;
            else return -1;
        }

        if (currentScroll >= getOffset(skillEl))
            return document.documentElement.querySelector(`[data-item=${skillEl?.getAttribute('id')}]`)?.classList.add('active');
        if (currentScroll >= getOffset(careerEl))
            return document.documentElement.querySelector(`[data-item=${careerEl?.getAttribute('id')}]`)?.classList.add('active');
        if (currentScroll >= getOffset(sideEl))
            return document.documentElement.querySelector(`[data-item=${sideEl?.getAttribute('id')}]`)?.classList.add('active');
        if (currentScroll >= getOffset(contactEl))
            return document.documentElement.querySelector(`[data-item=${contactEl?.getAttribute('id')}]`)?.classList.add('active');

        document.documentElement.querySelector(`[data-item=${homeEl?.getAttribute('id')}]`)?.classList.add('active');
    }

    useEffect(() => {
        getScrollPercentage();
        window.addEventListener('scroll', getScrollPercentage);

        return () => window.removeEventListener('scroll', getScrollPercentage);
    }, []);

    return (
        <div className="w-full sticky bg-white top-0 z-1">
            <ul className="flex w-[820px] h-[60px] m-auto items-center gap-8" ref={navEl}>
                <li className="w-[auto]">
                    <a href="#home" data-item="home" onClick={handleMoveScroll}>Home</a>
                </li>
                <li className="w-[auto]">
                    <a href="#skill" data-item="skill" onClick={handleMoveScroll}>Skill</a>
                </li>
                <li className="w-[auto]">
                    <a href="#career" data-item="career" onClick={handleMoveScroll}>Career</a>
                </li>
                <li className="w-[auto]">
                    <a href="#sideProject" data-item="sideProject" onClick={handleMoveScroll}>Side Project</a>
                </li>
                <li className="w-[auto]">
                    <a href="#contact" data-item="contact" onClick={handleMoveScroll}>Contact</a>
                </li>
            </ul>
            <div className="h-[1px] bg-black transition-all duration-500 ease-in-out" style={{ width: `${scrollPercent}%` }}></div>
        </div>
    );
}