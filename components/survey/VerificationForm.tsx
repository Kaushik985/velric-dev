import { useState } from "react";
import { motion } from "framer-motion";
import { Upload, X, Check, GraduationCap } from "lucide-react";

interface VerificationFormProps {
  onSkip: () => void;
  onSubmit: (data: VerificationData) => void;
}

export interface VerificationData {
  schoolName: string;
  gpa: string;
  transcriptFile: File | null;
  status: "skipped" | "pending" | null;
}

export function VerificationForm({ onSkip, onSubmit }: VerificationFormProps) {
  const [schoolName, setSchoolName] = useState("");
  const [gpa, setGpa] = useState("");
  const [transcriptFile, setTranscriptFile] = useState<File | null>(null);
  const [transcriptPreview, setTranscriptPreview] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Frontend validation only - PDF or image
      const allowedTypes = [
        "application/pdf",
        "image/png",
        "image/jpeg",
        "image/jpg",
      ];
      
      if (!allowedTypes.includes(file.type)) {
        alert("Please upload a PDF or image file (PNG, JPG, JPEG)");
        return;
      }

      setTranscriptFile(file);
      
      // Create preview for images
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setTranscriptPreview(reader.result as string);
        };
        reader.readAsDataURL(file);
      } else {
        setTranscriptPreview(null);
      }
    }
  };

  const handleRemoveFile = () => {
    setTranscriptFile(null);
    setTranscriptPreview(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    // Simulate submission delay
    await new Promise((resolve) => setTimeout(resolve, 500));

    const verificationData: VerificationData = {
      schoolName,
      gpa,
      transcriptFile,
      status: "pending",
    };

    onSubmit(verificationData);
    setIsSubmitting(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 1.0 }}
      className="mt-12 p-8 rounded-2xl bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10"
    >
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-full bg-purple-600/20 flex items-center justify-center">
          <GraduationCap className="w-5 h-5 text-purple-400" />
        </div>
        <div>
          <h3 className="text-xl font-semibold text-white mb-1">
            Complete Your Verification
          </h3>
          <p className="text-white/60 text-sm">
            Get more visibility and earn a completion / verified badge
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* School Name */}
        <div>
          <label className="block text-white/80 text-sm font-medium mb-2">
            School / University name
          </label>
          <input
            type="text"
            value={schoolName}
            onChange={(e) => setSchoolName(e.target.value)}
            className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-transparent"
            placeholder="Enter your school or university name"
          />
        </div>

        {/* GPA */}
        <div>
          <label className="block text-white/80 text-sm font-medium mb-2">
            GPA
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            max="4"
            value={gpa}
            onChange={(e) => setGpa(e.target.value)}
            className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-purple-600 focus:border-transparent"
            placeholder="Enter your GPA (optional)"
          />
        </div>

        {/* Transcript Upload */}
        <div>
          <label className="block text-white/80 text-sm font-medium mb-2">
            Transcript
          </label>
          {!transcriptFile ? (
            <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-white/20 rounded-lg cursor-pointer bg-white/5 hover:bg-white/10 transition-colors">
              <div className="flex flex-col items-center justify-center pt-5 pb-6">
                <Upload className="w-8 h-8 mb-2 text-white/60" />
                <p className="mb-2 text-sm text-white/80">
                  <span className="font-semibold">Click to upload</span> or drag and drop
                </p>
                <p className="text-xs text-white/60">PDF or image (PNG, JPG, JPEG)</p>
              </div>
              <input
                type="file"
                className="hidden"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={handleFileChange}
              />
            </label>
          ) : (
            <div className="relative p-4 rounded-lg bg-white/5 border border-white/10">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {transcriptPreview ? (
                    <img
                      src={transcriptPreview}
                      alt="Transcript preview"
                      className="w-12 h-12 rounded object-cover"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded bg-purple-600/20 flex items-center justify-center">
                      <Upload className="w-6 h-6 text-purple-400" />
                    </div>
                  )}
                  <div>
                    <p className="text-white text-sm font-medium">{transcriptFile.name}</p>
                    <p className="text-white/60 text-xs">
                      {(transcriptFile.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRemoveFile}
                  className="p-2 rounded-lg hover:bg-white/10 transition-colors"
                >
                  <X className="w-4 h-4 text-white/60" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 pt-4">
          <motion.button
            type="submit"
            disabled={isSubmitting}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="flex-1 px-6 py-3 bg-gradient-to-r from-purple-600 to-cyan-600 text-white font-medium rounded-lg hover:from-purple-700 hover:to-cyan-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Submitting...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>Submit Verification</span>
              </>
            )}
          </motion.button>
          
          <motion.button
            type="button"
            onClick={onSkip}
            disabled={isSubmitting}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="px-6 py-3 text-white/70 hover:text-white hover:bg-white/5 rounded-lg transition-colors border border-white/10 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Skip for now
          </motion.button>
        </div>
      </form>
    </motion.div>
  );
}

