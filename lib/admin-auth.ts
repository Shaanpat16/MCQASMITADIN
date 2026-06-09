import "server-only"

import bcrypt from "bcryptjs"
import { jwtVerify, SignJWT } from "jose"
import { cookies } from "next/headers"

const SESSION_COOKIE = "admin_session"
const SESSION_DURATION_SECONDS = 60 * 60 * 12

function getSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET

  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("ADMIN_SESSION_SECRET is required in production.")
  }

  return new TextEncoder().encode(
    secret ?? "local-development-secret-change-before-production",
  )
}

export function getAdminEmail() {
  return process.env.ADMIN_EMAIL ?? "admin@example.com"
}

export async function verifyAdminCredentials(email: string, password: string) {
  if (email.trim().toLowerCase() !== getAdminEmail().toLowerCase()) {
    return false
  }

  const hash = process.env.ADMIN_PASSWORD_HASH
  if (hash) return bcrypt.compare(password, hash)

  return process.env.NODE_ENV !== "production" && password === "admin"
}

async function createSessionToken(email: string) {
  return new SignJWT({ email, role: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getSecret())
}

export async function setAdminSession(email: string) {
  const token = await createSessionToken(email)
  const cookieStore = await cookies()

  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  })
}

export async function clearAdminSession() {
  const cookieStore = await cookies()
  cookieStore.delete(SESSION_COOKIE)
}

export async function getAdminSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  if (!token) return null

  try {
    const { payload } = await jwtVerify(token, getSecret())
    if (payload.role !== "admin" || typeof payload.email !== "string") {
      return null
    }
    return { email: payload.email }
  } catch {
    return null
  }
}
