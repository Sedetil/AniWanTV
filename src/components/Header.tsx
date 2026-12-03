import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import ThemeToggle from "./ThemeToggle";
import SearchBox from "./SearchBox";
import AccountMenu from "./AccountMenu";
import { APP_DOWNLOAD_URL } from "@/lib/constants";

const NAV_LINKS = [
  { to: "/", label: "Home" },
  { to: "/latest", label: "Terbaru" },
  { to: "/top", label: "Top Anime" },
  { to: "/schedule", label: "Jadwal" },
  { to: "/donghua", label: "Donghua" },
  { to: "/comics", label: "Komik" },
  { to: "/comics/popular", label: "Komik Populer" },
  { to: "/bookmarks", label: "Bookmark" },
];

const Header = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 50);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 bg-background/95 ${
        isScrolled ? "backdrop-blur-md shadow-md" : ""
      }`}
    >
      <div className="container mx-auto px-4 md:px-6">
        <div className="flex items-center justify-between h-16 md:h-20 gap-4">
          <Link to="/" className="flex items-center space-x-2 shrink-0">
            <span className="text-2xl font-bold text-gradient">AniWanTV</span>
          </Link>

          {/* Desktop */}
          <div className="hidden xl:flex items-center gap-4 2xl:gap-6">
            <nav className="flex items-center gap-3 2xl:gap-4">
              {NAV_LINKS.map((link) => (
                <Link key={link.to} to={link.to}
                  className="text-foreground/80 hover:text-primary transition-colors text-sm 2xl:text-base whitespace-nowrap">
                  {link.label}
                </Link>
              ))}
              <a href={APP_DOWNLOAD_URL}
                className="bg-gradient-to-r from-red-500 to-orange-500 text-white px-2 2xl:px-3 py-1 rounded-full text-xs 2xl:text-sm font-medium hover:from-red-600 hover:to-orange-600 whitespace-nowrap">
                📱 App
              </a>
            </nav>
            <SearchBox className="w-[200px] 2xl:w-[250px]" />
            <ThemeToggle />
            <AccountMenu />
          </div>

          {/* Mobile */}
          <div className="flex items-center gap-1 xl:hidden">
            <AccountMenu />
            <Button variant="ghost" size="icon" onClick={() => setIsOpen(!isOpen)} aria-label="Buka menu">
              {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </Button>
          </div>
        </div>
      </div>

      {isOpen && (
        <div className="xl:hidden bg-card px-4 py-5 animate-fade-in">
          <SearchBox className="mb-4" onNavigate={() => setIsOpen(false)} />
          <nav className="flex flex-col space-y-4">
            {NAV_LINKS.map((link) => (
              <Link key={link.to} to={link.to} onClick={() => setIsOpen(false)}
                className="text-foreground/80 hover:text-primary transition-colors">
                {link.label}
              </Link>
            ))}
            <a href={APP_DOWNLOAD_URL}
              className="bg-gradient-to-r from-red-500 to-orange-500 text-white px-3 py-2 rounded-full text-sm font-medium hover:from-red-600 hover:to-orange-600 text-center">
              📱 Download Aplikasi AniWanTV
            </a>
            <div className="pt-2 border-t border-border">
              <ThemeToggle />
            </div>
          </nav>
        </div>
      )}
    </header>
  );
};

export default Header;
