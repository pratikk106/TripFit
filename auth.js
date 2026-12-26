export async function authenticateUser(auth, credentials, register) {
  if (register && credentials.password.length < 8) {
    throw new RangeError('Use at least 8 characters for your password.');
  }
  return register ? auth.signUp(credentials) : auth.signInWithPassword(credentials);
}
