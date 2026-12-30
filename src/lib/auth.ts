import crypto from "crypto";
import { cookies } from "next/headers";
import { PublicUser, UserEntity } from "./domain";
import { mutateDB, newId, readDB } from "./db/store";
import { hashPassword, sha256, verifyPassword } from "./security";

const SESSION_COOKIE = "brieflens_session";
const SESSION_TTL_DAYS = 14;

export function sanitizeUser(user: UserEntity): PublicUser {
  const { passwordHash: _omit, ...pub } = user;
  return pub;
}

export async function createSession(userId: string): Promise<string> {
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = sha256(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_DAYS * 86400000);

  mutateDB((db) => {
    // Prune expired sessions
    db.sessions = db.sessions.filter(
      (s) => new Date(s.expiresAt).getTime() > Date.now()
    );
    db.sessions.push({
      id: newId("sess"),
      tokenHash,
      userId,
      expiresAt: expiresAt.toISOString(),
      createdAt: now.toISOString(),
    });
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return rawToken;
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE)?.value;
  if (rawToken) {
    const tokenHash = sha256(rawToken);
    mutateDB((db) => {
      db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
    });
  }
  cookieStore.delete(SESSION_COOKIE);
}

export async function getSessionUser(): Promise<UserEntity | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE)?.value;
  if (!rawToken) return null;

  const tokenHash = sha256(rawToken);
  const db = readDB();
  const session = db.sessions.find((s) => s.tokenHash === tokenHash);
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= Date.now()) return null;

  return db.users.find((u) => u.id === session.userId) || null;
}

export function authenticateUser(email: string, password: string): UserEntity | null {
  const db = readDB();
  const user = db.users.find(
    (u) => u.email.toLowerCase() === email.trim().toLowerCase()
  );
  if (!user) return null;
  if (!verifyPassword(password, user.passwordHash)) return null;
  return user;
}

export function registerUser(params: {
  name: string;
  email: string;
  password: string;
  currency?: string;
  hourlyRate?: number;
}): { user?: UserEntity; error?: string } {
  const email = params.email.trim().toLowerCase();
  return mutateDB((db) => {
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      return { error: "An account with this email already exists." };
    }
    const now = new Date().toISOString();
    const user: UserEntity = {
      id: newId("user"),
      email,
      name: params.name.trim(),
      passwordHash: hashPassword(params.password),
      currency: params.currency || "INR",
      hourlyRate: params.hourlyRate || 1200,
      hoursPerDay: 6,
      workDays: [1, 2, 3, 4, 5],
      availableFrom: now,
      createdAt: now,
      updatedAt: now,
    };
    db.users.push(user);
    return { user };
  });
}
