// Cálculos clínicos de apoyo. Orientan al médico; no sustituyen su criterio.

/** Edad en años cumplidos a una fecha (por defecto hoy). Acepta 'AAAA-MM-DD'. */
export function calcularEdad(fechaNacimiento, hoy = new Date()) {
  if (!fechaNacimiento) return null;
  const [a, m, d] = String(fechaNacimiento).split('-').map(Number);
  if (!a || !m || !d) return null;
  let edad = hoy.getFullYear() - a;
  const mes = hoy.getMonth() + 1;
  if (mes < m || (mes === m && hoy.getDate() < d)) edad--;
  return edad >= 0 ? edad : null;
}

/** IMC (kg/m²) con un decimal, o null si faltan datos. */
export function calcularImc(pesoKg, tallaCm) {
  const p = Number(pesoKg);
  const t = Number(tallaCm) / 100;
  if (!p || !t || p <= 0 || t <= 0) return null;
  return Math.round((p / (t * t)) * 10) / 10;
}

/** Clasificación OMS del IMC en adultos. */
export function clasificarImc(imc) {
  if (imc == null) return null;
  if (imc < 18.5) return { etiqueta: 'Bajo peso', nivel: 'alerta' };
  if (imc < 25) return { etiqueta: 'Normal', nivel: 'normal' };
  if (imc < 30) return { etiqueta: 'Sobrepeso', nivel: 'alerta' };
  return { etiqueta: 'Obesidad', nivel: 'critico' };
}

/**
 * Avisos sobre signos vitales de un adulto. Umbrales generales de consulta externa;
 * devuelve una lista de { texto, nivel } donde nivel es 'alerta' o 'critico'.
 */
export function alertasSignos(s) {
  const avisos = [];
  const num = (v) => (v === '' || v == null ? null : Number(v));
  const temp = num(s.temperatura);
  const pulso = num(s.pulso);
  const fr = num(s.frecuenciaRespiratoria);
  const sat = num(s.saturacionOxigeno);

  if (temp != null) {
    if (temp >= 39.5) avisos.push({ texto: `Fiebre alta (${temp} °C)`, nivel: 'critico' });
    else if (temp >= 38) avisos.push({ texto: `Fiebre (${temp} °C)`, nivel: 'alerta' });
    else if (temp < 35) avisos.push({ texto: `Hipotermia (${temp} °C)`, nivel: 'critico' });
  }
  if (pulso != null) {
    if (pulso > 120 || pulso < 40) avisos.push({ texto: `Frecuencia cardiaca ${pulso} lpm`, nivel: 'critico' });
    else if (pulso > 100) avisos.push({ texto: `Taquicardia (${pulso} lpm)`, nivel: 'alerta' });
    else if (pulso < 50) avisos.push({ texto: `Bradicardia (${pulso} lpm)`, nivel: 'alerta' });
  }
  if (fr != null && (fr > 24 || fr < 10)) avisos.push({ texto: `Frecuencia respiratoria ${fr} rpm`, nivel: fr > 30 || fr < 8 ? 'critico' : 'alerta' });
  if (sat != null && sat < 94) avisos.push({ texto: `Saturación ${sat} %`, nivel: sat < 90 ? 'critico' : 'alerta' });

  const pa = /^(\d{2,3})\/(\d{2,3})$/.exec(String(s.presionArterial || '').trim());
  if (pa) {
    const [sis, dia] = [Number(pa[1]), Number(pa[2])];
    if (sis >= 180 || dia >= 120) avisos.push({ texto: `Crisis hipertensiva (${sis}/${dia})`, nivel: 'critico' });
    else if (sis >= 140 || dia >= 90) avisos.push({ texto: `Presión elevada (${sis}/${dia})`, nivel: 'alerta' });
    else if (sis < 90) avisos.push({ texto: `Hipotensión (${sis}/${dia})`, nivel: 'alerta' });
  }
  return avisos;
}

/** Signos del formulario → cuerpo de la API: vacíos a null (antes se guardaban como 0). */
export function signosParaApi(s) {
  const num = (v) => (v === '' || v == null ? null : Number(v));
  const txt = (v) => (v && String(v).trim() ? String(v).trim() : null);
  return {
    presionArterial: txt(s.presionArterial),
    pulso: num(s.pulso),
    temperatura: num(s.temperatura),
    frecuenciaRespiratoria: num(s.frecuenciaRespiratoria),
    saturacionOxigeno: num(s.saturacionOxigeno),
    pesoKg: num(s.pesoKg),
    tallaCm: num(s.tallaCm),
    grupoSanguineo: txt(s.grupoSanguineo),
  };
}

