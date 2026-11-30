import { Injectable } from '@nestjs/common';
import argon2 from 'argon2';

/**
 * Parámetros de Argon2id: el mínimo recomendado por OWASP (19 MiB de memoria,
 * 2 iteraciones, 1 hilo). Quedan guardados dentro de cada hash, así que subirlos
 * en el futuro no invalida las contraseñas ya registradas.
 */
const OPCIONES_ARGON2 = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

/**
 * Guarda y comprueba contraseñas con Argon2id (sección 4 de la guía de codificación).
 * El hash incluye algoritmo, parámetros y sal aleatoria:
 * `$argon2id$v=19$m=19456,t=2,p=1$<sal>$<hash>`. La contraseña nunca se guarda.
 */
@Injectable()
export class HasheadorClave {
  /**
   * @param clave Contraseña en texto plano.
   * @returns Hash con su sal y parámetros, listo para guardar.
   */
  hashear(clave: string): Promise<string> {
    return argon2.hash(clave, OPCIONES_ARGON2);
  }

  /**
   * Compara en tiempo constante.
   * @param clave Contraseña ingresada.
   * @param almacenado Hash guardado en la base.
   * @returns `true` si coinciden; un hash mal formado cuenta como clave incorrecta.
   */
  async verificar(clave: string, almacenado: string): Promise<boolean> {
    if (!almacenado?.startsWith('$argon2')) {
      return false;
    }
    try {
      return await argon2.verify(almacenado, clave);
    } catch {
      return false;
    }
  }
}
