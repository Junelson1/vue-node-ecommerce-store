import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { signToken } from '../middleware/auth.js';
import type { User } from '../types.js';
import { createUser, findUserByEmail } from '../db/users.js';
import { isConnectionError } from '../db/pool.js';

/**
 * Users live in PostgreSQL (users table in db/schema.sql).
 * Passwords are hashed with bcrypt; only the hash is stored.
 *
 * When no database is reachable (local dev without Postgres running),
 * the routes fall back to a process-local store so the API still works
 * end to end. A warning is logged the first time that happens.
 * Registration/login behaviour is identical either way.
 */
const memoryUsers: User[] = [];
let memoryNextId = 1;
let warnedAboutDb = false;

function warnDbUnavailable(err: unknown) {
  if (!warnedAboutDb) {
    warnedAboutDb = true;
    console.warn('[auth] database unavailable, using in-memory users:', (err as Error).message);
  }
}

function publicUser(user: User) {
  return { id: user.id, email: user.email, name: user.name, role: user.role };
}

async function findUser(email: string): Promise<User | null> {
  try {
    return await findUserByEmail(email);
  } catch (err) {
    if (isConnectionError(err)) {
      warnDbUnavailable(err);
      return memoryUsers.find((u) => u.email === email) ?? null;
    }
    throw err;
  }
}

async function registerUser(email: string, name: string, passwordHash: string): Promise<User> {
  try {
    return await createUser({ email, name, passwordHash });
  } catch (err) {
    if (isConnectionError(err)) {
      warnDbUnavailable(err);
      const user: User = {
        id: String(memoryNextId++),
        email,
        name,
        role: 'customer',
        passwordHash,
      };
      memoryUsers.push(user);
      return user;
    }
    throw err;
  }
}

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  const { email, name, password } = req.body as { email?: string; name?: string; password?: string };
  if (!email || !password || password.length < 8) {
    res.status(400).json({ error: 'Email and a password of at least 8 characters are required' });
    return;
  }
  try {
    if (await findUser(email)) {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await registerUser(email, name ?? '', passwordHash);
    res.status(201).json({ user: publicUser(user), token: signToken(user.id, user.role) });
  } catch (err) {
    // Unique-violation (email already exists) racing the check above.
    if ((err as { code?: string }).code === '23505') {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }
    console.error('[auth] register failed:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

authRouter.post('/login', async (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  try {
    const user = email ? await findUser(email) : null;
    if (!user || !password || !(await bcrypt.compare(password, user.passwordHash))) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }
    res.json({ user: publicUser(user), token: signToken(user.id, user.role) });
  } catch (err) {
    console.error('[auth] login failed:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});
