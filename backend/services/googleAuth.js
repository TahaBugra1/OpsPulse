const { OAuth2Client } = require('google-auth-library');

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

async function verifyGoogleToken(idToken) {
  // Without an audience the library accepts tokens issued for any other app. The
  // user only sees a failed sign-in, so the reason goes to the log.
  if (!process.env.GOOGLE_CLIENT_ID) {
    console.error('Google girişi reddedildi: GOOGLE_CLIENT_ID tanımlı değil');
    throw new Error('GOOGLE_CLIENT_ID tanımlı değil');
  }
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
