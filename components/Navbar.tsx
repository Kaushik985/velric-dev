"use client";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";

export default function Navbar() {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement | null>(null);
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);
  const [isMobile, setIsMobile] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() =>  {
    if (!isMobile) {
      setHidden(false);
      return;
    }
    const SHOW_AT_TOP = 8;
    const HIDE_DELTA = 8;


    lastY.current = window.scrollY

    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastY.current;

    if (y <= SHOW_AT_TOP) {
      setHidden(false);
    } else {
      if (delta > HIDE_DELTA) {
        setHidden(true);
      }
    }
    lastY.current = y;
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [isMobile]);

  useEffect(() => {
    const updateBodyPadding = () => {
      if (!navRef.current) return;
      const height = navRef.current.offsetHeight;
      document.body.style.paddingTop = `${height + 4}px`;
    };

    updateBodyPadding();
    window.addEventListener("resize", updateBodyPadding);
    window.addEventListener("load", updateBodyPadding);

    return () => {
      window.removeEventListener("resize", updateBodyPadding);
      window.removeEventListener("load", updateBodyPadding);
      document.body.style.paddingTop = "";
    };
  }, [pathname]);

  return (
    <nav
      ref={navRef}
      className={[
      "fixed top-0 left-0 w-full z-50 bg-black text-white shadow-md",
      "transition-transform duration-300 will-change-transform",
      "pt-[max(env(safe-area-inset-top),0px)]",
      // hide only on mobile
      isMobile && hidden ? "-translate-y-full" : "translate-y-0",
  ].join(" ")}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <div className="flex-shrink-0">
            <Link href="/" className="hover:opacity-85 transition-opacity">
              <Image
                src="/assets/logo.png"
                alt="Velric Logo"
                width={140}
                height={45}
                priority
                className="brightness-110"
              />
            </Link>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-6">
            {/* Navigation Links */}
            <div className="flex gap-5 text-white font-medium text-sm lg:text-base">
              {[
                { name: "Home", href: "/" },
                { name: "Join", href: "/join" },
                { name: "Request Demo", href: "/contact" },
              ].map((link) => (
                <Link
                  key={link.name}
                  href={link.href}
                  className="relative group whitespace-nowrap hover:text-purple-400 transition-colors duration-300"
                >
                  {link.name}
                  <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-purple-400 transition-all duration-300 group-hover:w-full" />
                </Link>
              ))}
            </div>

            {/* Auth Buttons */}
            <div className="flex gap-3">
              <Link href="/login">
                <button className="border border-purple-500/50 text-white px-4 py-2 text-sm lg:text-base rounded-full font-medium hover:bg-purple-500/10 hover:border-purple-400 transition-all duration-300 whitespace-nowrap">
                  Login
                </button>
              </Link>
              <Link href="/signup">
                <button className="bg-gradient-to-r from-[#9333EA] to-[#06B6D4] text-white px-4 py-2 text-sm lg:text-base rounded-full font-semibold hover:scale-105 hover:shadow-lg hover:shadow-purple-500/30 transition-all duration-300 whitespace-nowrap">
                  Sign Up
                </button>
              </Link>
            </div>
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg hover:bg-white/10 transition-colors"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? (
              <X className="w-6 h-6" />
            ) : (
              <Menu className="w-6 h-6" />
            )}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden mt-4 pb-4 border-t border-white/10">
            <div className="flex flex-col gap-4 mt-4">
              {/* Navigation Links */}
              {[
                { name: "Home", href: "/" },
                { name: "Join", href: "/join" },
                { name: "Request Demo", href: "/contact" },
              ].map((link) => (
                <Link
                  key={link.name}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-white font-medium hover:text-purple-400 transition-colors duration-300 py-2"
                >
                  {link.name}
                </Link>
              ))}

              {/* Auth Buttons */}
              <div className="flex flex-col gap-3 mt-2">
                <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                  <button className="w-full border border-purple-500/50 text-white px-4 py-2.5 rounded-full font-medium hover:bg-purple-500/10 hover:border-purple-400 transition-all duration-300">
                    Login
                  </button>
                </Link>
                <Link href="/signup" onClick={() => setMobileMenuOpen(false)}>
                  <button className="w-full bg-gradient-to-r from-[#9333EA] to-[#06B6D4] text-white px-4 py-2.5 rounded-full font-semibold hover:scale-105 hover:shadow-lg hover:shadow-purple-500/30 transition-all duration-300">
                    Sign Up
                  </button>
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}