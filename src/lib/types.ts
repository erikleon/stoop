export type Role = 'admin' | 'host' | 'user';
export type Status = 'pending' | 'approved' | 'suspended';

export interface User {
	id: number;
	google_sub: string | null;
	email: string;
	name: string | null;
	avatar_url: string | null;
	role: Role;
	status: Status;
	created_at: number;
	approved_by: number | null;
	approved_at: number | null;
}

const RANK: Record<Role, number> = { user: 1, host: 2, admin: 3 };

/** Role hierarchy: admin ⊇ host ⊇ user. */
export function hasRole(actual: Role, required: Role): boolean {
	return RANK[actual] >= RANK[required];
}
