/** @type {import('tailwindcss').Config} */
module.exports = {
  // NOTE: Update this to include the paths to all files that contain Nativewind classes.
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: '#4F46E5',
        success: '#10B981',
        warning: '#F59E0B',
        error: '#EF4444',
        ink: '#181A1F',
        muted: '#5C626E',
        surface: '#FFFFFF',
        canvas: '#FAF9F6',
      },
      fontFamily: {
        display: ['Outfit_700Bold'],
        'display-semibold': ['Outfit_600SemiBold'],
        body: ['Inter_500Medium'],
        'body-semibold': ['Inter_600SemiBold'],
        hindi: ['NotoSansDevanagari_500Medium'],
        'hindi-semibold': ['NotoSansDevanagari_600SemiBold'],
      },
    },
  },
  plugins: [],
};
