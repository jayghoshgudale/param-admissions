/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'surface': '#f7f9fb',
        'surface-container-lowest': '#ffffff',
        'surface-container-low': '#f2f4f6',
        'surface-container': '#eceef0',
        'surface-container-high': '#e6e8ea',
        'surface-container-highest': '#e0e3e5',
        'background': '#f7f9fb',

        'on-surface': '#191c1e',
        'on-surface-variant': '#464555',
        'on-background': '#191c1e',

        'inverse-surface': '#2d3133',
        'inverse-on-surface': '#eff1f3',

        'primary': '#3525cd',
        'primary-container': '#4f46e5',
        'on-primary': '#ffffff',
        'on-primary-container': '#dad7ff',
        'primary-fixed': '#e2dfff',
        'primary-fixed-dim': '#c3c0ff',
        'on-primary-fixed': '#0f0069',
        'on-primary-fixed-variant': '#3323cc',
        'inverse-primary': '#c3c0ff',

        'secondary': '#545f73',
        'secondary-container': '#d5e0f8',
        'on-secondary': '#ffffff',
        'on-secondary-container': '#586377',
        'secondary-fixed': '#d8e3fb',
        'secondary-fixed-dim': '#bcc7de',
        'on-secondary-fixed': '#111c2d',
        'on-secondary-fixed-variant': '#3c475a',

        'tertiary': '#7e3000',
        'tertiary-container': '#a44100',
        'on-tertiary': '#ffffff',
        'on-tertiary-container': '#ffd2be',
        'tertiary-fixed': '#ffdbcc',
        'tertiary-fixed-dim': '#ffb695',
        'on-tertiary-fixed': '#351000',
        'on-tertiary-fixed-variant': '#7b2f00',

        'error': '#ba1a1a',
        'error-container': '#ffdad6',
        'on-error': '#ffffff',
        'on-error-container': '#93000a',

        'outline': '#777587',
        'outline-variant': '#c7c4d8',

        'surface-bright': '#f7f9fb',
        'surface-dim': '#d8dadc',
        'surface-variant': '#e0e3e5',
        'surface-tint': '#4d44e3'
      },
      borderRadius: {
        'DEFAULT': '0.25rem',
        'lg': '0.5rem',
        'xl': '0.75rem',
        'full': '9999px'
      },
      spacing: {
        'container-padding': '32px',
        'grid-gutter': '24px',
        'stack-gap': '16px',
        'sidebar-width': '260px',
        'table-cell-padding': '12px 16px'
      },
      fontFamily: {
        'label-caps': ['Inter', 'sans-serif'],
        'body-md': ['Inter', 'sans-serif'],
        'title-sm': ['Inter', 'sans-serif'],
        'display-lg': ['Inter', 'sans-serif'],
        'headline-md': ['Inter', 'sans-serif'],
        'body-sm': ['Inter', 'sans-serif'],
        'data-mono': ['JetBrains Mono', 'monospace']
      },
      fontSize: {
        'label-caps': ['12px', { lineHeight: '16px', letterSpacing: '0.05em', fontWeight: '600' }],
        'body-md': ['14px', { lineHeight: '20px', fontWeight: '400' }],
        'title-sm': ['16px', { lineHeight: '24px', fontWeight: '500' }],
        'display-lg': ['30px', { lineHeight: '36px', letterSpacing: '-0.02em', fontWeight: '600' }],
        'headline-md': ['20px', { lineHeight: '28px', letterSpacing: '-0.01em', fontWeight: '600' }],
        'body-sm': ['13px', { lineHeight: '18px', fontWeight: '400' }],
        'data-mono': ['13px', { lineHeight: '20px', fontWeight: '400' }]
      }
    },
  },
  plugins: [],
};
