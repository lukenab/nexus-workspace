/** The row does not exist for this person. Used for "not yours" too, so a response never tells the two apart. */
export class NotFoundError extends Error {
  readonly status = 404;
  constructor(what = "Not found") {
    super(what);
    this.name = "NotFoundError";
  }
}

/** The row was changed by somebody (or another tab) after the client read it. The route turns it into a 409. */
export class ConflictError extends Error {
  readonly status = 409;
  constructor(message = "Conflict") {
    super(message);
    this.name = "ConflictError";
  }
}

/** A value the data layer refuses (not a time zone, not an e-mail address…). The route turns it into a 422. */
export class InvalidError extends Error {
  readonly status = 422;
  constructor(readonly field: string, message = "Invalid value") {
    super(message);
    this.name = "InvalidError";
  }
}
