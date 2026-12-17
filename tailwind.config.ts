import type { Config } from "tailwindcss";

const config: Config = {
    darkMode: ["class"],
    content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
  	extend: {
  		colors: {
  			monks: {
  				black: '#0a0a0a',
  				dark: '#111111',
  				gray: '#1a1a1a',
  				light: '#888888',
  				white: '#ffffff',
  				accent: '#e60000',
  				'red-dark': '#8a0000',
  				'red-light': '#ff4d4d'
  			},
  			/* Admin dashboard accent colors (TWISTY-style) */
  			admin: {
  				'surface': '#E8EDF2',
  				'card': '#FFFFFF',
  				'text': '#333333',
  				'text-muted': '#7F8A9B',
  				'accent-teal': '#3F6386',
  				'accent-blue': '#4A90E2',
  				'accent-orange': '#FC6027',
  				'accent-red': '#DD5447',
  			},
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
  			sidebar: {
  				DEFAULT: 'hsl(var(--sidebar-background))',
  				foreground: 'hsl(var(--sidebar-foreground))',
  				primary: 'hsl(var(--sidebar-primary))',
  				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
  				accent: 'hsl(var(--sidebar-accent))',
  				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
  				border: 'hsl(var(--sidebar-border))',
  				ring: 'hsl(var(--sidebar-ring))'
  			}
  		},
  		fontFamily: {
  			sans: [
  				'Inter',
  				'system-ui',
  				'sans-serif'
  			],
  			display: [
  				'Inter',
  				'system-ui',
  				'sans-serif'
  			]
  		},
  		fontSize: {
  			/* The admin sets these in globals.css, everywhere else the fallback is Tailwind's own size */
  			xs: ['var(--text-xs, 0.75rem)', { lineHeight: 'var(--leading-xs, 1rem)' }],
  			sm: ['var(--text-sm, 0.875rem)', { lineHeight: 'var(--leading-sm, 1.25rem)' }],
  			base: ['var(--text-base, 1rem)', { lineHeight: 'var(--leading-base, 1.5rem)' }],
  			lg: ['var(--text-lg, 1.125rem)', { lineHeight: 'var(--leading-lg, 1.75rem)' }],
  			xl: ['var(--text-xl, 1.25rem)', { lineHeight: 'var(--leading-xl, 1.75rem)' }],
  			'2xl': ['var(--text-2xl, 1.5rem)', { lineHeight: 'var(--leading-2xl, 2rem)' }],
  			'3xl': ['var(--text-3xl, 1.875rem)', { lineHeight: 'var(--leading-3xl, 2.25rem)' }],
  			'display-xl': [
  				'clamp(3rem, 8vw, 8rem)',
  				{
  					lineHeight: '0.9',
  					letterSpacing: '-0.02em'
  				}
  			],
  			'display-lg': [
  				'clamp(2.5rem, 6vw, 6rem)',
  				{
  					lineHeight: '0.95',
  					letterSpacing: '-0.02em'
  				}
  			],
  			'display-md': [
  				'clamp(2rem, 4vw, 4rem)',
  				{
  					lineHeight: '1',
  					letterSpacing: '-0.01em'
  				}
  			]
  		},
  		animation: {
  			'fade-up': 'fadeUp 0.8s ease-out forwards',
  			'fade-in': 'fadeIn 0.6s ease-out forwards',
  			gradient: 'gradient 8s linear infinite',
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out'
  		},
  		keyframes: {
  			fadeUp: {
  				'0%': {
  					opacity: '0',
  					transform: 'translateY(40px)'
  				},
  				'100%': {
  					opacity: '1',
  					transform: 'translateY(0)'
  				}
  			},
  			fadeIn: {
  				'0%': {
  					opacity: '0'
  				},
  				'100%': {
  					opacity: '1'
  				}
  			},
  			gradient: {
  				'0%, 100%': {
  					backgroundPosition: '0% 50%'
  				},
  				'50%': {
  					backgroundPosition: '100% 50%'
  				}
  			},
  			'accordion-down': {
  				from: { height: '0' },
  				to: { height: 'var(--radix-accordion-content-height)' }
  			},
  			'accordion-up': {
  				from: { height: 'var(--radix-accordion-content-height)' },
  				to: { height: '0' }
  			}
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
