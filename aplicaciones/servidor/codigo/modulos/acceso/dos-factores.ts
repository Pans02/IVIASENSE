// Verificacion en dos pasos con TOTP (codigos de 6 digitos que cambian cada
// 30 s, compatibles con Google Authenticator, Authy, 1Password, etc.).
//
// El secreto se guarda en "usuarios.mfa_secreto". Solo se considera activo
// cuando "usuarios.mfa_activo" es true.

import QRCode from "qrcode";
import { generateSecret, generateURI, verifySync } from "otplib";

const EMISOR = "IVIASENSE";

export function crearSecreto(): string {
  return generateSecret();
}

export function uriOtpauth(correo: string, secreto: string): string {
  return generateURI({ issuer: EMISOR, label: correo, secret: secreto });
}

export function verificarCodigo(secreto: string, codigo: string): boolean {
  try {
    // Tolerancia de un paso hacia atras y hacia delante (desfase de reloj).
    const r = verifySync({
      secret: secreto,
      token: codigo.trim(),
      counterTolerance: [1, 1],
    });
    return r.valid === true;
  } catch {
    return false;
  }
}

export function qrDataUri(uri: string): Promise<string> {
  return QRCode.toDataURL(uri, { margin: 1, width: 220 });
}
