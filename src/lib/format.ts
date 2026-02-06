// Shared formatting helpers. Times are stored as unix seconds (UTC).

const DATE: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' };
const TIME: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };

export function fmtDate(unixSeconds: number): string {
	return new Date(unixSeconds * 1000).toLocaleDateString(undefined, DATE);
}

export function fmtDateTime(unixSeconds: number): string {
	const d = new Date(unixSeconds * 1000);
	return `${d.toLocaleDateString(undefined, DATE)}, ${d.toLocaleTimeString(undefined, TIME)}`;
}

/** Build a link to a thread (thread ids are Message-IDs containing <>@). */
export function threadHref(threadId: string, messageId?: number): string {
	return `/archive/${encodeURIComponent(threadId)}${messageId ? `#m${messageId}` : ''}`;
}

/** For <input type="datetime-local">: yyyy-MM-ddTHH:mm in local time. */
export function toLocalInput(unixSeconds: number): string {
	const d = new Date(unixSeconds * 1000);
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
