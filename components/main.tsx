export default function Main() {
    return (
        <div className="w-[820px] m-auto">
            <div className="my-intro page flex flex-col items-center justify-center text-left">
                <div>
                    <p>안녕하세요.</p>
                    <p>Front End 개발자 문희수입니다.</p>
                    <button className="w-[200px] h-[60px] border-2 py-3 text-center mx-auto border-solid border-gray-400 
                    flex justify-center transition duration-300 items-center hover:border-black group mt-[15px]">
                        작업물 보러가기
                        <span className="right_arrow w-8 h-8 bg-cover bg-no-repeat transition duration-300 group-hover:rotate-90 relative"></span>
                    </button>
                </div>
            </div>
            <div className="career page">
                <p>안녕하세요.</p>
                <p>Front End 개발자 문희수입니다.</p>
            </div>
            <div className="career page">
                <p>안녕하세요.</p>
                <p>Front End 개발자 문희수입니다.</p>
            </div>
        </div>
    )
}