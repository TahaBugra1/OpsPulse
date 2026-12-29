const { OAuth2Client } = require('google-auth-library');

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

async function verifyGoogleToken(idToken) {
  const ticket = await client.verifyIdToken({
    idToken,
    audience: process.env.GOOGLE_CLIENT_ID,
  });
  const payload = ticket.getPayload();
  // The caller finds the account by this email, so the token has to prove that the
  // address belongs to this Google user.
  if (payload.email_verified !== true) {
    throw new Error('Google e-posta adresi doğrulanmamış');
  }
  return {
    email: payload.email,
    given_name: payload.given_name,
    family_name: payload.family_name,
    sub: payload.sub,
  };
}

module.exports = { verifyGoogleToken };