/** Cédula ecuatoriana de persona natural (módulo 10). Igual que CedulaEcuatoriana.java. */
export function cedulaValida(cedula) {
  if (!/^\d{10}$/.test(cedula || '')) return false;
  return digitoVerificador(cedula.slice(0, 9)) === Number(cedula[9]);
}

/** Problema con el inicio de una cédula (provincia o tercer dígito), o null si es correcto hasta ahí. */
function errorPrefijoCedula(digitos) {
  if (digitos.length >= 2) {
    const provincia = Number(digitos.slice(0, 2));
    if ((provincia < 1 || provincia > 24) && provincia !== 30) return `El código de provincia ${digitos.slice(0, 2)} no existe (01-24 o 30).`;
  }
  if (digitos.length >= 3 && Number(digitos[2]) >= 6) return 'El tercer dígito de una cédula de persona natural va de 0 a 5.';
  return null;
}

/** Dígito verificador (módulo 10) para los 9 primeros dígitos, o null si el inicio no es válido. */
export function digitoVerificador(nueve) {
  if (!/^\d{9}$/.test(nueve || '') || errorPrefijoCedula(nueve)) return null;
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    let d = Number(nueve[i]);
    if (i % 2 === 0) { d *= 2; if (d > 9) d -= 9; }
    suma += d;
  }
  return (10 - (suma % 10)) % 10;
}

/**
 * Normaliza lo escrito en el campo cédula: deja solo dígitos (máx. 10) y, cuando el usuario
 * acaba de escribir el noveno dígito, añade el verificador. Al borrar no se vuelve a completar.
 */
export function autocompletarCedula(nuevo, anterior = '') {
  const digitos = String(nuevo || '').replace(/\D/g, '').slice(0, 10);
  if (digitos.length === 9 && String(anterior).length < 9) {
    const dv = digitoVerificador(digitos);
    if (dv != null) return digitos + dv;
  }
  return digitos;
}

/** Aviso en vivo para el campo cédula: { nivel: 'ok' | 'error' | 'info', texto } o null si está vacío. */
export function estadoCedula(cedula) {
  const c = cedula || '';
  if (!c) return null;
  const error = errorPrefijoCedula(c);
  if (error) return { nivel: 'error', texto: error };
  if (c.length < 9) return { nivel: 'info', texto: `Faltan ${9 - c.length} dígito(s); el verificador se completa solo.` };
  if (c.length === 9) return { nivel: 'info', texto: 'Falta el dígito verificador.' };
  if (cedulaValida(c)) return { nivel: 'ok', texto: 'Cédula válida.' };
  return { nivel: 'error', texto: `Dígito verificador incorrecto: debería ser ${digitoVerificador(c.slice(0, 9))}.` };
}

/** Criterios para ordenar la lista de pacientes. */
export const ORDEN_PACIENTES = {
  apellido: { etiqueta: 'Apellidos (A-Z)', claves: ['apellidosCompletos', 'nombresCompletos'] },
  nombre: { etiqueta: 'Nombres (A-Z)', claves: ['nombresCompletos', 'apellidosCompletos'] },
  hc: { etiqueta: 'N.º de historia clínica', claves: ['numeroHistoriaClinica'] },
  cedula: { etiqueta: 'Cédula', claves: ['cedulaIdentidad'] },
  edad: { etiqueta: 'Edad', claves: ['edad'] },
  sexo: { etiqueta: 'Sexo', claves: ['sexo', 'apellidosCompletos'] },
  reciente: { etiqueta: 'Registro más reciente', claves: ['idPaciente'] },
};

const comparadorTexto = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

/**
 * Devuelve una copia ordenada de los pacientes. Texto en orden alfabético español (ignora tildes
 * y mayúsculas; "HC-00010" va después de "HC-00009"). Edad ascendente = más joven primero.
 * "reciente" ascendente = el último registrado primero. Los valores vacíos van siempre al final.
 */
