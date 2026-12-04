// JSON Web Tokens (RFC 7519) for API access. Access tokens are short-lived and
// carry the account's tokenVersion so that disabling an account or resetting a
// password revokes every outstanding token immediately (FR4).
import jwt from "jsonwebtoken";

const ISSUER = "saint-jean-results";
const AUDIENCE = "saint-jean-results-app";

export function signAccessToken(config, user, now) {
  return jwt.sign(
    {
      sub: user._id,
      role: user.role,
      tv: user.tokenVersion || 0,
      iat: Math.floor(now / 1000),
    },
    config.secret,
    {
      algorithm: "HS256",
      expiresIn: config.accessTokenMinutes * 60,
      issuer: ISSUER,
      audience: AUDIENCE,
    },
  );
}

export function verifyAccessToken(config, raw, now) {
  try {
    return jwt.verify(raw, config.secret, {
      algorithms: ["HS256"],
      issuer: ISSUER,
      audience: AUDIENCE,
      clockTimestamp: Math.floor(now / 1000),
    });
  } catch {
    return null;
  }
}
