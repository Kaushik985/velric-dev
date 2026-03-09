import { useState, forwardRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Eye, EyeOff, AlertCircle } from "lucide-react";

interface FormInputProps {
  label: string;
  type?: 'text' | 'email' | 'password' | 'url' | 'tel';
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  onKeyDown?: (e: React.KeyboardEvent) => void;
  placeholder?: string;
  error?: string | null;
  required?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  maxLength?: number;
  minLength?: number;
  showCharacterCount?: boolean;
  showPasswordToggle?: boolean;
  className?: string;
}

export const FormInput = forwardRef<HTMLInputElement, FormInputProps>(({
  label,
  type = 'text',
  value,
  onChange,
  onBlur,
  onKeyDown,
  placeholder,
  error,
  required = false,
  disabled = false,
  autoFocus = false,
  maxLength,
  minLength,
  showCharacterCount = false,
  showPasswordToggle = false,
  className = ''
}, ref) => {
  const [showPassword, setShowPassword] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const inputType = type === 'password' && showPassword ? 'text' : type;
  const hasError = !!error;
  const hasValue = !!value;
  const isValid = hasValue && !hasError;
  const characterCount = value.length;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let newValue = e.target.value;
    if (maxLength && newValue.length > maxLength) {
      newValue = newValue.slice(0, maxLength);
    }
    onChange(newValue);
  };

  return (
    <div className={`space-y-2 ${className}`}>
      <label className="block text-sm font-semibold text-white/70">
        {label}
        {required && <span className="text-purple-500 ml-1">*</span>}
      </label>

      <div className="relative group">
        <input
          ref={ref}
          type={inputType}
          value={value}
          onChange={handleChange}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setIsFocused(false);
            onBlur?.();
          }}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          autoFocus={autoFocus}
          minLength={minLength}
          className={`
            w-full h-12 px-4 bg-white/[0.03] border rounded-xl text-white placeholder-white/20
            focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-transparent
            transition-all duration-200
            ${hasError 
              ? 'border-red-500/50 bg-red-500/[0.02]' 
              : 'border-white/[0.08] group-hover:border-white/[0.15] group-hover:bg-white/[0.05]'
            }
            ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
            ${showPasswordToggle || isValid ? 'pr-12' : 'pr-4'}
          `}
          style={{ fontSize: '16px' }}
        />

        <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
          {isValid && !showPasswordToggle && (
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
            >
              <Check className="w-4 h-4 text-purple-400" strokeWidth={3} />
            </motion.div>
          )}

          {showPasswordToggle && type === 'password' && (
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="text-white/20 hover:text-white transition-colors"
              tabIndex={-1}
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          )}
        </div>
      </div>

      <div className="flex justify-between items-center min-h-[20px] px-1">
        <AnimatePresence mode="wait">
          {hasError ? (
            <motion.div
              key="error"
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              className="flex items-center gap-1.5 text-red-400"
            >
              <AlertCircle className="w-3.5 h-3.5" />
              <span className="text-[11px] font-bold uppercase tracking-wider">{error}</span>
            </motion.div>
          ) : showCharacterCount && maxLength ? (
            <motion.span
              key="count"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className={`text-[10px] font-bold tracking-widest uppercase ${
                characterCount > maxLength * 0.9 ? 'text-purple-400' : 'text-white/20'
              }`}
            >
              {characterCount} / {maxLength}
            </motion.span>
          ) : <div />}
        </AnimatePresence>
      </div>
    </div>
  );
});