/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ["class"],
    content: [
    "./pages/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
  	extend: {
  		fontFamily: {
  			sans: ['SF Pro Display', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Arial', 'Helvetica', 'sans-serif'],
  		},
  		colors: {
  			jetBlack: '#0D0D0D',
  			velricViolet: '#6A0DAD',
  			slateGray: '#1C1C1E',
  			softWhite: '#F5F5F5',
  			plasmaBlue: '#00D9FF',
  			mutedSand: '#E0E0DC',
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			},
  			// Recruiter dashboard v2 (light) design tokens — spec:
  			// Velric Recruiter Dashboard v2. `card`/`muted` are taken by the
  			// shadcn hsl vars above, so these use distinct names.
  			ink: '#111827',
  			'ink-soft': '#6B7280',
  			'ink-faint': '#9CA3AF',
  			line: '#E5E7EB',
  			page: '#F9FAFB',
  			'purple-primary': '#7C3AED',
  			'purple-light': '#8B5CF6',
  			'purple-pale': '#EDE9FE',
  			'purple-bg': '#F5F3FF',
  			success: '#10B981',
  			warn: '#F59E0B',
  			danger: '#EF4444'
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)',
  			card: '12px',
  			pill: '20px'
  		},
  		keyframes: {
  			marquee: {
  				'0%': { transform: 'translateX(0)' },
  				'100%': { transform: 'translateX(-50%)' }
  			}
  		},
  		animation: {
  			marquee: 'marquee 15s linear infinite',
  			'marquee-reverse': 'marquee 15s linear infinite reverse'
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
}
