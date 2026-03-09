import { Star, ArrowLeft, ArrowRight, Play } from 'lucide-react';

export default function FeaturesAndTestimonials() {
  return (
    <div className="bg-gradient-to-b from-[#000] via-[#0D0D0D] to-[#000] relative overflow-hidden">
      {/* Background purple glows */}
      <div className="absolute top-1/2 left-[-10%] w-[400px] h-[400px] bg-[#9333EA]/20 rounded-full blur-3xl opacity-50"></div>
      <div className="absolute bottom-1/4 right-[-10%] w-[400px] h-[400px] bg-[#6A0DAD]/20 rounded-full blur-3xl opacity-50"></div>


      <div className="py-24 px-4 rounded-t-[3rem] relative z-10">
        <div className="max-w-7xl mx-auto">
            <div className="flex flex-col items-center mb-16">
                <div className="bg-[#6A0DAD]/20 text-[#C084FC] border border-[#6A0DAD]/30 px-3 py-1 rounded-md text-xs font-semibold flex items-center gap-2 mb-4">
                    <span className="text-lg">✨</span> Trusted by Thousands
                </div>
                <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-[400] text-white text-center">Hear it directly from <br /> our users</h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
                
                <div className="relative group">
                    <div className="rounded-lg overflow-hidden border-2 border-[#6A0DAD] p-1">
                        <div className="relative aspect-square">
                            <img 
                                src="https://images.unsplash.com/photo-1531427186611-ecfd6d936c79?auto=format&fit=crop&q=80" 
                                className="w-full h-full object-cover rounded-lg"
                                alt="Antonio M."
                            />
                            <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors"></div>
                            <button className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-[#6A0DAD]/20 backdrop-blur-md p-4 rounded-2xl border border-[#9333EA]/30 text-white hover:scale-110 transition-transform">
                                <Play fill="white" size={32} />
                            </button>
                        </div>
                    </div>
                    <div className="text-center mt-6">
                        <h4 className="text-white text-base md:text-lg font-[500]">Antonio M. Sr. Director</h4>
                        <p className="text-gray-400 text-sm">San Francisco, United States</p>
                    </div>
                </div>

                
                <div className="space-y-8">
                    <div className="flex gap-1">
                        {[...Array(5)].map((_, i) => <Star key={i} size={20} fill="#9333EA" className="text-[#9333EA]" />)}
                    </div>
                    <p className="text-white text-base md:text-lg leading-relaxed italic">
                        "Velric changed how I showcase my skills. Instead of just listing experience on a resume, I can now demonstrate my actual abilities through real projects. Companies can see exactly what I can do, and my Velric Score reflects my true capabilities. It's the future of hiring!"
                    </p>
                    
                    <div className="h-px bg-[#6A0DAD]/30 w-full"></div>

                    <div className="grid grid-cols-2 gap-8">
                        <div>
                            <p className="text-white text-2xl sm:text-2xl md:text-3xl lg:text-4xl font-[500] mb-1">3.65x</p>
                            <p className="text-gray-400 text-sm leading-tight">Faster hiring process <br /> with skills-based matching</p>
                        </div>
                        <div>
                            <p className="text-white text-2xl sm:text-2xl md:text-3xl lg:text-4xl font-[500] mb-1">98%</p>
                            <p className="text-gray-400 text-sm leading-tight">Candidate satisfaction <br /> with proof of work approach</p>
                        </div>
                    </div>

                    <div className="flex gap-4 pt-4">
                        <button className="w-12 h-12 rounded-full bg-[#6A0DAD]/20 border border-[#6A0DAD]/30 flex items-center justify-center text-white hover:bg-[#6A0DAD]/30 transition-colors">
                            <ArrowLeft size={20} />
                        </button>
                        <button className="w-12 h-12 rounded-full bg-[#6A0DAD] flex items-center justify-center text-white hover:bg-[#9333EA] transition-colors">
                            <ArrowRight size={20} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
}


function IconDoubleCheck() {
  return (
    <div className="mt-1 min-w-[20px] h-5 w-5 rounded-full border border-[#1A2E05] flex items-center justify-center">
        <svg width="10" height="8" viewBox="0 0 10 8" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M1 4.5L3.5 7L9 1" stroke="#1A2E05" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
    </div>
  );
}

function SkillRow({ label, val, progress }: { label: string, val: string, progress: number }) {
    return (
        <div className="space-y-1.5">
            <div className="flex justify-between text-[10px] font-bold">
                <span>{label}</span>
                <span className="text-gray-400 font-medium">${val}</span>
            </div>
            <div className="h-1.5 w-full bg-gray-100 rounded-full relative">
                <div 
                    className="h-full bg-[#AEECE5] rounded-full" 
                    style={{ width: `${progress}%` }}
                ></div>
                <div 
                    className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-white border-2 border-[#AEECE5] rounded-full shadow-sm"
                    style={{ left: `calc(${progress}% - 6px)` }}
                ></div>
            </div>
        </div>
    );
}