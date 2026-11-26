/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        forest: '#0071e3',
        ink: '#1d1d1f',
        primary: {
          50: '#f0f7ff',
          100: '#e0effe',
          200: '#bae0fd',
          300: '#7cc8fb',
          400: '#36acf6',
          500: '#0071e3',
          600: '#0066cc',
          700: '#0052a3',
          800: '#004080',
          900: '#003060',
        },
        slate: {
          850: '#2c2c2e',
          900: '#1d1d1f',
          950: '#111113',
        }
      },
      fontFamily: {
        sans: ['"Inter"', '-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', 'system-ui', 'sans-serif'],
        display: ['"Inter"', '-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', 'system-ui', 'sans-serif'],
      }
    }
  },
  plugins: [],
}