export function ordenarPacientes(pacientes, criterio = 'apellido', direccion = 'asc') {
  const def = ORDEN_PACIENTES[criterio] || ORDEN_PACIENTES.apellido;
  const signo = direccion === 'desc' ? -1 : 1;
  const valor = (p, clave) => {
    if (clave === 'edad') return p.fechaNacimiento ? -Date.parse(p.fechaNacimiento) : null;
    if (clave === 'idPaciente') return p.idPaciente == null ? null : -p.idPaciente;
    const v = p[clave];
    return v == null || v === '' ? null : v;
  };
  return [...(pacientes || [])].sort((a, b) => {
    for (const clave of def.claves) {
      const va = valor(a, clave);
      const vb = valor(b, clave);
      if (va == null && vb == null) continue;
      if (va == null) return 1;
      if (vb == null) return -1;
      const r = typeof va === 'number' ? va - vb : comparadorTexto.compare(String(va), String(vb));
      if (r !== 0) return r * signo;
    }
    return 0;
  });
}

/** Estados de una cita en el orden del flujo de atención, con su nombre visible. */
export const ESTADOS_CITA = [
  { valor: 'EnEspera', etiqueta: 'En espera' },
  { valor: 'EnAtencion', etiqueta: 'En atención' },
  { valor: 'Confirmada', etiqueta: 'Confirmada' },
  { valor: 'Programada', etiqueta: 'Programada' },
  { valor: 'Atendida', etiqueta: 'Atendida' },
  { valor: 'NoAsistio', etiqueta: 'No asistió' },
  { valor: 'Cancelada', etiqueta: 'Cancelada' },
];

/** Criterios para ordenar la agenda del día. */
export const ORDEN_CITAS = {
  hora: 'Hora',
  estado: 'Estado (flujo de atención)',
  apellido: 'Apellidos del paciente',
  nombre: 'Nombres del paciente',
  llegada: 'Hora de llegada',
};

/**
 * Filtra las citas por texto (nombre, apellido, cédula, HC o motivo) y por estados
 * (lista vacía = todos), y las ordena. Las que no tienen el dato del criterio van al final;
 * a igualdad se desempata por hora.
 */
export function filtrarCitas(citas, { texto = '', estados = [], orden = 'hora', direccion = 'asc' } = {}) {
  const t = texto.trim().toLowerCase();
  const rango = Object.fromEntries(ESTADOS_CITA.map((e, i) => [e.valor, i]));
  const signo = direccion === 'desc' ? -1 : 1;
  const valor = (c, criterio) => {
    const p = c.paciente || {};
    switch (criterio) {
      case 'estado': return rango[c.estado] ?? ESTADOS_CITA.length;
      case 'apellido': return `${p.apellidosCompletos || ''} ${p.nombresCompletos || ''}`.trim() || null;
      case 'nombre': return `${p.nombresCompletos || ''} ${p.apellidosCompletos || ''}`.trim() || null;
      case 'llegada': return c.llegadaEn || null;
      default: return c.fechaHora || null;
    }
  };
  const comparar = (a, b, criterio) => {
    const va = valor(a, criterio);
    const vb = valor(b, criterio);
    if (va == null && vb == null) return 0;
    if (va == null) return 1;
    if (vb == null) return -1;
    return (typeof va === 'number' ? va - vb : comparadorTexto.compare(String(va), String(vb))) * signo;
  };
  return (citas || [])
    .filter((c) => !estados.length || estados.includes(c.estado))
    .filter((c) => {
      if (!t) return true;
      const p = c.paciente || {};
      return [p.nombresCompletos, p.apellidosCompletos, p.cedulaIdentidad, p.numeroHistoriaClinica, c.motivo]
        .some((v) => v && String(v).toLowerCase().includes(t));
    })
    .sort((a, b) => comparar(a, b, orden) || (orden === 'hora' ? 0 : comparar(a, b, 'hora') * signo));
}

/** Formulario de signos vitales vacío. */
export const SIGNOS_VACIOS = { presionArterial: '', pulso: '', frecuenciaRespiratoria: '', temperatura: '', saturacionOxigeno: '', pesoKg: '', tallaCm: '', grupoSanguineo: '' };

/**
 * ¿El texto de alergias del triaje describe una alergia? Solo descarta negaciones completas
 * ("Ninguna", "No refiere"); ante cualquier otro texto, avisa.
 */
export function refiereAlergia(texto) {
  const t = String(texto || '').trim().replace(/\.$/, '');
  return t !== '' && !/^(ningun[ao]( conocid[ao])?|no|no refiere( alergias)?|niega( alergias)?|sin alergias( conocidas)?|n\/a|-)$/i.test(t);
}
