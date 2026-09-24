import { Navbar } from "@/components/marketing/Navbar";
import { Hero } from "@/components/marketing/Hero";
import { ProductDemo } from "@/components/marketing/ProductDemo";
import { HowItWorks } from "@/components/marketing/HowItWorks";
import { SurfaceTypes } from "@/components/marketing/SurfaceTypes";
import { Comparison } from "@/components/marketing/Comparison";
import { Pricing } from "@/components/marketing/Pricing";
import { FAQ } from "@/components/marketing/FAQ";
import { Footer } from "@/components/marketing/Footer";

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#09090B] text-[#F4F4F5] selection:bg-[#8655F6] selection:text-white font-sans antialiased overflow-x-hidden">
      <Navbar />
      <main className="flex-1">
        <Hero />
        <ProductDemo />
        <HowItWorks />
        <SurfaceTypes />
        <Comparison />
        <Pricing />
        <FAQ />
      </main>
      <Footer />
    </div>
  );
}
