import Head from "next/head";
import { useState, useEffect, ReactElement } from "react";
import { useRouter } from "next/router";
import { motion } from "framer-motion";
import {
  Shield,
  Upload,
  CheckCircle,
  Clock,
  AlertCircle,
  FileText,
  X,
  Loader2
} from "lucide-react";
import { ProtectedDashboardRoute } from "../components/auth/ProtectedRoute";
import DashboardLayout from "../components/layouts/DashboardLayout";
import { useSnackbar } from "@/hooks/useSnackbar";
import { api } from "@/utils/apiClient";
import { NextPageWithLayout } from "./_app";

type DocVerifyStatus = 'not_started' | 'skipped' | 'in_progress' | 'completed' | 'flagged';

interface DocVerifyData {
  status: DocVerifyStatus;
  documents?: Array<{
    id: string;
    type: string;
    filename: string;
    uploadedAt: string;
      verificationStatus: 'verified' | 'rejected';
      url?: string;
      extractedData?: {
      candidateName?: string;
      institutionName?: string;
      gpa?: number;
      extractionConfidence: number;
    };
    authenticityResult?: {
      status: 'verified' | 'suspicious' | 'failed';
      confidence: number;
      explanation: string;
      checks: {
        tamperingDetected: boolean;
        layoutAnomalies: boolean;
        documentValid: boolean;
      };
    };
  }>;
  lastUpdated?: string;
}

