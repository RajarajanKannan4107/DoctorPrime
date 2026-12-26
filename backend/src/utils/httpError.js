/**
 * Structured HTTP error for controlled error responses without leaking internals.
 */
export class AppError extends Error {
  constructor(status, message, code = undefined) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
  }
}
