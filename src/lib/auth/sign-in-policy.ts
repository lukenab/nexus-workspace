/**
 * Who may sign in, one place, no framework: `canSignIn` is called by the `signIn` callback of Auth.js.
 *
 * Anybody whose Google address is verified. There is no invitation and no list to be on: a new person signs up by signing in.
 * (What the owner still decides per person, the Gmail trial and Spotify, is on the admin page; it does not decide who gets in.)
 */
/** The variables it reads: OWNER_EMAIL (process.env fits). */
export type SignInEnv = Record<string, string | undefined>;

const clean = (email: string | null | undefined) => email?.trim().toLowerCase() ?? "";

/** Is this the owner of the project (OWNER_EMAIL)? */
export const isOwnerEmail = (email: string | null | undefined, env: SignInEnv): boolean => {
  const owner = clean(env.OWNER_EMAIL);
  return owner !== "" && clean(email) === owner;
};

export const canSignIn = (input: { email: string | null | undefined; verified: boolean | null | undefined }): boolean => clean(input.email) !== "" && input.verified === true;
