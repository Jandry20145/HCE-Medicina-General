import { describe, expect, it } from 'vitest';
import { alertasSignos, autocompletarCedula, calcularEdad, calcularImc, cedulaValida, clasificarImc, digitoVerificador, estadoCedula, filtrarCitas, ordenarPacientes, refiereAlergia, signosParaApi } from './clinica';

describe('calcularEdad', () => {
  const hoy = new Date(2026, 10, 23); // 23 nov 2026
  it('cuenta años cumplidos, no el año de nacimiento', () => {
    expect(calcularEdad('1990-11-23', hoy)).toBe(36);
    expect(calcularEdad('1990-11-24', hoy)).toBe(35);
    expect(calcularEdad('1990-12-01', hoy)).toBe(35);
  });
  it('devuelve null sin fecha o con fecha futura', () => {
    expect(calcularEdad('', hoy)).toBeNull();
    expect(calcularEdad('2030-01-01', hoy)).toBeNull();
  });
});

describe('IMC', () => {
  it('calcula y clasifica según la OMS', () => {
    expect(calcularImc(70, 175)).toBe(22.9);
    expect(clasificarImc(22.9).etiqueta).toBe('Normal');
    expect(clasificarImc(17).etiqueta).toBe('Bajo peso');
    expect(clasificarImc(27).etiqueta).toBe('Sobrepeso');
    expect(clasificarImc(32).nivel).toBe('critico');
  });
  it('sin peso o talla no inventa un valor', () => {
    expect(calcularImc('', 170)).toBeNull();
    expect(calcularImc(70, 0)).toBeNull();
    expect(clasificarImc(null)).toBeNull();
  });
});

describe('alertasSignos', () => {
  it('no avisa con signos normales o vacíos', () => {
    expect(alertasSignos({ temperatura: '36.6', pulso: '72', presionArterial: '118/76', saturacionOxigeno: '98' })).toEqual([]);
    expect(alertasSignos({})).toEqual([]);
  });
  it('marca fiebre, taquicardia, desaturación y crisis hipertensiva', () => {
    const textos = alertasSignos({ temperatura: 39.8, pulso: 110, saturacionOxigeno: 88, presionArterial: '185/110' });
    expect(textos.map((a) => a.nivel)).toEqual(['critico', 'alerta', 'critico', 'critico']);
  });
});

describe('signosParaApi', () => {
  it('convierte vacíos en null en vez de 0 y usa los nombres de la API', () => {
    expect(signosParaApi({ pulso: '', temperatura: '37.2', pesoKg: '70', tallaCm: '', presionArterial: ' ' })).toEqual({
      presionArterial: null, pulso: null, temperatura: 37.2, frecuenciaRespiratoria: null,
      saturacionOxigeno: null, pesoKg: 70, tallaCm: null, grupoSanguineo: null,
    });
  });
});

describe('cedulaValida', () => {
  it('coincide con la validación del servidor', () => {
    expect(cedulaValida('1710034065')).toBe(true);
    expect(cedulaValida('0102030400')).toBe(true);
    expect(cedulaValida('1710034066')).toBe(false);
    expect(cedulaValida('2510034065')).toBe(false);
    expect(cedulaValida('12345')).toBe(false);
  });
});

describe('digitoVerificador', () => {
  it('calcula el décimo dígito', () => {
    expect(digitoVerificador('171003406')).toBe(5);
    expect(digitoVerificador('010203040')).toBe(0);
  });
  it('null si el inicio no es válido', () => {
    expect(digitoVerificador('251003406')).toBeNull();
    expect(digitoVerificador('017003406')).toBeNull();
    expect(digitoVerificador('1234')).toBeNull();
  });
});

describe('autocompletarCedula', () => {
  it('completa al escribir el noveno dígito', () => {
    expect(autocompletarCedula('171003406', '17100340')).toBe('1710034065');
  });
  it('no vuelve a completar al borrar', () => {
    expect(autocompletarCedula('171003406', '1710034065')).toBe('171003406');
  });
  it('al pegar 9 dígitos también completa; quita letras y corta en 10', () => {
    expect(autocompletarCedula('171-003-406', '')).toBe('1710034065');
    expect(autocompletarCedula('17100340659', '')).toBe('1710034065');
  });
  it('no completa si la provincia no existe', () => {
    expect(autocompletarCedula('251003406', '25100340')).toBe('251003406');
  });
});

