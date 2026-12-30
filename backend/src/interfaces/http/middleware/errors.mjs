// Error responses: understandable, actionable messages (NFR1) without exposing
// internals (NFR4). 5xx details are only written to the server log.
import { isConnectionError } from "../../../infrastructure/database/connection.mjs";
import { requestLang, translate } from "../../../shared/i18n.mjs";
export function notFound(req, res) {
  res.status(404).json({
    error: { code: "NOT_FOUND", message: translate("Endpoint not found.", requestLang(req)) },
    requestId: req.requestId,
  });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  let status = error.status || (error.type === "entity.parse.failed" ? 400 : 500);
  let message = error.message;
  // Unique index violation: a concurrent request created the same record.
  if (error.code === 11000) {
    status = 409;
    message = "This record already exists or was changed by another request. Refresh and retry.";
  }
  // Server-side $jsonSchema rejection (NFR6).
  if (error.code === 121) {
    status = 422;
    message = "The data does not satisfy the academic record rules.";
  }
  // Database temporarily unreachable: the connection heals itself; ask the client to retry.
  if (isConnectionError(error)) {
    res.set("Retry-After", "5");
    return res.status(503).json({
      error: { code: "DATABASE_UNAVAILABLE", message: translate("The results database is reconnecting. Please retry in a few seconds.", requestLang(req)) },
      requestId: req.requestId,
    });
  }
  if (status >= 500) console.error(`[${req.requestId}] ${error.name}: ${error.message}`);
  res.status(status).json({
    error: {
      code: typeof error.code === "string" ? error.code : "REQUEST_FAILED",
      message: translate(status >= 500 ? "The request could not be completed. Please retry." : message, requestLang(req)),
    },
    requestId: req.requestId,
  });
}

// Wraps an async handler so its result is sent as JSON and errors reach errorHandler.
export const handle = (fn) => async (req, res, next) => {
  try {
    res.json(await fn(req, res));
  } catch (error) {
    next(error);
  }
};
