/** An email waiting to be looked at in Hộp thư: only who, what, a short extract and when (never the full message). */
export type GmailItem = {
  id: string;
  /** Gmail's own id of the message (live mode only): what "Mở trong Gmail" opens. */
  messageId?: string;
  from: string;
  subject: string;
  snippet: string;
  time: string;
};
