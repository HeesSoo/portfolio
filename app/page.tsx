"use client";

import Image from "next/image";
import Header from '@/components/header';
import Main from '@/components/main';
import MagazineBook from '@/components/magazine-book';

export default function Home() {
  return (
    <div className="p-6">
      {/* Magazine Section - Full Screen */}
      <MagazineBook />

      {/* Original Portfolio Content */}
      {/* <div className="mt-8">
            <Header />
            <Main />
        </div> */}
    </div>
  );
}
