/** An error whose message is shown to the visitor. In its own file so low-level code can use it without loading http.ts. */
export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string, public extra?: Record<string, unknown>) {
    super(message);
  }
}
