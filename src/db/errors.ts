/** The row does not exist for this person. Used for "not yours" too, so a response never tells the two apart. */
export class NotFoundError extends Error {
  readonly status = 404;
  constructor(what = "Not found") {
    super(what);
    this.name = "NotFoundError";
  }
}
