// Uniform HTTP errors used by every module (see middleware/errors.mjs).
export class HttpError extends Error {
  constructor(status, message, code = "REQUEST_REJECTED") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function requireThat(condition, status, message, code) {
  if (!condition) throw new HttpError(status, message, code);
}

export const forbidden = (message = "Your role cannot perform this action.") =>
  new HttpError(403, message, "FORBIDDEN");
