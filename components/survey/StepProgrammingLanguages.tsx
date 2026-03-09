import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, X, Search, Plus } from "lucide-react";
import { StepShell } from "./StepShell";

interface StepProgrammingLanguagesProps {
  formData: any;
  updateFormData: (updates: any) => void;
  onNext: () => void;
  onPrev: () => void;
  canProceed: boolean;
  isSubmitting: boolean;
}

// Popular languages shown as quick-select chips
const POPULAR_LANGUAGES = [
  { name: "JavaScript", color: "#F7DF1E" },
  { name: "Python", color: "#3776AB" },
  { name: "TypeScript", color: "#3178C6" },
  { name: "Java", color: "#ED8B00" },
  { name: "C++", color: "#00599C" },
  { name: "C#", color: "#512BD4" },
  { name: "Go", color: "#00ADD8" },
  { name: "Rust", color: "#DEA584" },
  { name: "Swift", color: "#FA7343" },
  { name: "Kotlin", color: "#7F52FF" },
  { name: "Ruby", color: "#CC342D" },
  { name: "PHP", color: "#777BB4" },
];

// Extended list for search suggestions
const ALL_LANGUAGES = [
  "JavaScript", "TypeScript", "Python", "Java", "C++", "C#", "C",
  "Go", "Rust", "Ruby", "PHP", "Swift", "Kotlin", "Scala", "R",
  "MATLAB", "SQL", "Dart", "Elixir", "Haskell", "Lua", "Perl",
  "Shell", "Bash", "PowerShell", "Solidity", "Assembly", "Objective-C",
  "F#", "Clojure", "Erlang", "Julia", "Groovy", "COBOL", "Fortran",
  "Lisp", "Prolog", "Racket", "Zig", "Nim", "Crystal", "V",
  "OCaml", "Elm", "PureScript", "ReasonML", "CoffeeScript",
  "VBA", "ABAP", "Apex", "Hack", "D", "Ada", "Pascal", "Delphi"
];

