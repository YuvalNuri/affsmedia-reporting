/**
 * The session token: a signed JWT stored in an httpOnly cookie.
 * It says who you are (admin, or which brand). It is signed with a server
 * secret, so editing it (for example changing the brand) breaks the signature.
 */
import { SignJWT, jwtVerify } from "jose";

/**
 * `pv` ("password version") is a stamp of the password the person logged in
 * with. If that password is changed, the stamp no longer matches and the
 * session stops working (see lib/dal.ts), so everyone using it is logged out.
 */
export type Session = ({ role: "admin" } | { role: "brand"; brandId: string }) & { pv?: string };

export const SESSION_COOKIE = "session";
export const SESSION_HOURS = 8;
const ISSUER = "affsmedia-reporting";

function key(secret: string | undefined): Uint8Array {
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET is missing or shorter than 32 characters");
  return new TextEncoder().encode(secret);
}

export async function signSession(s: Session, secret = process.env.SESSION_SECRET): Promise<string> {
  return new SignJWT({ role: s.role, ...(s.role === "brand" ? { brandId: s.brandId } : {}), ...(s.pv ? { pv: s.pv } : {}) })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(ISSUER)
    .setSubject(s.role === "admin" ? "admin" : s.brandId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(key(secret));
}

/** Returns the session, or null for anything missing, expired, unsigned or tampered with. */
export async function verifySession(token: string | undefined, secret = process.env.SESSION_SECRET): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ["HS256"], issuer: ISSUER });
    const pv = typeof payload.pv === "string" ? { pv: payload.pv } : {};
    if (payload.role === "admin" && payload.sub === "admin") return { role: "admin", ...pv };
    if (payload.role === "brand" && typeof payload.brandId === "string" && payload.sub === payload.brandId)
      return { role: "brand", brandId: payload.brandId, ...pv };
    return null;
  } catch {
    return null;
  }
}
