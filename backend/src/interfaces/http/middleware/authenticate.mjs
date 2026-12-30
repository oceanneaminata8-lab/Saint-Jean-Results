// Authentication (FR1, FR4, NFR3): verifies the Bearer JWT, then loads the
// account so that a disabled account or revoked token is rejected immediately.
import { HttpError } from "../../../shared/errors.mjs";
import { verifyAccessToken } from "../../../infrastructure/security/jwt.mjs";
import { canSignIn } from "../../../domain/identity/account.mjs";

export function authenticate(ctx) {
  return async (req, res, next) => {
    try {
      const header = req.headers.authorization || "";
      const raw = header.startsWith("Bearer ") ? header.slice(7) : "";
      const claims = raw && verifyAccessToken(ctx.config, raw, ctx.clock());
      const user = claims && (await ctx.repos.users.findById(String(claims.sub)));
      if (!canSignIn(user) || (user.tokenVersion || 0) !== claims.tv || user.role !== claims.role)
        throw new HttpError(401, "Please sign in again.", "UNAUTHENTICATED");
      // An account holding several staff roles acts as one of them per request; any other value is ignored.
      const acting = req.headers["x-acting-role"];
      req.user = acting && acting !== user.role && (user.roles ?? []).includes(acting) ? { ...user, role: acting, homeRole: user.role } : user;
      next();
    } catch (error) {
      next(error);
    }
  };
}
