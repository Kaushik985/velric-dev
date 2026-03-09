import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { getSubAreas } from "../../data/subAreasConstants";
import { StepShell } from "./StepShell";

interface StepSubAreasProps {
  formData: any;
  updateFormData: (updates: any) => void;
  onNext: () => void;
  onPrev: () => void;
  canProceed: boolean;
  isSubmitting: boolean;
}

export function StepSubAreas({
  formData,
  updateFormData,
  onNext,
  onPrev,
  canProceed,
  isSubmitting
}: StepSubAreasProps) {
  const [selectedSubAreas, setSelectedSubAreas] = useState<string[]>(
    formData.subAreas?.value || []
  );

  const missionFocus = formData.missionFocus?.value || [];
  const subAreasMap = getSubAreas(missionFocus);

  // Clear sub-areas when mission focus changes
  useEffect(() => {
    const validSubAreas = Object.values(subAreasMap).flat();
    const invalidSubAreas = selectedSubAreas.filter(
      subArea => !validSubAreas.includes(subArea)
    );
    
    if (invalidSubAreas.length > 0) {
      setSelectedSubAreas([]);
      updateFormData({
        subAreas: {
          value: [],
          error: "Please select at least 1 sub-area",
          touched: true
        }
      });
    }
  }, [JSON.stringify(missionFocus)]);

  // Sync selected sub-areas when formData changes
  useEffect(() => {
    const savedSubAreas = formData.subAreas?.value;
    if (savedSubAreas && Array.isArray(savedSubAreas) && savedSubAreas.length > 0) {
      const validSubAreas = Object.values(subAreasMap).flat();
      const validSavedSubAreas = savedSubAreas.filter(
        subArea => validSubAreas.includes(subArea)
      );
      setSelectedSubAreas([...validSavedSubAreas]);
    }
  }, [JSON.stringify(formData.subAreas?.value), JSON.stringify(missionFocus)]);

  // Update form data when selections change
  useEffect(() => {
    const error = selectedSubAreas.length === 0 ? "Please select at least 1 sub-area" : null;
    updateFormData({
      subAreas: {
        value: selectedSubAreas,
        error,
        touched: true
      }
    });
  }, [selectedSubAreas, updateFormData]);

  const handleSubAreaToggle = (subArea: string) => {
    setSelectedSubAreas((prev) => {
      if (prev.includes(subArea)) {
        return prev.filter((item) => item !== subArea);
      } else {
        return [...prev, subArea];
      }
    });
  };

  return (
    <StepShell
      title="Specializations"
      subtitle="Go deeper into your chosen fields. Select the specific topics you want to master."
      onPrev={onPrev}
      onNext={onNext}
      canProceed={canProceed}
      isSubmitting={isSubmitting}
      maxWidth="lg"
    >
      <div className="space-y-10">
        {Object.entries(subAreasMap).map(([areaName, subAreas]) => (
          <section key={areaName} className="space-y-4">
            <h3 className="text-xs font-bold text-purple-400/90 uppercase tracking-[0.25em]">
              {areaName}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {subAreas.map((subArea) => {
                const isSelected = selectedSubAreas.includes(subArea);

                return (
                  <motion.button
                    key={subArea}
                    onClick={() => handleSubAreaToggle(subArea)}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    className={`
                      p-5 rounded-2xl border text-left transition-all duration-300
                      flex items-center justify-between gap-4
                      ${isSelected
                        ? "bg-purple-500/[0.08] border-purple-500/40 shadow-[0_0_20px_rgba(168,85,247,0.08)]"
                        : "bg-white/[0.03] border-white/[0.08] hover:border-white/[0.12] hover:bg-white/[0.05]"
                      }
                    `}
                  >
                    <span className={`text-sm font-bold ${isSelected ? "text-white" : "text-white/60"}`}>
                      {subArea}
                    </span>
                    <div className={`
                      flex-shrink-0 w-6 h-6 rounded-lg border flex items-center justify-center transition-all
                      ${isSelected ? "bg-purple-500 border-purple-500 text-white" : "border-white/10 text-transparent"}
                    `}>
                      <Check className="w-3 h-3" strokeWidth={4} />
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </StepShell>
  );
}
