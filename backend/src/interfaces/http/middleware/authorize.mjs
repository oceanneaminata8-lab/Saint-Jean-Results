// Authorisation middleware (RBAC, TRS Table 5). Applied after authenticate().
import { can } from "../../../domain/identity/roles.mjs";
import { forbidden } from "../../../shared/errors.mjs";

export const authorize = (permission) => (req, res, next) =>
  can(req.user?.role, permission) ? next() : next(forbidden());
