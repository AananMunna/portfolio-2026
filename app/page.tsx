import Hero from '@/components/Hero';
import Projects from '@/components/Projects';
import Services from '@/components/Services';
import Testimonials from '@/components/Testimonials';
import Experience from '@/components/Experience';
import StackSummary from '@/components/StackSummary';
import AboutTeaser from '@/components/AboutTeaser';
import Blog from '@/components/Blog';
import AvailabilityCTA from '@/components/AvailabilityCTA';

// Order follows what a hiring manager or client checks: proof of work first.
export default function Home() {
  return (
    <main className="relative min-h-screen bg-bg">
      <Hero />
      <Projects />
      <Testimonials />
      <Services />
      <Experience showProjects={false} />
      <div id="skills">
        <StackSummary />
      </div>
      <AboutTeaser />
      <Blog />
      <AvailabilityCTA />
    </main>
  );
}
