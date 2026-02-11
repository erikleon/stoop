// Strict HTML sanitizer shared by the app (event markdown), the mbox import
// script, and the email-ingest Worker. Email HTML is untrusted, so the allowlist
// is deliberately small and all scripting/style vectors are dropped.
import sanitizeHtmlLib from 'sanitize-html';

const ALLOWED_TAGS = [
	'p', 'br', 'hr', 'span', 'div', 'blockquote', 'pre', 'code',
	'strong', 'b', 'em', 'i', 'u', 's', 'sub', 'sup',
	'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
	'ul', 'ol', 'li',
	'a', 'img',
	'table', 'thead', 'tbody', 'tr', 'th', 'td'
];

/**
 * @param {string} dirty raw HTML
 * @returns {string} sanitized HTML safe to render with {@html}
 */
export function sanitizeHtml(dirty) {
	if (!dirty) return '';
	return sanitizeHtmlLib(dirty, {
		allowedTags: ALLOWED_TAGS,
		allowedAttributes: {
			a: ['href', 'name', 'title'],
			img: ['src', 'alt', 'title'],
			td: ['colspan', 'rowspan'],
			th: ['colspan', 'rowspan']
		},
		// Only safe URL schemes; blocks javascript:, data: (except images), etc.
		allowedSchemes: ['http', 'https', 'mailto'],
		allowedSchemesByTag: { img: ['http', 'https'] },
		allowProtocolRelative: false,
		// Drop style attributes/tags entirely (CSS-based exfiltration / clickjacking).
		allowedStyles: {},
		disallowedTagsMode: 'discard',
		// Harden links: external, no referrer leakage, no window.opener access.
		transformTags: {
			a: sanitizeHtmlLib.simpleTransform('a', {
				rel: 'noopener noreferrer nofollow',
				target: '_blank'
			})
		}
	});
}

/**
 * Convert HTML to a plain-text approximation (used to derive body_text when an
 * email has only an HTML part).
 * @param {string} html
 * @returns {string}
 */
export function htmlToText(html) {
	if (!html) return '';
	// Turn block boundaries into newlines before stripping tags.
	const withBreaks = html
		.replace(/<\s*br\s*\/?\s*>/gi, '\n')
		.replace(/<\/\s*(p|div|li|tr|h[1-6]|blockquote)\s*>/gi, '\n');
	return sanitizeHtmlLib(withBreaks, { allowedTags: [], allowedAttributes: {} })
		.replace(/&nbsp;/g, ' ')
		.replace(/[ \t]+\n/g, '\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim();
}