function DocVerifyContent() {
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const [status, setStatus] = useState<DocVerifyStatus>('not_started');
  const [documents, setDocuments] = useState<DocVerifyData['documents']>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    loadDocVerifyStatus();
  }, []);

  const loadDocVerifyStatus = async () => {
    try {
      setIsLoading(true);
      const response = await api.get(`/api/docverify/status?t=${Date.now()}`);

      if (response.success && response.data) {
        setStatus(response.data.status);
        setDocuments(response.data.documents || []);
      }
    } catch (error) {
      console.error('Error loading DocVerify status:', error);
      showSnackbar('Failed to load verification status', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    // Validate all files
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
    const fileArray = Array.from(files);
    
    for (const file of fileArray) {
      if (!allowedTypes.includes(file.type)) {
        showSnackbar(`${file.name}: Please upload a PDF, JPG, or PNG file`, 'error');
        e.target.value = '';
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        showSnackbar(`${file.name}: File size must be less than 10MB`, 'error');
        e.target.value = '';
        return;
      }
    }

    try {
      setIsUploading(true);

      // Upload files one by one
      let successCount = 0;
      let failCount = 0;

      for (let i = 0; i < fileArray.length; i++) {
        const file = fileArray[i];

        const formData = new FormData();
        formData.append('file', file);
        formData.append('documentType', 'academic');

        try {
          const response = await api.post('/api/docverify/upload', formData);
          if (response.success) {
            successCount++;
          } else {
            failCount++;
            showSnackbar(`${file.name}: ${response.error || 'Upload failed'}`, 'error');
          }
        } catch (error: any) {
          failCount++;
          showSnackbar(`${file.name}: ${error.message || 'Upload failed'}`, 'error');
        }
      }

      if (successCount > 0) {
        showSnackbar(
          `Successfully uploaded ${successCount} document${successCount > 1 ? 's' : ''}${failCount > 0 ? `, ${failCount} failed` : ''}`,
          successCount === fileArray.length ? 'success' : 'info'
        );
        await loadDocVerifyStatus();
      }
    } catch (error: any) {
      showSnackbar(error.message || 'Failed to upload documents', 'error');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveDocument = async (documentId: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent opening document when clicking remove

    // Confirm deletion
    if (!confirm('Are you sure you want to remove this document? This will reset your verification status.')) {
      return;
    }

    try {
      const response = await api.delete(`/api/docverify/documents/${documentId}`);
      if (response.success) {
        showSnackbar('Document removed successfully. Verification status updated.', 'success');
        await loadDocVerifyStatus();
      } else {
        showSnackbar(response.error || 'Failed to remove document', 'error');
      }
    } catch (error) {
      console.error('Error removing document:', error);
      showSnackbar('Failed to remove document', 'error');
    }
  };


  const handleDocumentClick = (doc: NonNullable<DocVerifyData['documents']>[number]) => {
    // Open document in new browser tab
    if (doc.url) {
      window.open(doc.url, '_blank', 'noopener,noreferrer');
    } else {
      showSnackbar('Document URL not available. Please re-upload the document.', 'error');
    }
  };

  const getStatusConfig = () => {
    switch (status) {
      case 'not_started':
        return {
          icon: Shield,
          color: 'text-gray-400',
          bgColor: 'bg-gray-500/20',
          label: 'Not Started',
          description: 'Start verifying your documents to improve your profile',
        };
      case 'skipped':
        return {
          icon: Shield,
          color: 'text-white/60',
          bgColor: 'bg-white/10',
          label: 'Skipped',
          description: 'You can start verification anytime',
        };
      case 'in_progress':
        return {
          icon: Clock,
          color: 'text-yellow-400',
          bgColor: 'bg-yellow-500/20',
          label: 'In Progress',
          description: 'Your documents are being verified',
        };
      case 'completed':
        return {
          icon: CheckCircle,
          color: 'text-green-400',
          bgColor: 'bg-green-500/20',
          label: 'Verified',
          description: 'All documents have been verified',
        };
      case 'flagged':
        return {
          icon: AlertCircle,
          color: 'text-red-400',
          bgColor: 'bg-red-500/20',
          label: 'Needs Attention',
          description: 'Some documents need review',
        };
      default:
        return {
          icon: Shield,
          color: 'text-gray-400',
          bgColor: 'bg-gray-500/20',
          label: 'Unknown',
          description: '',
        };
    }
  };

  const statusConfig = getStatusConfig();
  const StatusIcon = statusConfig.icon;

  return (
    <>
      <Head>
        <title>Document Verification | Velric</title>
        <meta
          name="description"
          content="Verify your academic, financial, and identity documents"
        />
        <link rel="icon" href="/assets/logo.png" />
      </Head>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">
            Document Verification
          </h1>
          <p className="text-gray-400 text-sm">
            Verify your documents to speed up processing and build trust
          </p>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Status Card */}
            <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6">
              <div className="flex items-center gap-4 mb-4">
                <div className={`w-12 h-12 rounded-full ${statusConfig.bgColor} flex items-center justify-center`}>
                  <StatusIcon className={`w-6 h-6 ${statusConfig.color}`} />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-white">
                    Verification Status: {statusConfig.label}
                  </h2>
                  <p className="text-white/60 text-sm">{statusConfig.description}</p>
                </div>
              </div>
            </div>

            {/* Upload Section */}
            <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6">
              <h3 className="text-lg font-semibold text-white mb-4">
                Upload Documents
              </h3>
              <p className="text-white/60 text-sm mb-4">
                Upload multiple PDF, JPG, or PNG files (max 10MB each)
              </p>
              
              {/* Valid Document Types */}
              <div className="mb-4 p-4 rounded-lg bg-purple-500/10 border border-purple-500/20">
                <p className="text-sm font-medium text-white mb-2">Valid Document Types:</p>
                <ul className="text-xs text-white/70 space-y-1 list-disc list-inside">
                  <li>Academic Transcript</li>
                  <li>Grade History</li>
                  <li>Graduation Certificate</li>
                  <li>Degree Certificate</li>
                  <li>Diploma</li>
                  <li>Marksheet</li>
                  <li>Academic Record</li>
                </ul>
              </div>

              <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-white/20 rounded-lg cursor-pointer bg-white/5 hover:bg-white/10 transition-colors">
                <div className="flex flex-col items-center justify-center pt-5 pb-6">
                  {isUploading ? (
                    <>
                      <Loader2 className="w-8 h-8 mb-2 text-purple-400 animate-spin" />
                      <p className="mb-2 text-sm text-white/80">
                        Uploading...
                      </p>
                    </>
                  ) : (
                    <>
                      <Upload className="w-8 h-8 mb-2 text-white/60" />
                      <p className="mb-2 text-sm text-white/80">
                        <span className="font-semibold">Click to upload</span> or drag and drop
                      </p>
                      <p className="text-xs text-white/60">PDF, JPG, or PNG (max 10MB each) - Multiple files supported</p>
                    </>
                  )}
                </div>
                <input
                  type="file"
                  className="hidden"
                  accept=".pdf,.jpg,.jpeg,.png"
                  multiple
                  onChange={handleFileUpload}
                  disabled={isUploading}
                />
              </label>
            </div>

            {/* Documents List */}
            {documents && documents.length > 0 && (
              <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6">
                <div className="mb-4">
                  <h3 className="text-lg font-semibold text-white">
                    Uploaded Documents
                  </h3>
                </div>
                <div className="space-y-3">
                  {documents.map((doc) => (
                    <div
                      key={doc.id}
                      onClick={() => handleDocumentClick(doc)}
                      className="flex items-center justify-between p-4 rounded-lg bg-white/5 border border-white/10 cursor-pointer hover:bg-white/10 transition-colors"
                    >
                      <div className="flex items-center gap-3 flex-1">
                        <FileText className="w-5 h-5 text-purple-400" />
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <p className="text-white font-medium">{doc.filename}</p>
                          </div>
                          <p className="text-white/60 text-xs">
                            {doc.type} • {new Date(doc.uploadedAt).toLocaleDateString()}
                          </p>
                          <div className="mt-2 space-y-2">
                            {/* Verification Status Badge */}
                            {doc.verificationStatus && (
                              <div className="flex items-center gap-2">
                                <span className={`text-xs px-2 py-1 rounded ${doc.verificationStatus === 'verified'
                                    ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                                    : 'bg-red-500/20 text-red-400 border border-red-500/30'
                                  }`}>
                                  {doc.verificationStatus === 'verified' ? '✓ Verified' : '✗ Rejected'}
                                </span>
                                {doc.authenticityResult && (
                                  <span className="text-xs text-white/40">
                                    Confidence: {Math.round(doc.authenticityResult.confidence * 100)}%
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Rejection Reasons - Only show actual issues that caused rejection */}
                            {doc.verificationStatus === 'rejected' && (
                              <div className="mt-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                                <p className="text-xs font-semibold text-red-400 mb-2">Rejection Reasons:</p>
                                <ul className="text-xs text-red-300/80 space-y-1.5">
                                  {/* Name extraction issues */}
                                  {!doc.extractedData?.candidateName && (
                                    <li className="flex items-start gap-1.5">
                                      <span className="text-red-400 mt-0.5">•</span>
                                      <span>Name could not be extracted from the document</span>
                                    </li>
                                  )}
                                  {doc.extractedData?.candidateName && doc.extractedData.extractionConfidence < 0.3 && (
                                    <li className="flex items-start gap-1.5">
                                      <span className="text-red-400 mt-0.5">•</span>
                                      <span>Name extraction confidence is very low ({Math.round((doc.extractedData.extractionConfidence || 0) * 100)}%) - document may not be readable</span>
                                    </li>
                                  )}
                                  {doc.extractedData?.candidateName && (
                                    <li className="flex items-start gap-1.5">
                                      <span className="text-red-400 mt-0.5">•</span>
                                      <span>Name on document ({doc.extractedData.candidateName}) does not match your profile name</span>
                                    </li>
                                  )}
                                  
                                  {/* Authenticity issues - only show if they actually indicate a problem */}
                                  {doc.authenticityResult?.status === 'failed' && (
                                    <li className="flex items-start gap-1.5">
                                      <span className="text-red-400 mt-0.5">•</span>
                                      <span>Document authenticity check failed</span>
                                    </li>
                                  )}
                                  {doc.authenticityResult?.status === 'suspicious' && (
                                    <li className="flex items-start gap-1.5">
                                      <span className="text-red-400 mt-0.5">•</span>
                                      <span>Document authenticity is suspicious</span>
                                    </li>
                                  )}
                                  {doc.authenticityResult?.checks?.tamperingDetected && (
                                    <li className="flex items-start gap-1.5">
                                      <span className="text-red-400 mt-0.5">•</span>
                                      <span>Signs of tampering or manipulation detected</span>
                                    </li>
                                  )}
                                  {doc.authenticityResult?.checks?.documentValid === false && (
                                    <li className="flex items-start gap-1.5">
                                      <span className="text-red-400 mt-0.5">•</span>
                                      <span>Document appears invalid or corrupted</span>
                                    </li>
                                  )}
                                  {doc.authenticityResult?.checks?.layoutAnomalies && (
                                    <li className="flex items-start gap-1.5">
                                      <span className="text-red-400 mt-0.5">•</span>
                                      <span>Unusual layout or formatting detected</span>
                                    </li>
                                  )}
                                  
                                  {/* Only show explanation if it indicates a problem (not generic positive messages) */}
                                  {doc.authenticityResult?.explanation && 
                                   (doc.authenticityResult?.status === 'failed' || 
                                    doc.authenticityResult?.status === 'suspicious' ||
                                    doc.authenticityResult?.checks?.tamperingDetected ||
                                    doc.authenticityResult?.checks?.documentValid === false ||
                                    doc.authenticityResult?.checks?.layoutAnomalies) && (
                                    <li className="flex items-start gap-1.5 mt-2 pt-2 border-t border-red-500/20">
                                      <span className="text-red-400 mt-0.5">•</span>
                                      <span className="italic">{doc.authenticityResult.explanation}</span>
                                    </li>
                                  )}
                                  
                                  {/* Fallback if no specific reason found */}
                                  {!doc.extractedData?.candidateName && 
                                   doc.authenticityResult?.status !== 'failed' && 
                                   doc.authenticityResult?.status !== 'suspicious' &&
                                   !doc.authenticityResult?.checks?.tamperingDetected && 
                                   doc.authenticityResult?.checks?.documentValid !== false && 
                                   !doc.authenticityResult?.checks?.layoutAnomalies && (
                                    <li className="flex items-start gap-1.5">
                                      <span className="text-red-400 mt-0.5">•</span>
                                      <span>Document verification could not be completed</span>
                                    </li>
                                  )}
                                </ul>
                              </div>
                            )}

                            {/* Extracted Data - Only show for verified documents */}
                            {doc.verificationStatus === 'verified' && doc.extractedData && (
                              <div className="text-xs text-white/60 space-y-1">
                                {doc.extractedData.candidateName && (
                                  <p><span className="text-white/80">Name:</span> {doc.extractedData.candidateName}</p>
                                )}
                                {doc.extractedData.institutionName && (
                                  <p><span className="text-white/80">Institution:</span> {doc.extractedData.institutionName}</p>
                                )}
                                {doc.extractedData.gpa !== undefined && (
                                  <p><span className="text-white/80">GPA:</span> {doc.extractedData.gpa}</p>
                                )}
                              </div>
                            )}

                            {/* AI Result Explanation - Only show for verified documents or if it indicates a problem */}
                            {doc.verificationStatus === 'verified' && doc.authenticityResult && doc.authenticityResult.explanation && (
                              <div className="text-xs text-white/60 bg-white/5 p-2 rounded">
                                <p className="font-medium text-white/80 mb-1">Analysis:</p>
                                <p>{doc.authenticityResult.explanation}</p>
                              </div>
                            )}

                            {/* Authenticity Checks - Only show for verified documents */}
                            {doc.verificationStatus === 'verified' && doc.authenticityResult && (
                              <div className="text-xs space-y-1 bg-white/5 p-2 rounded">
                                <p className="font-medium text-white/80 mb-1">Authenticity Check:</p>
                                <div className="space-y-0.5">
                                  <p className={doc.authenticityResult.checks.documentValid ? 'text-green-400' : 'text-red-400'}>
                                    {doc.authenticityResult.checks.documentValid ? '✓' : '✗'} Document Valid
                                  </p>
                                  <p className={!doc.authenticityResult.checks.tamperingDetected ? 'text-green-400' : 'text-red-400'}>
                                    {!doc.authenticityResult.checks.tamperingDetected ? '✓' : '✗'} No Tampering Detected
                                  </p>
                                  <p className={!doc.authenticityResult.checks.layoutAnomalies ? 'text-green-400' : 'text-yellow-400'}>
                                    {!doc.authenticityResult.checks.layoutAnomalies ? '✓' : '⚠'} Layout Normal
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={(e) => handleRemoveDocument(doc.id, e)}
                        className="p-2 rounded-lg hover:bg-white/20 transition-colors"
                        title="Remove document"
                      >
                        <X className="w-4 h-4 text-white/60" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Info Section */}
            <div className="bg-[#1C1C1E]/80 backdrop-blur-md border border-white/10 rounded-xl p-6">
              <h3 className="text-lg font-semibold text-white mb-4">
                Why Verify Documents?
              </h3>
              <div className="space-y-3 text-sm text-white/70">
                <div className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-white">Faster Processing</p>
                    <p>Applications with verified documents are processed 3x faster</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-white">Higher Trust Score</p>
                    <p>Build credibility with universities and recruiters</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-white">Reduced Rejections</p>
                    <p>Verified documents reduce application rejections by 60%</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </>
  );
}

const DocVerifyPage: NextPageWithLayout = DocVerifyContent;

DocVerifyPage.getLayout = function getLayout(page: ReactElement) {
  return (
    <ProtectedDashboardRoute>
      <DashboardLayout activeTab="docverify">
        {page}
      </DashboardLayout>
    </ProtectedDashboardRoute>
  );
};

export default DocVerifyPage;

