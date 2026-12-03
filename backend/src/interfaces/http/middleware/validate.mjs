// Request-shape validation applied to every request (NFR3): JSON objects only,
// and no MongoDB operator or dotted keys anywhere in the body or query.
import { HttpError } from "../../../shared/errors.mjs";
import { hasUnsafeKeys } from "../../../shared/validation.mjs";

export function validateRequest(req, res, next) {
  if (
    ["POST", "PATCH"].includes(req.method) &&
    (!req.is("application/json") ||
      !req.body ||
      typeof req.body !== "object" ||
      Array.isArray(req.body))
  )
    return next(new HttpError(415, "Send a JSON object with this request."));
  if (hasUnsafeKeys(req.body) || hasUnsafeKeys(req.query))
    return next(
      new HttpError(422, "The request contains invalid field names.", "VALIDATION_FAILED"),
    );
  for (const value of Object.values(req.query || {}))
    if (typeof value !== "string")
      return next(new HttpError(422, "Invalid query parameter.", "VALIDATION_FAILED"));
  next();
}
