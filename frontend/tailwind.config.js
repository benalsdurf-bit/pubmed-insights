/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        'sans': ['Inter', 'system-ui', 'sans-serif'],
        'serif': ['"Instrument Serif"', 'Georgia', 'serif'],
      },
      colors: {
        // Journey stage colors
        'stage-onset': '#fef3c7',
        'stage-seeking': '#dbeafe',
        'stage-diagnostic': '#e0e7ff',
        'stage-diagnosis': '#fce7f3',
        'stage-treatment': '#d1fae5',
        'stage-optimization': '#ccfbf1',
        'stage-maintenance': '#f0fdf4',
        'stage-relapse': '#fee2e2',
        // Emotion colors
        'emotion-anxiety': '#fbbf24',
        'emotion-fear': '#ef4444',
        'emotion-frustration': '#f97316',
        'emotion-hope': '#22c55e',
        'emotion-relief': '#06b6d4',
        'emotion-uncertainty': '#8b5cf6',
      },
    },
  },
  plugins: [],
}