describe('ordenarPacientes', () => {
  const ps = [
    { idPaciente: 1, numeroHistoriaClinica: 'HC-00010', nombresCompletos: 'Óscar', apellidosCompletos: 'Zambrano', cedulaIdentidad: '0102030400', fechaNacimiento: '1980-01-01', sexo: 'Masculino' },
    { idPaciente: 2, numeroHistoriaClinica: 'HC-00002', nombresCompletos: 'ana', apellidosCompletos: 'Álvarez', cedulaIdentidad: '1710034065', fechaNacimiento: '2000-05-05', sexo: 'Femenino' },
    { idPaciente: 3, numeroHistoriaClinica: 'HC-00009', nombresCompletos: 'Bruno', apellidosCompletos: 'Cevallos', cedulaIdentidad: '0912345678', fechaNacimiento: null, sexo: 'Masculino' },
  ];
  const ids = (l) => l.map((p) => p.idPaciente);
  it('apellido y nombre ignoran tildes y mayúsculas', () => {
    expect(ids(ordenarPacientes(ps, 'apellido'))).toEqual([2, 3, 1]);
    expect(ids(ordenarPacientes(ps, 'nombre'))).toEqual([2, 3, 1]);
    expect(ids(ordenarPacientes(ps, 'apellido', 'desc'))).toEqual([1, 3, 2]);
  });
  it('HC en orden numérico', () => {
    expect(ids(ordenarPacientes(ps, 'hc'))).toEqual([2, 3, 1]);
  });
  it('edad: más joven primero y sin fecha al final, también en descendente', () => {
    expect(ids(ordenarPacientes(ps, 'edad'))).toEqual([2, 1, 3]);
    expect(ids(ordenarPacientes(ps, 'edad', 'desc'))).toEqual([1, 2, 3]);
  });
  it('reciente primero y no modifica la lista original', () => {
    expect(ids(ordenarPacientes(ps, 'reciente'))).toEqual([3, 2, 1]);
    expect(ids(ps)).toEqual([1, 2, 3]);
  });
});

describe('filtrarCitas', () => {
  const citas = [
    { idCita: 1, fechaHora: '2026-12-05T10:00:00', estado: 'Programada', motivo: 'Control', paciente: { nombresCompletos: 'Zoila', apellidosCompletos: 'Álvarez', cedulaIdentidad: '0102030400' } },
    { idCita: 2, fechaHora: '2026-12-05T08:00:00', estado: 'Atendida', llegadaEn: '2026-12-05T07:55:00', motivo: 'Fiebre', paciente: { nombresCompletos: 'Bruno', apellidosCompletos: 'Zambrano', cedulaIdentidad: '1710034065' } },
    { idCita: 3, fechaHora: '2026-12-05T09:00:00', estado: 'EnEspera', llegadaEn: '2026-12-05T08:50:00', motivo: 'Dolor lumbar', paciente: { nombresCompletos: 'Ana', apellidosCompletos: 'Cevallos', cedulaIdentidad: '0912345678' } },
  ];
  const ids = (l) => l.map((c) => c.idCita);
  it('por defecto ordena por hora', () => {
    expect(ids(filtrarCitas(citas))).toEqual([2, 3, 1]);
    expect(ids(filtrarCitas(citas, { direccion: 'desc' }))).toEqual([1, 3, 2]);
  });
  it('ordena por estado del flujo, apellido, nombre y llegada (sin llegada al final)', () => {
    expect(ids(filtrarCitas(citas, { orden: 'estado' }))).toEqual([3, 1, 2]);
    expect(ids(filtrarCitas(citas, { orden: 'apellido' }))).toEqual([1, 3, 2]);
    expect(ids(filtrarCitas(citas, { orden: 'nombre' }))).toEqual([3, 2, 1]);
    expect(ids(filtrarCitas(citas, { orden: 'llegada' }))).toEqual([2, 3, 1]);
  });
  it('filtra por estados y por texto en nombre, cédula o motivo', () => {
    expect(ids(filtrarCitas(citas, { estados: ['EnEspera', 'Programada'] }))).toEqual([3, 1]);
    expect(ids(filtrarCitas(citas, { texto: 'lumbar' }))).toEqual([3]);
    expect(ids(filtrarCitas(citas, { texto: '1710' }))).toEqual([2]);
    expect(ids(filtrarCitas(citas, { texto: 'zambrano', estados: ['Programada'] }))).toEqual([]);
  });
});

describe('estadoCedula', () => {
  it('avisa en vivo', () => {
    expect(estadoCedula('')).toBeNull();
    expect(estadoCedula('25').nivel).toBe('error');
    expect(estadoCedula('017').nivel).toBe('error');
    expect(estadoCedula('1710').nivel).toBe('info');
    expect(estadoCedula('1710034065').nivel).toBe('ok');
    expect(estadoCedula('1710034066').texto).toContain('debería ser 5');
  });
});

describe('refiereAlergia', () => {
  it('no alarma cuando el paciente niega alergias', () => {
    for (const t of ['', null, 'Ninguna', 'ninguna conocida.', 'No refiere', 'Niega alergias']) expect(refiereAlergia(t)).toBe(false);
  });
  it('avisa ante cualquier otro texto, aunque empiece con una negación', () => {
    for (const t of ['Penicilina', 'Ninguna salvo penicilina', 'No recuerda, posible sulfa']) expect(refiereAlergia(t)).toBe(true);
  });
});
