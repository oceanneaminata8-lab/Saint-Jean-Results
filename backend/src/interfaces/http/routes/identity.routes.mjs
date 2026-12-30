// Identity: /api/auth/*, /api/me, /api/users, /api/staff, /api/notifications.
// No DELETE route exists for accounts (FR4).
import { Router } from "express";
import { requestLang } from "../../../shared/i18n.mjs";
import { handle } from "../middleware/errors.mjs";
import { authenticate } from "../middleware/authenticate.mjs";
import { authorize } from "../middleware/authorize.mjs";
import * as auth from "../../../application/identity/auth.service.mjs";
import * as users from "../../../application/identity/users.service.mjs";

export function authRoutes(ctx) {
  const r = Router();
  r.post("/login", handle((req) => auth.login(ctx, req.body, req.ip)));
  r.post("/refresh", handle((req) => auth.refresh(ctx, req.body)));
  r.post("/logout", handle((req) => auth.logout(ctx, req.body)));
  r.post("/register", handle((req) => auth.startChallenge(ctx, req.body, "register", req.ip, requestLang(req))));
  r.post("/forgot-password", handle((req) => auth.startChallenge(ctx, req.body, "reset", req.ip, requestLang(req))));
  r.post("/invitation", handle((req) => auth.startChallenge(ctx, req.body, "invite", req.ip, requestLang(req))));
  r.post("/verify", handle((req) => auth.verifyCode(ctx, req.body, req.ip)));
  r.post("/activate", handle((req) => auth.activate(ctx, req.body, requestLang(req))));
  r.post("/change-password", authenticate(ctx), handle((req) => auth.changePassword(ctx, req.user, req.body)));
  return r;
}

export function userRoutes(ctx) {
  const r = Router();
  const admin = [authenticate(ctx), authorize("accounts:manage")];
  r.get("/me", authenticate(ctx), handle((req) => users.me(ctx, req.user)));
  r.patch("/me/profile-picture", authenticate(ctx), handle((req) => users.updateProfilePicture(ctx, req.user, req.body)));
  r.patch("/me/language", authenticate(ctx), handle((req) => users.updateLanguage(ctx, req.user, req.body)));
  r.post("/me/push-token", authenticate(ctx), handle((req) => users.setPushToken(ctx, req.user, req.body)));
  r.patch("/notifications/:id/read", authenticate(ctx), handle((req) => users.markNotificationRead(ctx, req.user, req.params.id)));
  r.get("/users", ...admin, handle((req) => users.listUsers(ctx, req.user, req.query)));
  // Active teachers (id, name) for course assignment by the Course Administrator.
  r.get("/teachers", authenticate(ctx), authorize("courses:manage"), handle(() => users.listTeachers(ctx)));
  r.patch("/users/:id/disable", ...admin, handle((req) => users.setAccountStatus(ctx, req.user, req.params.id, false)));
  r.patch("/users/:id/enable", ...admin, handle((req) => users.setAccountStatus(ctx, req.user, req.params.id, true)));
  r.patch("/users/:id/programs", ...admin, handle((req) => users.setManagedPrograms(ctx, req.user, req.params.id, req.body)));
  r.post("/staff/invite", ...admin, handle((req) => users.inviteStaff(ctx, req.user, req.body, requestLang(req))));
  return r;
}
