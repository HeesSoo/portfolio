export default function Main() {
    const showWork = () => {
        document.getElementById('skill')?.scrollIntoView({ behavior: "smooth" });
    }

    return (
        <div className="w-[820px] m-auto">
            <div id="home" className="page flex flex-col items-center justify-center text-left">
                <div>
                    <p>안녕하세요.</p>
                    <p>Front End 개발자 문희수입니다.</p>
                    <button className="w-[200px] h-[60px] border-2 py-3 text-center mx-auto border-solid border-gray-400 
                    flex justify-center transition duration-300 items-center hover:border-black group mt-[15px]"
                        onClick={showWork}>
                        작업물 보러가기
                        <span className="right_arrow w-8 h-8 bg-cover bg-no-repeat transition duration-300 group-hover:rotate-90 relative"></span>
                    </button>
                </div>
            </div>
            <div id="skill" className="page">
                <p>안녕하세요.</p>
                <p>Front End 개발자 문희수입니다.</p>
            </div>
            <div id="career" className="page">
                <p>안녕하세요.</p>
                <p>Front End 개발자 문희수입니다.</p>
            </div>
            <div id="sideProject" className="page">
                <p>안녕하세요.</p>
                <p>Front End 개발자 문희수입니다.</p>
            </div>
            <div id="contact" className="page">
                <p>안녕하세요.</p>
                <p>Front End 개발자 문희수입니다.</p>
            </div>
        </div>
    )
}