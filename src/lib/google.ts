import { registerPlugin } from '@capacitor/core';

/**
 * Selector de cuentas de Google de Android (GoogleLoginPlugin.java): no sale de la app. Google solo
 * entrega el token si el paquete y la huella SHA-1 del APK están registrados en su proyecto.
 */
interface GoogleLoginPlugin {
  signIn(options: { clientId: string; nonce: string }): Promise<{ idToken: string }>;
}
const GoogleLogin = registerPlugin<GoogleLoginPlugin>('GoogleLogin');

/** El mismo cliente web de EDH-Tournaments, público: para él se emite el token. */
const CLIENT_ID = '285661439202-bqvv8kpsma0qi53h87vsfu8c1hg623s2.apps.googleusercontent.com';

const hex = (bytes: Uint8Array) =>
  [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');

/** Token de Google para Supabase, o `null` si la persona cerró el selector. */
export async function chooseGoogleAccount() {
  // Google recibe el código cifrado y Supabase el original: así un token robado no sirve de nuevo.
  const nonce = hex(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce));
  try {
    const { idToken } = await GoogleLogin.signIn({
      clientId: CLIENT_ID,
      nonce: hex(new Uint8Array(digest)),
    });
    return { idToken, nonce };
  } catch (error) {
    if ((error as { code?: string }).code === 'CANCELLED') return null;
    throw error;
  }
}
