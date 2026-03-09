import { ChevronRight } from 'lucide-react';
import { useRouter } from 'next/router';

interface BreadcrumbItem {
  label: string;
  href?: string;
  icon?: React.ReactNode;
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
}

export default function Breadcrumb({ items }: BreadcrumbProps) {
  const router = useRouter();

  return (
    <div className="flex items-center gap-2 text-sm text-gray-400">
      {items.map((item, index) => {
        const isLast = index === items.length - 1;

        return (
          <div key={index} className="flex items-center gap-2">
            {item.href ? (
              <button
                onClick={() => item.href && router.push(item.href)}
                className="flex items-center gap-2.5 hover:text-white transition-colors"
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                {item.icon}
                <span className={isLast ? 'text-white font-[300]' : ''}>
                  {item.label}
                </span>
              </div>
            )}
            {!isLast && <ChevronRight strokeWidth={1.1} className="w-4 h-4 text-gray-600" />}
          </div>
        );
      })}
    </div>
  );
}
