// Request-shape validation applied to every request (NFR3): JSON objects only,
// and no MongoDB operator or dotted keys anywhere in the body or query.
import { HttpError } from "../../../shared/errors.mjs";
import { hasUnsafeKeys } from "../../../shared/validation.mjs";

// The only non-JSON bodies (parsed and checked by their own routes): the official programme PDF
// and the proof attached to a student report (PDF, JPEG or PNG).
const PDF_UPLOAD = /^\/api\/programs\/[^/]+\/versions\/document$/;
const PROOF_UPLOAD = /^\/api\/enquiries\/[^/]+\/attachment$/;
const isPdfUpload = (req) => {
  if (req.method !== "POST") return false;
  const path = req.originalUrl.split("?")[0];
  return (req.is("application/pdf") && PDF_UPLOAD.test(path)) || (req.is(["application/pdf", "image/jpeg", "image/png"]) && PROOF_UPLOAD.test(path));
};

export function validateRequest(req, res, next) {
  if (
    ["POST", "PATCH"].includes(req.method) &&
    !isPdfUpload(req) &&
    (!req.is("application/json") ||
      !req.body ||
      typeof req.body !== "object" ||
      Array.isArray(req.body))
  )
    return next(new HttpError(415, "Send a JSON object with this request."));
  if ((!isPdfUpload(req) && hasUnsafeKeys(req.body)) || hasUnsafeKeys(req.query))
    return next(
      new HttpError(422, "The request contains invalid field names.", "VALIDATION_FAILED"),
    );
  for (const value of Object.values(req.query || {}))
    if (typeof value !== "string")
      return next(new HttpError(422, "Invalid query parameter.", "VALIDATION_FAILED"));
  next();
}
