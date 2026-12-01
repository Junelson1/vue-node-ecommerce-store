import { query } from './pool.js';
import type { User } from '../types.js';

interface UserRow {
  id: string;
  email: string;
  name: string;
  role: string;
  password_hash: string;
}

function rowToUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role === 'admin' ? 'admin' : 'customer',
    passwordHash: row.password_hash,
  };
}

export async function findUserByEmail(email: string): Promise<User | null> {
  const { rows } = await query<UserRow>(
    'SELECT id, email, name, role, password_hash FROM users WHERE email = $1',
    [email],
  );
  return rows.length ? rowToUser(rows[0]) : null;
}

export async function createUser(input: {
  email: string;
  name: string;
  passwordHash: string;
}): Promise<User> {
  const { rows } = await query<UserRow>(
    `INSERT INTO users (email, name, password_hash, role)
     VALUES ($1, $2, $3, 'customer')
     RETURNING id, email, name, role, password_hash`,
    [input.email, input.name, input.passwordHash],
  );
  return rowToUser(rows[0]);
}
