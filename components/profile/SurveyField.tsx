interface SurveyFieldProps {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  isFullWidth?: boolean;
}

export const SurveyField = ({ icon, label, value, isFullWidth }: SurveyFieldProps) => (
  <div className={`${isFullWidth ? 'col-span-2' : ''}`}>
    <div className="p-4 bg-white/[0.02] hover:bg-white/[0.04] border border-white/[0.06] hover:border-white/[0.08] rounded-xl transition-all">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 flex-shrink-0">
          {icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[11px] uppercase tracking-wider text-gray-500 font-medium mb-1.5">
            {label}
          </div>
          <div className="text-sm text-gray-200 break-words">
            {value}
          </div>
        </div>
      </div>
    </div>
  </div>
);
