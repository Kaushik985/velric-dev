import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import {
  Upload,
  X,
  Check,
  AlertCircle,
  Camera,
  ArrowRight
} from "lucide-react";
import { GradientButton } from "@/components/v2/ui/gradient-button";
import { uploadHeadshotFile, validateHeadshotFile } from "../../services/headshotUpload";

interface StepHeadshotUploadProps {
  formData: any;
  updateFormData: (updates: any) => void;
  onNext: () => void;
  onPrev: () => void;
  canProceed: boolean;
  isSubmitting: boolean;
}

export function StepHeadshotUpload({ 
  formData, 
  updateFormData, 
  onNext, 
  onPrev, 
  canProceed, 
  isSubmitting 
}: StepHeadshotUploadProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const headshot = formData.headshot || {
    file: null,
    filePreview: null,
    fileError: null,
    fileProgress: 0,
    uploadStatus: null,
    uploadedUrl: null,
    uploadedFilename: null,
  };

  const handleFileSelect = async (file: File) => {
    const fileError = validateHeadshotFile(file);
    if (fileError) {
      updateFormData({
        headshot: { ...formData.headshot, fileError, uploadStatus: 'error' }
      });
      return;
    }

    const filePreview = URL.createObjectURL(file);
    updateFormData({
      headshot: {
        ...formData.headshot,
        file,
        filePreview,
        fileError: null,
        fileProgress: 0,
        uploadStatus: 'uploading'
      }
    });

    try {
      const result = await uploadHeadshotFile(file, (progress) => {
        updateFormData((prev: any) => ({
          ...prev,
          headshot: { ...prev.headshot, fileProgress: progress }
        }));
      });

      updateFormData((prev: any) => ({
        ...prev,
        headshot: {
          ...prev.headshot,
          uploadStatus: 'success',
          fileProgress: 100,
          fileError: null,
          uploadedFilename: result.filename,
          uploadedUrl: result.url
        }
      }));
    } catch (error) {
      updateFormData((prev: any) => ({
        ...prev,
        headshot: {
          ...prev.headshot,
          uploadStatus: 'error',
          fileError: (error as Error).message || 'Upload failed.',
          fileProgress: 0
        }
      }));
    }
  };

  const handleRemoveFile = () => {
    if (formData.headshot.filePreview) URL.revokeObjectURL(formData.headshot.filePreview);
    updateFormData((prev: any) => ({
      ...prev,
      headshot: {
        ...prev.headshot,
        file: null,
        filePreview: null,
        fileError: null,
        fileProgress: 0,
        uploadStatus: null
      }
    }));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const isUploadInProgress = headshot.uploadStatus === 'uploading';
  const canContinue = canProceed && !isSubmitting && !isUploadInProgress;

  return (
    <div className="w-full max-w-3xl mx-auto space-y-12 pb-20">
      <div className="text-center space-y-4">
        <h2 className="text-4xl font-bold text-white tracking-tight">Profile Photo</h2>
        <p className="text-white/40 text-lg max-w-xl mx-auto">
          A clear headshot helps personalized your profile and increases trust with potential partners.
        </p>
      </div>

      <div className="space-y-8">
        {!headshot.file ? (
          <div
            onDrop={(e) => { e.preventDefault(); setIsDragOver(false); const files = Array.from(e.dataTransfer.files); if (files.length > 0) handleFileSelect(files[0]); }}
            onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
            onDragLeave={() => setIsDragOver(false)}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-3xl p-16 text-center transition-all cursor-pointer flex flex-col items-center gap-4 ${
              isDragOver ? 'border-purple-500 bg-purple-500/5' : 'border-white/[0.1] bg-white/[0.02] hover:bg-white/[0.04]'
            }`}
          >
            <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center border border-white/10">
              <Camera className={`w-10 h-10 ${isDragOver ? 'text-purple-400' : 'text-white/20'}`} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">Select a profile photo</h3>
              <p className="text-white/30">PNG, JPG, WebP (Max 5MB)</p>
            </div>
            <input ref={fileInputRef} type="file" accept="image/*" onChange={(e) => { const files = Array.from(e.target.files || []); if (files.length > 0) handleFileSelect(files[0]); }} className="hidden" />
          </div>
        ) : (
          <div className="p-6 rounded-3xl border border-white/[0.1] bg-white/[0.03] flex items-center justify-between gap-6">
            <div className="flex items-center gap-6">
              <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-purple-500/30">
                <img src={headshot.filePreview} alt="Preview" className="w-full h-full object-cover" />
              </div>
              <div>
                <h4 className="font-bold text-white truncate max-w-[200px]">{headshot.file.name}</h4>
                <p className="text-sm text-white/30">Ready for upload</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {headshot.uploadStatus === 'success' && (
                <div className="flex items-center gap-2 px-3 py-1 bg-green-500/10 border border-green-500/30 rounded-full text-green-400 text-xs font-bold uppercase">
                  <Check className="w-3 h-3" /> Ready
                </div>
              )}
              <button onClick={handleRemoveFile} className="p-2 text-white/20 hover:text-red-400 hover:bg-red-400/10 rounded-xl transition-all">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {headshot.uploadStatus === 'uploading' && (
          <div className="space-y-2 px-2">
            <div className="flex justify-between text-xs font-bold uppercase tracking-widest text-purple-400">
              <span>Uploading image</span>
              <span>{Math.round(headshot.fileProgress)}%</span>
            </div>
            <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
              <motion.div className="h-full bg-purple-500" initial={{ width: 0 }} animate={{ width: `${headshot.fileProgress}%` }} />
            </div>
          </div>
        )}
      </div>

      <footer className="flex items-center justify-between pt-12 border-t border-white/[0.05]">
        <button onClick={onPrev} className="h-12 px-6 rounded-2xl text-sm font-semibold text-white/40 hover:text-white hover:bg-white/5 transition-all">
          Previous Step
        </button>
        <GradientButton
          onClick={onNext}
          disabled={!canContinue}
          className="h-14 px-10 rounded-2xl text-lg font-bold transition-all"
        >
          {isUploadInProgress ? "Uploading..." : isSubmitting ? "Processing..." : (
            <>
              Continue <ArrowRight className="w-5 h-5 ml-2" />
            </>
          )}
        </GradientButton>
      </footer>
    </div>
  );
}
