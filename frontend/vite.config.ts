import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import { servirPdfjs } from './scripts/arquivos-do-pdfjs.js';

export default defineConfig({
	plugins: [servirPdfjs(), sveltekit()]
});
