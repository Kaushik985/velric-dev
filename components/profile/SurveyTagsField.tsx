interface SurveyTagsFieldProps {
  icon: React.ReactNode;
  label: string;
  values: string[];
}

export const SurveyTagsField = ({ icon, label, values }: SurveyTagsFieldProps) => (
  <div className="col-span-2">
    <div className="p-4 bg-white/[0.02] hover:bg-white/[0.04] border border-white/[0.06] hover:border-white/[0.08] rounded-xl transition-all">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 flex-shrink-0">
          {icon}
        </div>
        <div className="flex-1">
          <div className="text-[11px] uppercase tracking-wider text-gray-500 font-medium mb-2">
            {label}
          </div>
          <div className="flex flex-wrap gap-2">
            {values.map((val, idx) => (
              <span
                key={idx}
                className="px-2.5 py-1 bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.06] hover:border-white/10 rounded-lg text-xs text-gray-300 transition-colors"
              >
                {val}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  </div>
);
