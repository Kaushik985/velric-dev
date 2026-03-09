import { motion, AnimatePresence } from 'framer-motion';
import { X, CheckCircle, XCircle, Calendar, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { GradientButton } from '@/components/v2/ui/gradient-button';

export type DecisionType = 'offer' | 'reject' | 'second-interview';

interface RecruiterDecisionModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (data: any) => Promise<void>;
    type: DecisionType;
    candidateName: string;
}

export default function RecruiterDecisionModal({
    isOpen,
    onClose,
    onConfirm,
    type,
    candidateName,
}: RecruiterDecisionModalProps) {
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formData, setFormData] = useState({
        // Offer fields
        jobTitle: '',
        salary: '',
        startDate: '',
        offerDetails: '',
        
        // Reject fields
        rejectionReason: '',
        feedback: '',
        
        // Second interview fields
        interviewDate: '',
        interviewTime: '',
        interviewType: 'video',
        interviewNotes: '',
    });

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        
        try {
            await onConfirm(formData);
            onClose();
        } catch (error) {
            console.error('Error submitting decision:', error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const getModalConfig = () => {
        switch (type) {
            case 'offer':
                return {
                    title: 'Send Job Offer',
                    icon: <CheckCircle className="w-6 h-6" />,
                    iconBg: 'from-green-500 to-emerald-500',
                    confirmText: 'Send Offer',
                    confirmBg: 'from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600',
                };
            case 'reject':
                return {
                    title: 'Reject Candidate',
                    icon: <XCircle className="w-6 h-6" />,
                    iconBg: 'from-red-500 to-rose-500',
                    confirmText: 'Confirm Rejection',
                    confirmBg: 'from-red-500 to-rose-500 hover:from-red-600 hover:to-rose-600',
                };
            case 'second-interview':
                return {
                    title: 'Request Second Interview',
                    icon: <Calendar className="w-6 h-6" />,
                    iconBg: 'from-blue-500 to-cyan-500',
                    confirmText: 'Send Interview Request',
                    confirmBg: 'from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600',
                };
        }
    };

    const config = getModalConfig();

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-50 flex items-center justify-center p-4"
                    style={{ background: 'rgba(0, 0, 0, 0.7)' }}
                    onClick={onClose}
                >
                    <motion.div
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.9, opacity: 0 }}
                        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg border border-[#6A0DAD]/30 bg-[#1C1C1E] backdrop-blur-sm p-8"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Header */}
                        <div className="flex items-start justify-between mb-6 pb-6 border-b border-[#6A0DAD]/30">
                            <div className="flex items-center space-x-4">
                                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-r from-[#9333EA] via-[#C084FC] to-[#9333EA]">
                                    <div className="text-white">
                                        {config.icon}
                                    </div>
                                </div>
                                <div>
                                    <h2 className="text-2xl font-[400] text-white">
                                        {config.title}
                                    </h2>
                                    <p className="text-white/60 text-sm mt-1 font-[400]">
                                        Candidate: <span className="text-white font-[500]">{candidateName}</span>
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={onClose}
                                className="text-gray-400 hover:text-white transition-colors shrink-0 p-1 rounded hover:bg-white/5"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Form */}
                        <form onSubmit={handleSubmit} className="space-y-6">
                            {/* Offer Form */}
                            {type === 'offer' && (
                                <>
                                    <div>
                                        <label className="block text-sm font-semibold text-white/80 mb-2">
                                            Job Title *
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.jobTitle}
                                            onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                                            className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-white/40 focus:outline-none focus:border-green-500"
                                            placeholder="e.g., Senior Software Engineer"
                                            required
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-semibold text-white/80 mb-2">
                                                Salary Range *
                                            </label>
                                            <input
                                                type="text"
                                                value={formData.salary}
                                                onChange={(e) => setFormData({ ...formData, salary: e.target.value })}
                                                className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-white/40 focus:outline-none focus:border-green-500"
                                                placeholder="e.g., $120k - $150k"
                                                required
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-sm font-semibold text-white/80 mb-2">
                                                Start Date *
                                            </label>
                                            <input
                                                type="date"
                                                value={formData.startDate}
                                                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                                                className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-white/40 focus:outline-none focus:border-green-500"
                                                required
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-semibold text-white/80 mb-2">
                                            Offer Details
                                        </label>
                                        <textarea
                                            value={formData.offerDetails}
                                            onChange={(e) => setFormData({ ...formData, offerDetails: e.target.value })}
                                            className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-white/40 focus:outline-none focus:border-green-500"
                                            placeholder="Benefits, equity, remote work policy, etc."
                                            rows={4}
                                        />
                                    </div>
                                </>
                            )}

                            {/* Reject Form */}
                            {type === 'reject' && (
                                <>
                                    <div>
                                        <label className="block text-sm font-semibold text-white/80 mb-2">
                                            Rejection Reason (Optional)
                                        </label>
                                        <select
                                            value={formData.rejectionReason}
                                            onChange={(e) => setFormData({ ...formData, rejectionReason: e.target.value })}
                                            className="w-full px-4 py-3 rounded-lg bg-[#1C1C1E] border border-white/10 text-white focus:outline-none focus:border-red-500"
                                        >
                                            <option value="" className="bg-[#1C1C1E] text-white">Select a reason</option>
                                            <option value="qualifications" className="bg-[#1C1C1E] text-white">Qualifications not met</option>
                                            <option value="experience" className="bg-[#1C1C1E] text-white">Insufficient experience</option>
                                            <option value="culture-fit" className="bg-[#1C1C1E] text-white">Not a culture fit</option>
                                            <option value="position-filled" className="bg-[#1C1C1E] text-white">Position already filled</option>
                                            <option value="other" className="bg-[#1C1C1E] text-white">Other</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-semibold text-white/80 mb-2">
                                            Feedback for Candidate (Optional)
                                        </label>
                                        <textarea
                                            value={formData.feedback}
                                            onChange={(e) => setFormData({ ...formData, feedback: e.target.value })}
                                            className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-white/40 focus:outline-none focus:border-red-500"
                                            placeholder="Constructive feedback to help the candidate improve..."
                                            rows={4}
                                        />
                                    </div>

                                    <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/20">
                                        <p className="text-sm text-red-300">
                                            <strong>Note:</strong> This action cannot be undone. The candidate will be notified of the decision.
                                        </p>
                                    </div>
                                </>
                            )}

                            {/* Second Interview Form */}
                            {type === 'second-interview' && (
                                <>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-sm font-semibold text-white/80 mb-2">
                                                Interview Date *
                                            </label>
                                            <input
                                                type="date"
                                                value={formData.interviewDate}
                                                onChange={(e) => setFormData({ ...formData, interviewDate: e.target.value })}
                                                className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-white/40 focus:outline-none focus:border-blue-500"
                                                required
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-sm font-semibold text-white/80 mb-2">
                                                Interview Time *
                                            </label>
                                            <input
                                                type="time"
                                                value={formData.interviewTime}
                                                onChange={(e) => setFormData({ ...formData, interviewTime: e.target.value })}
                                                className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-white/40 focus:outline-none focus:border-blue-500"
                                                required
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-semibold text-white/80 mb-2">
                                            Interview Type *
                                        </label>
                                        <select
                                            value={formData.interviewType}
                                            onChange={(e) => setFormData({ ...formData, interviewType: e.target.value })}
                                            className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-blue-500"
                                            required
                                        >
                                            <option value="video">Video Call</option>
                                            <option value="phone">Phone Call</option>
                                            <option value="in-person">In-Person</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-semibold text-white/80 mb-2">
                                            Interview Notes
                                        </label>
                                        <textarea
                                            value={formData.interviewNotes}
                                            onChange={(e) => setFormData({ ...formData, interviewNotes: e.target.value })}
                                            className="w-full px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-white placeholder-white/40 focus:outline-none focus:border-blue-500"
                                            placeholder="Topics to discuss, team members joining, etc."
                                            rows={3}
                                        />
                                    </div>
                                </>
                            )}

                            {/* Action Buttons */}
                            <div className="flex items-center justify-end gap-3 pt-6 border-t border-[#6A0DAD]/30 mt-6">
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="px-6 py-3 rounded-lg border border-[#6A0DAD]/30 text-white/70 hover:text-white hover:bg-[#6A0DAD]/10 transition-colors font-[400]"
                                    disabled={isSubmitting}
                                >
                                    Cancel
                                </button>
                                <GradientButton
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="flex items-center gap-2"
                                >
                                    {isSubmitting ? (
                                        <>
                                            <Loader2 className="w-5 h-5 animate-spin" />
                                            <span>Processing...</span>
                                        </>
                                    ) : (
                                        <span>{config.confirmText}</span>
                                    )}
                                </GradientButton>
                            </div>
                        </form>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
