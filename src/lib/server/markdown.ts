import { marked } from 'marked';
import { sanitizeHtml } from '../../../shared/sanitize.js';

marked.setOptions({ gfm: true, breaks: true });

/** Render trusted-author markdown (events) to sanitized HTML. */
export function renderMarkdown(md: string): string {
	if (!md) return '';
	const html = marked.parse(md, { async: false }) as string;
	return sanitizeHtml(html);
}
