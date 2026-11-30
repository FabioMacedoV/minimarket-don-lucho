import { HasheadorClave } from './hasheador-clave.js';

describe('HasheadorClave', () => {
  const hasheador = new HasheadorClave();

  it('no guarda la contraseña en claro y usa Argon2id con los parámetros de OWASP', async () => {
    const hash = await hasheador.hashear('mi-clave-segura');
    expect(hash).not.toContain('mi-clave-segura');
    expect(hash.startsWith('$argon2id$v=19$m=19456,t=2,p=1$')).toBe(true);
  });

  it('verifica la contraseña correcta y rechaza una incorrecta', async () => {
    const hash = await hasheador.hashear('mi-clave-segura');
    expect(await hasheador.verificar('mi-clave-segura', hash)).toBe(true);
    expect(await hasheador.verificar('otra-clave', hash)).toBe(false);
  });

  it('usa una sal distinta cada vez: la misma contraseña da hashes distintos', async () => {
    const [uno, dos] = await Promise.all([
      hasheador.hashear('misma-clave'),
      hasheador.hashear('misma-clave'),
    ]);
    expect(uno).not.toBe(dos);
    expect(await hasheador.verificar('misma-clave', uno)).toBe(true);
    expect(await hasheador.verificar('misma-clave', dos)).toBe(true);
  });

  it.each([
    '',
    'texto-cualquiera',
    'scrypt$16384$zz',
    '$argon2id$v=19$m=19456,t=2,p=1$roto',
    '$2b$10$hashDeBcryptQueNoEsArgon',
  ])('un hash mal formado ("%s") nunca verifica', async (almacenado) => {
    expect(await hasheador.verificar('lo-que-sea', almacenado)).toBe(false);
  });
});
