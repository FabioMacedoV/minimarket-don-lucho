import { Injectable } from '@nestjs/common';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const COSTO = 16384;
const BLOQUE = 8;
const PARALELISMO = 1;
const LONGITUD_HASH = 64;

function derivar(
  clave: string,
  sal: Buffer,
  costo: number,
  longitud: number,
): Promise<Buffer> {
  return new Promise((resolver, rechazar) => {
    scrypt(
      clave,
      sal,
      longitud,
      { N: costo, r: BLOQUE, p: PARALELISMO },
      (error, llave) => (error ? rechazar(error) : resolver(llave)),
    );
  });
}

/** Guarda contraseñas con scrypt y sal aleatoria: `scrypt$costo$sal$hash`. */
@Injectable()
export class HasheadorClave {
  /**
   * @param clave Contraseña en texto plano.
   * @returns Hash con su sal y parámetros, listo para guardar.
   */
  async hashear(clave: string): Promise<string> {
    const sal = randomBytes(16);
    const hash = await derivar(clave, sal, COSTO, LONGITUD_HASH);
    return `scrypt$${COSTO}$${sal.toString('hex')}$${hash.toString('hex')}`;
  }

  /**
   * Compara en tiempo constante.
   * @param clave Contraseña ingresada.
   * @param almacenado Hash guardado en la base.
   * @returns `true` si coinciden.
   */
  async verificar(clave: string, almacenado: string): Promise<boolean> {
    const [algoritmo, costo, salHex, hashHex] = almacenado.split('$');
    if (algoritmo !== 'scrypt' || !costo || !salHex || !hashHex) {
      return false;
    }
    const esperado = Buffer.from(hashHex, 'hex');
    const obtenido = await derivar(
      clave,
      Buffer.from(salHex, 'hex'),
      Number(costo),
      esperado.length,
    );
    return timingSafeEqual(obtenido, esperado);
  }
}
