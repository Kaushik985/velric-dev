"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { GradientButton } from "./ui/gradient-button";
const links = [
  {
    name: "Home",
    href: "/",
  },
  {
    name: "Enterprise",
    href: "/enterprise",
  },
  {
    name: "Advisors",
    href: "/advisors",
  },
  {
    name: "API Docs",
    href: "/api-doc",
  },
  {
    name: "FAQ",
    href: "/faq",
  }
];

const Navbar = () => {
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY;
      setScrolled(scrollPosition > 50);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <nav className={`fixed top-0 left-0 right-0 w-full z-50 transition-all duration-300 ${
      scrolled 
        ? "bg-black/30 backdrop-blur-md" 
        : "bg-transparent"
    }`}>
      <div className={`py-0 md:py-4 flex justify-between lg:grid grid-cols-3 items-center pl-4 pr-4 md:px-12 lg:px-20`}>
        <div className="flex justify-start min-w-0">
          <Image src="/assets/trans logo.png" alt="Velric Logo" width={60} height={60} className="w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 lg:w-[60px] lg:h-[60px] flex-shrink-0" />
        </div>

        <div className={`hidden md:flex bg-white/20 backdrop-blur-sm w-fit py-1 px-1 rounded-lg gap-6 items-center justify-center mx-auto`}>
          {links.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                href={link.href}
                key={link.name}
                className={`transition-colors duration-200 font-medium whitespace-nowrap ${
                  isActive
                    ? "text-white bg-black/30 backdrop-blur-md px-4 py-2.5 rounded-md flex items-center justify-center gap-2"
                    : "text-white/80 hover:text-white px-4 py-2.5"
                }`}
                style={{ textShadow: 'none' }}
              >
                {isActive && (
                  <div className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                )}
                {link.name}
              </Link>
            );
          })}
        </div>

        <div className={`hidden md:flex items-center gap-4 justify-end`}>
          <Link
            href="/login"
            className="bg-white px-4 py-2.5 text-gray-700 font-medium rounded-lg hover:bg-white/90 transition-colors"
            style={{ textShadow: 'none' }}
          >
            Login
          </Link>
          <Link href="/signup">
            <GradientButton className="h-10">Get Started</GradientButton>
          </Link>
        </div>

        
        <button
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="md:hidden w-fit flex flex-col gap-1.5 p-2 rounded-md"
          aria-label="Toggle menu"
        >
          <span
            className={`w-6 h-0.5 bg-white transition-all duration-300 ${
              isMenuOpen ? "rotate-45 translate-y-2" : ""
            }`}
          />
          <span
            className={`w-6 h-0.5 bg-white transition-all duration-300 ${
              isMenuOpen ? "opacity-0" : ""
            }`}
          />
          <span
            className={`w-6 h-0.5 bg-white transition-all duration-300 ${
              isMenuOpen ? "-rotate-45 -translate-y-2" : ""
            }`}
          />
        </button>
      </div>

      
      <div
        className={`md:hidden  transition-all duration-300 ease-in-out ${
          isMenuOpen ? "max-h-80 opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        <div className="px-0 pb-6 flex flex-col gap-2">
          
          <div className="bg-black/70 backdrop-blur-sm rounded-lg p-2 flex flex-col gap-1">
            {links.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  href={link.href}
                  key={link.name}
                  onClick={() => setIsMenuOpen(false)}
                  className={`transition-colors duration-200 font-medium rounded-md px-4 py-3 whitespace-nowrap ${
                    isActive
                      ? "text-white bg-white/30 flex items-center gap-2"
                      : "text-white/80 hover:text-white hover:bg-white/10"
                  }`}
                  style={{ textShadow: 'none' }}
                >
                  {isActive && (
                    <div className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                  )}
                  {link.name}
                </Link>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 mt-2">
            <Link
              href="/login"
              onClick={() => setIsMenuOpen(false)}
              className="bg-white px-4 py-3 text-gray-700 font-medium rounded-lg hover:bg-white/90 transition-colors text-center"
              style={{ textShadow: 'none' }}
            >
              Login
            </Link>
            <Link
              href="/signup"
              onClick={() => setIsMenuOpen(false)}
            >
              <GradientButton className="w-full">Get Started</GradientButton>
            </Link>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;