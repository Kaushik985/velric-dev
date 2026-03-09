import JobSeeker from '@/components/v2/seeker'
import Hero from '@/components/v2/hero'
import Navbar from '@/components/v2/navbar'
import FeaturesAndTestimonials from '@/components/v2/testimonials'
import RecruiterSection from '@/components/v2/recruiter'
import SkilloraFooter from '@/components/v2/footer'
import ProblemSection from '@/components/v2/problem'
import HowItWorks from '@/components/v2/how-it-works'
import TrustLayer from '@/components/v2/trust-layer'
import Integrations from '@/components/v2/integrations'
import Universities from '@/components/v2/universities'

export default function Home() {
  return (
    <div className="relative min-h-screen bg-black overflow-x-hidden">
      <div className="relative z-10">
        <Navbar />
        <Hero />
        <JobSeeker />
        <ProblemSection />
        {/* <HowItWorks /> */}
        
        <RecruiterSection />
        {/* <TrustLayer /> */}
        <Integrations />
        <Universities />
        {/* <FeaturesAndTestimonials /> */}
        <SkilloraFooter />
      </div>
    </div>
  )
}
