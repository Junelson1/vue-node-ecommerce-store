import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { signToken } from '../middleware/auth.js';
import type { User } from '../types.js';

/**
 * TODO : replace the in-memory user store with PostgreSQL
 * (users table in db/schema.sql). Passwords are still hashed with bcrypt.
 */
const users: User[] = [];
let nextId = 1;

function publicUser(user: User) {
  return { id: user.id, email: user.email, name: user.name, role: user.role };
}

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  const { email, name, password } = req.body as { email?: string; name?: string; password?: string };
  if (!email || !password || password.length < 8) {
    res.status(400).json({ error: 'Email and a password of at least 8 characters are required' });
    return;
  }
  if (users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'An account with this email already exists' });
    return;
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const user: User = { id: String(nextId++), email, name: name ?? '', role: 'customer', passwordHash };
  users.push(user);
  res.status(201).json({ user: publicUser(user), token: signToken(user.id, user.role) });
});

authRouter.post('/login', async (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  const user = users.find((u) => u.email === email);
  if (!user || !password || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }
  res.json({ user: publicUser(user), token: signToken(user.id, user.role) });
});