export function StepProgrammingLanguages({
  formData,
  updateFormData,
  onNext,
  onPrev,
  canProceed,
  isSubmitting
}: StepProgrammingLanguagesProps) {
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(
    formData.programmingLanguages?.value || []
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [customLanguage, setCustomLanguage] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  // Filter suggestions based on search
  const suggestions = searchQuery.length > 0
    ? ALL_LANGUAGES.filter(
        lang =>
          lang.toLowerCase().includes(searchQuery.toLowerCase()) &&
          !selectedLanguages.includes(lang)
      ).slice(0, 6)
    : [];

  // Check if custom language can be added
  const canAddCustom = customLanguage.trim().length > 1 &&
    !selectedLanguages.some(l => l.toLowerCase() === customLanguage.trim().toLowerCase()) &&
    !ALL_LANGUAGES.some(l => l.toLowerCase() === customLanguage.trim().toLowerCase());

  // Sync with formData
  useEffect(() => {
    const savedLanguages = formData.programmingLanguages?.value;
    if (savedLanguages && Array.isArray(savedLanguages)) {
      setSelectedLanguages(savedLanguages);
    }
  }, [formData.programmingLanguages?.value]);

  // Update form data when selections change
  useEffect(() => {
    const error = selectedLanguages.length === 0
      ? "Select at least one language"
      : null;

    updateFormData({
      programmingLanguages: {
        value: selectedLanguages,
        error,
        touched: true
      }
    });
  }, [selectedLanguages, updateFormData]);

  const toggleLanguage = (language: string) => {
    setSelectedLanguages(prev => {
      if (prev.includes(language)) {
        return prev.filter(l => l !== language);
      }
      return [...prev, language];
    });
  };

  const addLanguage = (language: string) => {
    if (!selectedLanguages.includes(language)) {
      setSelectedLanguages(prev => [...prev, language]);
    }
    setSearchQuery("");
    setCustomLanguage("");
    setShowSuggestions(false);
  };

  const removeLanguage = (language: string) => {
    setSelectedLanguages(prev => prev.filter(l => l !== language));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (suggestions.length > 0) {
        addLanguage(suggestions[0]);
      } else if (canAddCustom) {
        addLanguage(customLanguage.trim());
      } else if (canProceed && !isSubmitting) {
        onNext();
      }
    }
  };

  return (
    <StepShell
      title="What languages do you code in?"
      subtitle="Pick the ones you're comfortable with to get matched with relevant missions."
      onPrev={onPrev}
      onNext={onNext}
      canProceed={canProceed}
      isSubmitting={isSubmitting}
      maxWidth="md"
    >
      <div className="space-y-8">
      {/* Search / Add More */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="relative mb-10"
      >
        <div className="relative max-w-lg mx-auto">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/30" />
          <input
            ref={searchRef}
            type="text"
            value={searchQuery || customLanguage}
            onChange={(e) => {
              const value = e.target.value;
              setSearchQuery(value);
              setCustomLanguage(value);
              setShowSuggestions(value.length > 0);
            }}
            onFocus={() => setShowSuggestions(searchQuery.length > 0)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
            onKeyDown={handleKeyDown}
            placeholder="Search or type a language..."
            className="w-full pl-12 pr-4 py-4 bg-white/[0.03] border border-white/10 rounded-2xl text-white placeholder-white/20 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:bg-white/[0.05] transition-all text-lg"
          />

          {/* Suggestions Dropdown */}
          <AnimatePresence>
            {showSuggestions && (suggestions.length > 0 || canAddCustom) && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="absolute top-full left-0 right-0 mt-2 bg-[#1a1a1c] border border-white/10 rounded-2xl overflow-hidden shadow-2xl z-50 backdrop-blur-xl"
              >
                {suggestions.map((lang) => (
                  <button
                    key={lang}
                    onClick={() => addLanguage(lang)}
                    className="w-full px-6 py-4 text-left text-white/80 hover:bg-white/5 hover:text-white transition-colors flex items-center justify-between"
                  >
                    <span className="font-medium">{lang}</span>
                    <Plus className="w-4 h-4 text-purple-400" />
                  </button>
                ))}

                {canAddCustom && (
                  <button
                    onClick={() => addLanguage(customLanguage.trim())}
                    className="w-full px-6 py-4 text-left text-purple-400 hover:bg-purple-500/10 transition-colors flex items-center justify-between border-t border-white/5"
                  >
                    <span className="font-medium">Add "{customLanguage.trim()}"</span>
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      {/* Selected Languages Display */}
      <div className="min-h-[60px] mb-8">
        <AnimatePresence mode="popLayout">
          {selectedLanguages.length > 0 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-wrap gap-2 justify-center"
            >
              {selectedLanguages.map((lang) => (
                <motion.span
                  key={lang}
                  layout
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-purple-500/10 border border-purple-500/30 rounded-full text-purple-300 text-sm font-semibold"
                >
                  {lang}
                  <button
                    onClick={() => removeLanguage(lang)}
                    className="text-purple-300/50 hover:text-white transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </motion.span>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Popular Languages Grid */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="mb-12"
      >
        <p className="text-white/20 text-xs font-bold uppercase tracking-widest text-center mb-6">Popular choices</p>
        <div className="flex flex-wrap gap-3 justify-center">
          {POPULAR_LANGUAGES.map((lang) => {
            const isSelected = selectedLanguages.includes(lang.name);
            return (
              <motion.button
                key={lang.name}
                onClick={() => toggleLanguage(lang.name)}
                className={`
                  relative px-5 py-2.5 rounded-xl font-bold text-sm
                  transition-all duration-200
                  ${isSelected
                    ? "bg-purple-500 border-purple-500 text-white shadow-[0_0_20px_rgba(168,85,247,0.2)]"
                    : "bg-white/[0.02] border border-white/[0.08] text-white/40 hover:bg-white/[0.05] hover:border-white/20 hover:text-white"
                  }
                `}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <span className="flex items-center gap-2">
                  {!isSelected && (
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: lang.color }}
                    />
                  )}
                  {lang.name}
                  {isSelected && <Check className="w-4 h-4 text-white" strokeWidth={3} />}
                </span>
              </motion.button>
            );
          })}
        </div>
      </motion.div>

      </div>
    </StepShell>
  );
}
