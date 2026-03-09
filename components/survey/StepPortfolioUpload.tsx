import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import {
  Upload,
  File,
  X,
  Link as LinkIcon,
  ArrowRight
} from "lucide-react";
import { StepShell } from "./StepShell";
import { uploadPortfolioFile } from "../../services/surveyApi";
import { validatePortfolioFile, validatePortfolioUrl } from "../../utils/surveyValidation";
import { extractTextFromPDFWithProgress } from "../../lib/pdfParser";

interface StepPortfolioUploadProps {
  formData: any;
  updateFormData: (updates: any) => void;
  onNext: () => void;
  onPrev: () => void;
  canProceed: boolean;
  isSubmitting: boolean;
}

export function StepPortfolioUpload({ 
  formData, 
  updateFormData, 
  onNext, 
  onPrev, 
  canProceed, 
  isSubmitting 
}: StepPortfolioUploadProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadMethod, setUploadMethod] = useState<'file' | 'url' | null>(null);
  const [urlInput, setUrlInput] = useState(formData.portfolio.url || '');
  const [isPdfParsing, setIsPdfParsing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const portfolio = formData.portfolio;

  useEffect(() => {
    if (portfolio.file) {
      setUploadMethod('file');
    } else if (portfolio.url) {
      setUploadMethod('url');
      setUrlInput(portfolio.url);
    }
  }, [portfolio.file, portfolio.url]);

  const handleFileSelect = async (file: File) => {
    const fileError = validatePortfolioFile(file);
    if (fileError) {
      updateFormData({
        portfolio: { ...formData.portfolio, fileError, uploadStatus: 'error' }
      });
      return;
    }

    const filePreview = URL.createObjectURL(file);
    updateFormData({
      portfolio: {
        ...formData.portfolio,
        file,
        filePreview,
        fileError: null,
        fileProgress: 0,
        uploadStatus: 'uploading',
        url: '',
        urlError: null
      }
    });

    let pdfText: string | null = null;
    if (file.type === 'application/pdf') {
      try {
        setIsPdfParsing(true);
        pdfText = await extractTextFromPDFWithProgress(file, () => {});
        updateFormData((prev: any) => ({
          ...prev,
          portfolio: { ...prev.portfolio, parsedPdfText: pdfText }
        }));
      } catch (err) {
        console.error('PDF parsing error:', err);
      } finally {
        setIsPdfParsing(false);
      }
    }

    try {
      const result = await uploadPortfolioFile(file, (progress) => {
        updateFormData((prevFormData: any) => ({
          ...prevFormData,
          portfolio: { ...prevFormData.portfolio, fileProgress: progress }
        }));
      });

      updateFormData((prevFormData: any) => ({
        ...prevFormData,
        portfolio: {
          ...prevFormData.portfolio,
          uploadStatus: 'success',
          fileProgress: 100,
          fileError: null,
          uploadedFilename: result.filename,
          uploadedUrl: result.url,
          parsedPdfText: pdfText
        }
      }));
    } catch (error) {
      updateFormData((prevFormData: any) => ({
        ...prevFormData,
        portfolio: {
          ...prevFormData.portfolio,
          uploadStatus: 'error',
          fileError: (error as Error).message || 'Upload failed.',
          fileProgress: 0
        }
      }));
    }
  };

  const handleRemoveFile = () => {
    if (formData.portfolio.filePreview) URL.revokeObjectURL(formData.portfolio.filePreview);
    updateFormData((prev: any) => ({
      ...prev,
      portfolio: {
        ...prev.portfolio,
        file: null,
        filePreview: null,
        fileError: null,
        fileProgress: 0,
        uploadStatus: null
      }
    }));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const isUploadInProgress = portfolio.uploadStatus === 'uploading';
  const canContinue = canProceed && !isSubmitting && !isUploadInProgress;

  return (
    <StepShell
      title="Upload Your Resume"
      subtitle="Help our AI agents understand your background by providing your resume or portfolio link."
      onPrev={onPrev}
      onNext={onNext}
      canProceed={canContinue}
      isSubmitting={isSubmitting}
      nextLabel={isUploadInProgress ? "Uploading..." : "Continue"}
      showArrow={!isUploadInProgress}
    >
      <div className="space-y-8">
        {!uploadMethod ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <motion.button
              onClick={() => setUploadMethod('file')}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="p-10 rounded-3xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] hover:border-purple-500/30 transition-all group text-center space-y-4"
            >
              <div className="w-16 h-16 bg-purple-500/15 rounded-2xl flex items-center justify-center mx-auto border border-purple-500/30 group-hover:scale-110 transition-transform">
                <Upload className="w-8 h-8 text-purple-400" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Upload File</h3>
                <p className="text-sm text-white/40">PDF, DOCX (Max 10MB)</p>
              </div>
            </motion.button>

            <motion.button
              onClick={() => setUploadMethod('url')}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="p-10 rounded-3xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] hover:border-purple-500/30 transition-all group text-center space-y-4"
            >
              <div className="w-16 h-16 bg-purple-500/15 rounded-2xl flex items-center justify-center mx-auto border border-purple-500/30 group-hover:scale-110 transition-transform">
                <LinkIcon className="w-8 h-8 text-purple-400" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">Portfolio Link</h3>
                <p className="text-sm text-white/40">LinkedIn or Personal Site</p>
              </div>
            </motion.button>
          </div>
        ) : uploadMethod === 'file' ? (
          <div className="space-y-6">
            {!portfolio.file ? (
              <div
                onDrop={(e) => { e.preventDefault(); setIsDragOver(false); const files = Array.from(e.dataTransfer.files); if (files.length > 0) handleFileSelect(files[0]); }}
                onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                onDragLeave={() => setIsDragOver(false)}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-3xl p-16 text-center transition-all cursor-pointer ${
                  isDragOver ? 'border-purple-500 bg-purple-500/5' : 'border-white/[0.1] bg-white/[0.02] hover:bg-white/[0.04]'
                }`}
              >
                <Upload className={`w-12 h-12 mx-auto mb-4 ${isDragOver ? 'text-purple-400' : 'text-white/20'}`} />
                <h3 className="text-xl font-bold text-white">Drop your resume here</h3>
                <p className="text-white/30">or click to browse files</p>
                <input ref={fileInputRef} type="file" accept=".pdf,.doc,.docx" onChange={(e) => { const files = Array.from(e.target.files || []); if (files.length > 0) handleFileSelect(files[0]); }} className="hidden" />
              </div>
            ) : (
              <div className="p-6 rounded-3xl border border-white/[0.1] bg-white/[0.03] flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-purple-500/20 rounded-xl flex items-center justify-center border border-purple-500/30">
                    <File className="w-6 h-6 text-purple-400" />
                  </div>
                  <div>
                    <h4 className="font-bold text-white truncate max-w-[200px]">{portfolio.file.name}</h4>
                    <p className="text-sm text-white/30">{formatFileSize(portfolio.file.size)}</p>
                  </div>
                </div>
                <button onClick={handleRemoveFile} className="p-2 text-white/20 hover:text-red-400 hover:bg-red-400/10 rounded-xl transition-all">
                  <X className="w-5 h-5" />
                </button>
              </div>
            )}
            {portfolio.uploadStatus === 'uploading' && (
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-bold uppercase tracking-widest text-purple-400">
                  <span>Uploading</span>
                  <span>{Math.round(portfolio.fileProgress)}%</span>
                </div>
                <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                  <motion.div className="h-full bg-purple-500" initial={{ width: 0 }} animate={{ width: `${portfolio.fileProgress}%` }} />
                </div>
              </div>
            )}
            <button onClick={() => setUploadMethod(null)} className="w-full text-center text-sm font-semibold text-white/20 hover:text-white/40 transition-colors">
              Use a link instead
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="space-y-2">
              <label className="text-sm font-bold text-white/40 uppercase tracking-widest">Portfolio URL</label>
              <input
                type="url"
                value={urlInput}
                onChange={(e) => { setUrlInput(e.target.value); updateFormData((prev: any) => ({ ...prev, portfolio: { ...prev.portfolio, url: e.target.value } })); }}
                placeholder="https://yourportfolio.com"
                className="w-full h-14 px-4 bg-white/[0.03] border border-white/[0.08] rounded-2xl text-white placeholder-white/20 focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all"
              />
            </div>
            <button onClick={() => setUploadMethod(null)} className="w-full text-center text-sm font-semibold text-white/20 hover:text-white/40 transition-colors">
              Upload a file instead
            </button>
          </div>
        )}
      </div>
    </StepShell>
  );
}