import { useState, useRef, KeyboardEvent, ClipboardEvent, ChangeEvent } from 'react';
import { motion } from 'framer-motion';

interface AccessCodeInputProps {
    length?: number;
    onComplete: (code: string) => void;
    error?: boolean;
    disabled?: boolean;
}

export default function AccessCodeInput({
    length = 6,
    onComplete,
    error = false,
    disabled = false
}: AccessCodeInputProps) {
    const [values, setValues] = useState<string[]>(Array(length).fill(''));
    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

    // Handle input change
    const handleChange = (index: number, value: string) => {
        // Only allow digits
        if (value && !/^\d$/.test(value)) return;

        const newValues = [...values];
        newValues[index] = value;
        setValues(newValues);

        // Auto-focus next input
        if (value && index < length - 1) {
            inputRefs.current[index + 1]?.focus();
        }

        // Check if complete
        if (newValues.every(v => v !== '')) {
            onComplete(newValues.join(''));
        }
    };

    // Handle keydown for backspace
    const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Backspace') {
            if (!values[index] && index > 0) {
                // If current is empty, go to previous and clear it
                const newValues = [...values];
                newValues[index - 1] = '';
                setValues(newValues);
                inputRefs.current[index - 1]?.focus();
            } else {
                // Clear current
                const newValues = [...values];
                newValues[index] = '';
                setValues(newValues);
            }
        } else if (e.key === 'ArrowLeft' && index > 0) {
            inputRefs.current[index - 1]?.focus();
        } else if (e.key === 'ArrowRight' && index < length - 1) {
            inputRefs.current[index + 1]?.focus();
        }
    };

    // Handle paste
    const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
        e.preventDefault();
        const pastedData = e.clipboardData.getData('text').trim();

        // Only accept if it's exactly 6 digits
        if (/^\d{6}$/.test(pastedData)) {
            const newValues = pastedData.split('');
            setValues(newValues);

            // Focus last input
            inputRefs.current[length - 1]?.focus();

            // Trigger completion
            onComplete(pastedData);
        }
    };

    // Reset function (can be called from parent)
    const reset = () => {
        setValues(Array(length).fill(''));
        inputRefs.current[0]?.focus();
    };

    // Expose reset function
    (AccessCodeInput as any).reset = reset;

    return (
        <div className="flex gap-3 justify-center">
            {values.map((value, index) => (
                <motion.div
                    key={index}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: index * 0.05 }}
                >
                    <input
                        ref={el => inputRefs.current[index] = el}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={value}
                        onChange={(e) => handleChange(index, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(index, e)}
                        onPaste={handlePaste}
                        disabled={disabled}
                        className={`
              w-14 h-16 text-center text-2xl font-[500] rounded-xl
              transition-all duration-200
              ${error
                                ? 'border-2 border-red-500 bg-red-500/10 text-red-400'
                                : 'border-2 border-[#6A0DAD]/30 bg-[#1C1C1E] text-white'
                            }
              ${!disabled && !error && 'hover:border-[#9333EA] focus:border-[#9333EA] focus:bg-[#1C1C1E]'}
              ${disabled && 'opacity-50 cursor-not-allowed'}
              focus:outline-none focus:ring-2 focus:ring-[#9333EA]/50
              backdrop-blur-md
            `}
                        style={{
                            caretColor: error ? '#ef4444' : '#9333EA'
                        }}
                        autoFocus={index === 0}
                    />
                </motion.div>
            ))}
        </div>
    );
}
