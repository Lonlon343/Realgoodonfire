/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Tailwind v4 liest diese Datei nicht (kein @config); maßgeblich ist @theme in src/index.css.
        brand: '#FF6F61',
        'brand-strong': '#C8463B',
        'brand-deep': '#A83229',
        'brand-soft': '#FFF1EF',
        'brand-muted': '#FFD9D4',
        positive: '#10B981',
        'positive-strong': '#047857',
        realbg: '#FAFAFA',
      },
      borderRadius: {
        squircle: '1.5rem',
      },
    },
  },
  plugins: [],
}
