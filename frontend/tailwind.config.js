/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f5f8ff',
          100: '#ebf2ff',
          200: '#d6e4ff',
          300: '#b0cbff',
          400: '#85a8ff',
          500: '#5c7eff',
          600: '#3a54eb',
          700: '#2d3ecf',
          800: '#2734a8',
          900: '#242f85',
        },
      },
    },
  },
  plugins: [],
}
