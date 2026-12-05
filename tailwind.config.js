export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    fontFamily: {
      sans: ['Fira Code', 'Noto Sans Myanmar', 'Pyidaungsu', 'sans-serif'],
      mono: ['Fira Code', 'Noto Sans Myanmar', 'Pyidaungsu', 'sans-serif'],
      serif: ['Fira Code', 'Noto Sans Myanmar', 'Pyidaungsu', 'sans-serif'],
    },
    extend: {
      colors: {
        'theme-main': 'var(--color-theme-main)',
        'accent-color': 'var(--color-accent-color)',
        'accent-sub': 'var(--color-accent-sub)',
        'accent-url': 'var(--color-accent-url)',
        'accent-variable': 'var(--color-accent-variable)',
        'accent-underline': 'var(--color-accent-underline)',
        'border-white': 'var(--color-border-white)',
        'white-gradient-01': 'var(--color-white-gradient-01)',
        'gray-gradient-01': 'var(--color-gray-gradient-01)',
        'bg-field-default': 'var(--color-bg-field-default)',
        'bg-button-default': 'var(--color-bg-button-default)',
      },
      borderRadius: { sm: '8px' },
      fontSize: { '3xl': '2rem', '6xl': '3.875rem' },
      margin: { 82: '5.125rem' },
      gap: { 92: '5.75rem' },
      inset: { 7: '7rem', 9: '9rem', 11: '11rem' },
    },
  },
  plugins: [
    ({ addUtilities }) => addUtilities({
      '.scrollbar-custom': {
        'scrollbar-width': 'auto',
        'scrollbar-color': 'var(--color-accent-color) var(--color-theme-main)',
        '&::-webkit-scrollbar': { width: '8px', height: '8px' },
        '&::-webkit-scrollbar-track': { background: 'var(--color-theme-main)' },
        '&::-webkit-scrollbar-thumb': { background: 'var(--color-accent-color)' },
      },
      '.scrollbar-thin': {
        'scrollbar-width': 'thin',
        'scrollbar-color': 'var(--color-accent-color) transparent',
        '&::-webkit-scrollbar': { width: '4px', height: '4px' },
        '&::-webkit-scrollbar-thumb': { background: 'var(--color-accent-color)' },
      },
      '.scrollbar-none': {
        'scrollbar-width': 'none',
        '&::-webkit-scrollbar': { display: 'none' },
      },
    }),
  ],
}