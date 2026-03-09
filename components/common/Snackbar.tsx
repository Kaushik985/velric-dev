import { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, CheckCircle, AlertCircle, Info } from "lucide-react";

export type SnackbarType = "success" | "error" | "info";

interface SnackbarProps {
  message: string | null;
  type?: SnackbarType;
  isVisible: boolean;
  onClose: () => void;
  duration?: number; // Auto-hide duration in milliseconds
  position?: "top-right" | "top-left" | "bottom-right" | "bottom-left";
}

export default function Snackbar({
  message,
  type = "info",
  isVisible,
  onClose,
  duration = 5000,
  position = "top-right",
}: SnackbarProps) {
  // Auto-hide snackbar after duration
  useEffect(() => {
    if (!isVisible || !message) return;

    const timer = setTimeout(() => {
      onClose();
    }, duration);

    return () => clearTimeout(timer);
  }, [isVisible, message, duration, onClose]);

  if (!isVisible || !message) return null;

  // Get icon and colors based on type
  const getTypeStyles = () => {
    switch (type) {
      case "success":
        return {
          icon: CheckCircle,
          borderColor: "border-[#9333EA]/30",
          bgColor: "bg-[#1C1C1E]",
          iconBg: "bg-[#9333EA]/20",
          iconColor: "text-[#9333EA]",
          textColor: "text-white",
        };
      case "error":
        return {
          icon: AlertCircle,
          borderColor: "border-red-500/30",
          bgColor: "bg-[#1C1C1E]",
          iconBg: "bg-red-500/20",
          iconColor: "text-red-400",
          textColor: "text-white",
        };
      case "info":
      default:
        return {
          icon: Info,
          borderColor: "border-[#6A0DAD]/30",
          bgColor: "bg-[#1C1C1E]",
          iconBg: "bg-[#6A0DAD]/20",
          iconColor: "text-[#C084FC]",
          textColor: "text-white",
        };
    }
  };

  const styles = getTypeStyles();
  const Icon = styles.icon;

  // Get position classes
  const getPositionClasses = () => {
    switch (position) {
      case "top-left":
        return "top-6 left-6";
      case "bottom-right":
        return "bottom-6 right-6";
      case "bottom-left":
        return "bottom-6 left-6";
      case "top-right":
      default:
        return "top-6 right-6";
    }
  };

  return (
    <AnimatePresence>
      {isVisible && message && (
        <motion.div
          initial={{ opacity: 0, y: -20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.95 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className={`fixed ${getPositionClasses()} z-[60] max-w-sm rounded-lg border ${styles.borderColor} ${styles.bgColor} backdrop-blur-sm p-4 shadow-lg`}
        >
          <div className="flex items-center gap-3">
            <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${styles.iconBg} shrink-0`}>
              <Icon className={`w-4 h-4 ${styles.iconColor}`} />
            </div>
            <div className="flex-1 min-w-0">
              <p className={`text-sm font-[400] ${styles.textColor} leading-relaxed`}>{message}</p>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-white transition-colors shrink-0 p-1 rounded hover:bg-white/5"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

