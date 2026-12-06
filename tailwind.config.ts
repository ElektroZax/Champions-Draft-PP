import type { Config } from 'tailwindcss';
export default { content: ['./app/**/*.{ts,tsx}'], theme: { extend: { colors: { ink:'#080e1b', panel:'#101a2b', line:'#24334a', cyan:'#38d9f5', blue:'#3978ff' }, boxShadow:{ glow:'0 0 30px rgba(56,217,245,.10)' } } }, plugins: [] } satisfies Config;
