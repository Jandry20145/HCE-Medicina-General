// Servidor de la demostración pública: responde las mismas rutas que el backend, pero dentro del
// navegador y con pacientes ficticios. Solo entra en la compilación con npm run build:demo; la
// instalación real nunca lo incluye. Los cambios viven en sessionStorage: cada visita es independiente.
import { digitoVerificador } from '../utils/clinica';
import semilla from './semilla.json';
import urlCie10 from './cie10.txt?url';

const CLAVE = 'softmed.demo.v1';
const INACTIVAS = ['Cancelada', 'NoAsistio', 'Atendida'];
// Misma lista que ConsultaService.FISCALIZADOS.
const FISCALIZADOS = /\b(morfina|fentanilo|metadona|oxicodona|hidromorfona|petidina|buprenorfina|codeina|diazepam|clonazepam|alprazolam|lorazepam|midazolam|bromazepam|fenobarbital|metilfenidato|ketamina|zolpidem)\b/;

const dos = (n) => String(n).padStart(2, '0');
/** Fecha y hora local sin zona, como las entrega el backend. */
const local = (d) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`;
const ahora = () => local(new Date());
const texto = (v) => (v == null || !String(v).trim() ? null : String(v).trim());

class ErrorDemo extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const falla = (status, mensaje) => { throw new ErrorDemo(status, mensaje); };

/** Estado inicial con fechas relativas a hoy, para que la agenda y la cola siempre estén vivas. */
function crearEstado(hoy = new Date()) {
  const inicioDia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const haceMinutos = (m) => new Date(Math.max(inicioDia.getTime(), hoy.getTime() - m * 60000));
  const enDia = (dias, h, m) => new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + dias, h, m);

  const s = {
    usuario: null,
    siguiente: 1000,
    usuarios: [
      { idUsuario: 1, username: 'medico', nombresCompletos: 'Dra. Carolina Andrade Vega', rol: 'Medico', registroProfesional: 'DEMO-0001', estado: true },
      { idUsuario: 2, username: 'enfermeria', nombresCompletos: 'Lcda. Paola Mendieta Rojas', rol: 'Enfermeria', registroProfesional: 'DEMO-0002', estado: true },
      { idUsuario: 3, username: 'admin', nombresCompletos: 'Andrés Molina', rol: 'Admin', registroProfesional: null, estado: true },
    ],
    configuracion: {
      id: 1, nombreEstablecimiento: 'Consultorio SoftMed (demostración)', direccion: 'Cuenca, Ecuador', telefono: null,
      horaApertura: '08:00:00', horaCierre: '17:00:00', duracionCitaMin: 20,
      pieDocumentos: 'Documento de demostración con datos ficticios. Sin validez clínica ni legal.',
    },
    pacientes: semilla.pacientes.map((p) => ({ ...p })),
    antecedentes: semilla.antecedentes.map((a, i) => ({ idAntecedente: i + 1, ...a })),
    consultas: [], citas: [], procedimientos: [], auditoria: [],
  };

  semilla.consultas.forEach(({ controlDias, ...c }, i) => {
    const firmada = c.estadoConsulta === 'Firmada';
    // Las notas firmadas se reparten en los últimos días (dos de hoy); la cola del médico es de hoy.
    const fecha = !firmada ? haceMinutos(12 + (semilla.consultas.length - i) * 9)
      : i < 2 ? haceMinutos(150 + i * 25) : enDia(-Math.ceil(i / 2), 8 + (i % 8), (i * 20) % 60);
    const control = controlDias ? new Date(fecha.getTime() + controlDias * 864e5) : null;
    const id = i + 1;
    s.consultas.push({
      ...c, idConsulta: id, fechaHoraAtencion: local(fecha),
      idMedico: c.estadoConsulta === 'Triaje' ? null : 1, idEnfermero: 2,
      firmadaEn: firmada ? local(new Date(fecha.getTime() + 15 * 60000)) : null,
      proximoControl: control ? local(control).slice(0, 10) : null,
      ordenes: c.ordenes.map((o, j) => ({ ...o, idOrden: id * 10 + j, resultadoEn: o.resultado ? local(haceMinutos(40)) : null })),
      certificados: [], adendas: [],
    });
    s.citas.push({
      idCita: id, idPaciente: c.idPaciente, idConsulta: id, motivo: c.motivoConsulta, duracionMin: 20,
      estado: firmada ? 'Atendida' : 'EnAtencion', fechaHora: local(fecha), llegadaEn: local(fecha),
    });
  });
  [
    [3, 'EnEspera', haceMinutos(9), 'Resultados de urocultivo'], [7, 'EnEspera', haceMinutos(4), 'Control de gastritis'],
    [8, 'Confirmada', enDia(0, 15, 0), 'Control de colesterol'], [12, 'Programada', enDia(0, 15, 40), 'Resultado de PSA'],
    [5, 'Programada', enDia(0, 16, 20), 'Control de diabetes'], [13, 'Confirmada', enDia(1, 9, 0), 'Control de anemia'],
    [4, 'Programada', enDia(1, 9, 40), 'Control de lumbalgia'],
  ].forEach(([idPaciente, estado, fecha, motivo], i) => s.citas.push({
    idCita: 100 + i, idPaciente, idConsulta: null, motivo, duracionMin: 20, estado, fechaHora: local(fecha),
    llegadaEn: estado === 'EnEspera' ? local(fecha) : null,
  }));
  s.procedimientos.push({
    idProcedimiento: 1, idPaciente: 14, tipo: 'Curacion', realizadoPor: 'enfermeria', fecha: local(enDia(-3, 10, 15)),
    descripcion: 'Curación de herida en palma izquierda con solución salina, por indicación médica.',
  });
  s.auditoria.push(
    { id: 1, fecha: local(enDia(-1, 7, 52)), usuario: 'enfermeria', accion: 'LOGIN_FALLIDO', detalle: null, ip: 'demostración' },
    { id: 2, fecha: local(enDia(-1, 7, 53)), usuario: 'enfermeria', accion: 'LOGIN', detalle: null, ip: 'demostración' },
  );
  return s;
}

let estado;
function abrir() {
  if (estado) return estado;
  try { estado = JSON.parse(sessionStorage.getItem(CLAVE)); } catch { /* sin almacenamiento o dato dañado: se empieza de cero */ }
  estado ??= crearEstado();
  // Enlace directo a un rol: /?rol=medico, /?rol=enfermeria o /?rol=admin.
  const rol = new URLSearchParams(globalThis.location?.search).get('rol');
  const elegido = estado.usuarios.find((u) => u.username === rol && u.estado);
  if (elegido) estado.usuario = elegido.idUsuario;
  return estado;
}
const guardar = () => { try { sessionStorage.setItem(CLAVE, JSON.stringify(estado)); } catch { /* sin almacenamiento: queda en memoria */ } };

let cie10;
function catalogo() {
  cie10 ??= fetch(urlCie10)
    .then((r) => (r.ok ? r.text() : falla(503, 'No se pudo cargar el catálogo CIE-10.')))
    .then((t) => t.trim().split('\n').map((linea) => {
      const [id, codigoCie, nombreEnfermedad] = linea.trimEnd().split('\t');
      return { idCie10: Number(id), codigoCie, nombreEnfermedad };
    }))
    .catch((e) => { cie10 = undefined; throw e; });
  return cie10;
}

// ---------- Vistas: arman la misma forma que devuelve la API ----------
const paciente = (s, id) => s.pacientes.find((p) => p.idPaciente === Number(id)) ?? falla(404, 'Paciente no encontrado');
const usuarioPorId = (s, id) => s.usuarios.find((u) => u.idUsuario === id) ?? null;
const historia = (s, id) => ({
  idHistoriaClinica: Number(id), estadoExpediente: 'Activo', paciente: paciente(s, id),
  fechaApertura: s.consultas.find((c) => c.idPaciente === Number(id))?.fechaHoraAtencion ?? ahora(),
});
const buscarConsulta = (s, id) => s.consultas.find((c) => c.idConsulta === Number(id)) ?? falla(404, 'Consulta no encontrada');
const buscarCita = (s, id) => s.citas.find((c) => c.idCita === Number(id)) ?? falla(404, 'Cita no encontrada');
const buscarOrden = (s, id) => s.consultas.filter((c) => c.estadoConsulta === 'Firmada').flatMap((c) => c.ordenes)
  .find((o) => o.idOrden === Number(id)) ?? falla(404, 'Orden no encontrada');
const DETALLE = ['signosVitales', 'examenFisico', 'diagnosticos', 'tratamientos', 'ordenes', 'certificados', 'adendas'];
const verConsulta = (s, c) => ({
  ...Object.fromEntries(Object.entries(c).filter(([k]) => !DETALLE.includes(k))),
  medico: usuarioPorId(s, c.idMedico), historiaClinica: historia(s, c.idPaciente),
});
const verDetalle = (s, c) => ({
  consulta: verConsulta(s, c), paciente: paciente(s, c.idPaciente),
  signosVitales: c.signosVitales ? { ...c.signosVitales, enfermero: usuarioPorId(s, c.idEnfermero) } : undefined,
  examenFisico: c.examenFisico.map((x, i) => ({ idExamen: i, ...x })),
  diagnosticos: c.diagnosticos.map((x, i) => ({ idDiagnostic: i, ...x })),
  tratamientos: c.tratamientos.map((x, i) => ({ idTratamiento: i, ...x })),
  ordenes: c.ordenes, certificados: c.certificados, adendas: c.adendas,
});
const verCita = (s, c) => ({ ...c, paciente: paciente(s, c.idPaciente) });
const por = (clave) => (a, b) => a[clave].localeCompare(b[clave]);

// ---------- Reglas (las del backend) ----------
function validarHorario(s, inicio, minutos, ignorar) {
  const { horaApertura, horaCierre } = s.configuracion;
  const desde = new Date(inicio);
  const fin = new Date(desde.getTime() + minutos * 60000);
  const reloj = (d) => local(d).slice(11);
  if (desde.getTime() < Date.now() - 5 * 60000) falla(400, 'La fecha y hora ya pasaron');
  if (reloj(desde) < horaApertura || reloj(fin) > horaCierre || local(fin).slice(0, 10) !== inicio.slice(0, 10)) {
    falla(400, `Fuera del horario de atención (${horaApertura.slice(0, 5)} a ${horaCierre.slice(0, 5)})`);
  }
  const choca = s.citas.some((c) => {
    const otra = new Date(c.fechaHora);
    return c.idCita !== ignorar && !INACTIVAS.includes(c.estado) && desde < new Date(otra.getTime() + c.duracionMin * 60000) && otra < fin;
  });
  if (choca) falla(409, 'Ya hay una cita en ese horario');
}

const CAMPOS_PACIENTE = ['nombresCompletos', 'apellidosCompletos', 'fechaNacimiento', 'sexo', 'estadoCivil', 'ocupacion', 'direccion', 'telefono', 'correoElectronico', 'seguroSalud'];
function datosPaciente(s, b, id) {
  const cedula = String(b.cedulaIdentidad || '').trim();
  const previa = id && paciente(s, id).cedulaIdentidad;
  if (cedula !== previa && (cedula.length !== 10 || digitoVerificador(cedula.slice(0, 9)) !== Number(cedula[9]))) falla(400, 'La cédula ingresada no es válida.');
  if (s.pacientes.some((p) => p.cedulaIdentidad === cedula && p.idPaciente !== Number(id))) falla(400, 'Ya existe un paciente con esta cédula de identidad.');
  return { cedulaIdentidad: cedula, ...Object.fromEntries(CAMPOS_PACIENTE.map((k) => [k, texto(b[k])])) };
}

const OBLIGATORIOS_RECETA = {
  nombreMedicamento: 'el principio activo (DCI)', formaFarmaceutica: 'la forma farmacéutica', concentracion: 'la concentración',
  dosis: 'la dosis', via: 'la vía', frecuencia: 'la frecuencia', duracion: 'la duración', cantidad: 'la cantidad',
};
const sinTildes = (v) => v.normalize('NFD').replace(/\p{M}/gu, '');

function validarReceta(t) {
  for (const [k, nombre] of Object.entries(OBLIGATORIOS_RECETA)) if (!texto(t[k])) falla(400, `Indique ${nombre}`);
  if (!/^\d{1,4}$/.test(String(t.cantidad).trim())) falla(400, 'La cantidad es un número entero');
  if (FISCALIZADOS.test(sinTildes(t.nombreMedicamento).toLowerCase())) {
    falla(400, `${t.nombreMedicamento.trim()} requiere receta especial de medicamentos sujetos a fiscalización, que este sistema no emite. Use el recetario especial.`);
  }
  return { ...t, indicacionesDosis: texto(t.indicacionesDosis) ?? `${t.dosis} vía ${t.via.toLowerCase()} ${t.frecuencia.toLowerCase()} por ${t.duracion}` };
}

async function escribirNota(s, c, b) {
  if (!texto(b.motivoConsulta)) falla(400, 'El motivo de consulta es obligatorio');
  if (b.ordenes.some((o) => !texto(o.descripcion))) falla(400, 'Describa la orden');
  const tratamientos = b.tratamientos.map(validarReceta);
  const cie = b.diagnosticos.length ? await catalogo() : [];
  const diagnosticos = b.diagnosticos.map(({ idCie10, ...d }) => ({
    ...d, catalogoCie10: cie.find((x) => x.idCie10 === idCie10) ?? falla(400, 'El diagnóstico CIE-10 seleccionado no existe'),
  }));
  Object.assign(c, {
    ...Object.fromEntries(['motivoConsulta', 'enfermedadActual', 'revisionSistemas', 'evolucion', 'recomendaciones', 'proximoControl'].map((k) => [k, texto(b[k])])),
    examenFisico: b.examenFisico, diagnosticos, tratamientos,
    ordenes: b.ordenes.map((o) => ({ ...o, idOrden: s.siguiente++, estado: 'Solicitada', resultado: null, resultadoEn: null })),
    idMedico: s.usuario, estadoConsulta: 'Borrador',
  });
  if (!c.signosVitales && b.signosVitales) { c.signosVitales = b.signosVitales; c.idEnfermero = s.usuario; }
}
const consultaVacia = (s, idPaciente) => ({
  idConsulta: s.siguiente++, idPaciente: paciente(s, idPaciente).idPaciente, fechaHoraAtencion: ahora(), firmadaEn: null,
  idMedico: null, idEnfermero: null, signosVitales: null,
  examenFisico: [], diagnosticos: [], tratamientos: [], ordenes: [], certificados: [], adendas: [],
});
const exigirFirmada = (c, mensaje) => { if (c.estadoConsulta !== 'Firmada') falla(409, mensaje); };
const exigirAbierta = (c) => { if (c.estadoConsulta === 'Firmada') falla(409, 'La consulta está firmada y no se puede modificar. Añada una adenda.'); };

// ---------- Documentos imprimibles ----------
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fechaLarga = (v) => new Date(v).toLocaleDateString('es-EC', { day: '2-digit', month: 'long', year: 'numeric' });
const ESTILO_DOCUMENTO = `body{font:15px/1.55 system-ui,sans-serif;color:#172b42;max-width:46rem;margin:2.5rem auto;padding:0 1.25rem}
h1{font-size:1.5rem;color:#173b63;margin:1.5rem 0 .25rem}h2{font-size:1rem;color:#173b63;margin:1.5rem 0 .25rem}
header{border-bottom:2px solid #173b63;padding-bottom:.75rem}header b{color:#173b63}li{margin:.5rem 0}.firma{margin-top:4rem}
footer{margin-top:3rem;border-top:1px solid #cfd8e3;padding-top:.75rem;color:#5f6f86;font-size:.85rem}`;

function documento(s, titulo, p, cuerpo, medico) {
  const conf = s.configuracion;
  const firma = medico ? `<p class="firma">${esc(medico.nombresCompletos)}<br>Registro profesional ${esc(medico.registroProfesional)}</p>` : '';
  const html = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(titulo)}</title>
<style>${ESTILO_DOCUMENTO}</style><header><b>${esc(conf.nombreEstablecimiento)}</b><br>${esc(conf.direccion)}</header><h1>${esc(titulo)}</h1>
<p>${esc(p.nombresCompletos)} ${esc(p.apellidosCompletos)}<br>Historia clínica ${esc(p.numeroHistoriaClinica)}, cédula ${esc(p.cedulaIdentidad)}</p>
${cuerpo}${firma}<footer>${esc(conf.pieDocumentos)}</footer></html>`;
  return new Response(new Blob([html], { type: 'text/html;charset=utf-8' }));
}
const bloque = (titulo, valor) => (valor ? `<h2>${esc(titulo)}</h2><p>${esc(valor)}</p>` : '');
const listaDx = (c) => c.diagnosticos.map((d) => `${d.catalogoCie10.codigoCie} ${d.catalogoCie10.nombreEnfermedad.toLowerCase()}`).join('; ');
const receta = (c) => (c.tratamientos.length ? `<ol>${c.tratamientos.map((t) => `<li><b>${esc(t.nombreMedicamento)}</b> ${esc(t.formaFarmaceutica)} ${esc(t.concentracion)}, cantidad ${esc(t.cantidad)}
<br>${esc(t.dosis)}, vía ${esc(t.via.toLowerCase())}, ${esc(t.frecuencia.toLowerCase())}, por ${esc(t.duracion)}. ${esc(t.indicacionesDosis)}</li>`).join('')}</ol>` : '');

// ---------- Rutas: [método, ruta, (estado, ids, cuerpo, registrar, consulta) => respuesta] ----------
const RUTAS = [
  ['GET', '/auth/me', (s) => usuarioPorId(s, s.usuario) ?? falla(401, 'Sin sesión')],
  ['POST', '/auth/login', (s, _, b, log) => {
    const u = s.usuarios.find((x) => x.username === b.username && x.estado) ?? falla(401, 'Ese rol no está disponible en la demostración.');
    s.usuario = u.idUsuario;
    log('LOGIN');
    return u;
  }],
  ['POST', '/auth/logout', (s, _, b, log) => { log('LOGOUT'); s.usuario = null; return null; }],
  ['POST', '/auth/password', () => falla(400, 'En la demostración no hay contraseñas que cambiar.')],

  ['GET', '/estadisticas', (s) => {
    const hoy = ahora().slice(0, 10);
    const semana = local(new Date(Date.now() - 6 * 864e5)).slice(0, 10);
    const n = (lista, f) => lista.filter(f).length;
    const deHoy = (c) => c.fechaHora.startsWith(hoy);
    return {
      pacientes: s.pacientes.length, usuariosActivos: n(s.usuarios, (u) => u.estado),
      consultasHoy: n(s.consultas, (c) => c.fechaHoraAtencion.startsWith(hoy)), consultasSemana: n(s.consultas, (c) => c.fechaHoraAtencion >= semana),
      citasHoy: n(s.citas, deHoy), enEspera: n(s.citas, (c) => deHoy(c) && c.estado === 'EnEspera'),
      porAtender: n(s.consultas, (c) => c.estadoConsulta === 'Triaje'), borradores: n(s.consultas, (c) => c.estadoConsulta === 'Borrador'),
    };
  }],

  ['GET', '/pacientes', (s) => s.pacientes],
  ['GET', '/pacientes/:id', (s, [id]) => paciente(s, id)],
  ['POST', '/pacientes', (s, _, b, log) => {
    const id = Math.max(...s.pacientes.map((p) => p.idPaciente)) + 1;
    const p = { idPaciente: id, numeroHistoriaClinica: `HC-${String(id).padStart(5, '0')}`, ...datosPaciente(s, b) };
    s.pacientes.push(p);
    log('PACIENTE_CREADO', `id=${id}`);
    return p;
  }],
  ['PUT', '/pacientes/:id', (s, [id], b, log) => {
    const p = Object.assign(paciente(s, id), datosPaciente(s, b, id));
    log('PACIENTE_ACTUALIZADO', `id=${id}`);
    return p;
  }],
  ['GET', '/historia-clinica/paciente/:id', (s, [id], b, log) => {
    const suyos = (lista, fecha) => lista.filter((x) => x.idPaciente === Number(id)).sort(por(fecha)).reverse();
    const r = {
      paciente: paciente(s, id), historia_clinica: historia(s, id),
      consultas: suyos(s.consultas, 'fechaHoraAtencion').map((c) => verConsulta(s, c)),
      procedimientos: suyos(s.procedimientos, 'fecha'),
      citas: suyos(s.citas, 'fechaHora').map((c) => verCita(s, c)),
    };
    log('HCE_CONSULTADA', `paciente=${id}`);
    return r;
  }],
  ['GET', '/antecedentes/paciente/:id', (s, [id]) => s.antecedentes.filter((a) => a.idPaciente === Number(id))],
  ['POST', '/antecedentes', (s, _, b, log) => {
    const a = { ...b, idAntecedente: s.siguiente++, idPaciente: paciente(s, b.idPaciente).idPaciente };
    s.antecedentes.push(a);
    log('ANTECEDENTE_CREADO', `paciente=${a.idPaciente}`);
    return a;
  }],
  ['POST', '/procedimientos', (s, _, b, log) => {
    const x = { ...b, idProcedimiento: s.siguiente++, idPaciente: paciente(s, b.idPaciente).idPaciente, realizadoPor: usuarioPorId(s, s.usuario).username, fecha: ahora() };
    s.procedimientos.push(x);
    log('PROCEDIMIENTO_REGISTRADO', `paciente=${x.idPaciente} tipo=${x.tipo}`);
    return x;
  }],

  ['GET', '/citas', (s, _, b, log, q) => {
    const dia = q.get('fecha') || ahora().slice(0, 10);
    return s.citas.filter((c) => c.fechaHora.startsWith(dia)).sort(por('fechaHora')).map((c) => verCita(s, c));
  }],
  ['POST', '/citas', (s, _, b, log) => {
    const c = {
      idCita: s.siguiente++, idPaciente: paciente(s, b.idPaciente).idPaciente, idConsulta: null, motivo: texto(b.motivo),
      duracionMin: s.configuracion.duracionCitaMin, estado: 'Programada', fechaHora: b.fechaHora, llegadaEn: null,
    };
    if (b.espontanea) Object.assign(c, { fechaHora: ahora(), llegadaEn: ahora(), estado: 'EnEspera' });
    else validarHorario(s, b.fechaHora, c.duracionMin, null);
    s.citas.push(c);
    log('CITA_CREADA', `cita=${c.idCita} paciente=${c.idPaciente}`);
    return verCita(s, c);
  }],
  ['PUT', '/citas/:id', (s, [id], b, log) => {
    const c = buscarCita(s, id);
    if ([...INACTIVAS, 'EnAtencion'].includes(c.estado)) falla(409, 'Esta cita ya no se puede reprogramar');
    validarHorario(s, b.fechaHora, c.duracionMin, c.idCita);
    Object.assign(c, { fechaHora: b.fechaHora, estado: 'Programada' });
    log('CITA_REPROGRAMADA', `cita=${id}`);
    return verCita(s, c);
  }],
  ['POST', '/citas/:id/estado', (s, [id], b, log) => {
    const c = buscarCita(s, id);
    if ([...INACTIVAS, 'EnAtencion'].includes(c.estado)) falla(409, `La cita ya está ${c.estado}`);
    c.estado = b.estado;
    if (b.estado === 'EnEspera') c.llegadaEn ??= ahora();
    log(`CITA_${b.estado.toUpperCase()}`, `cita=${id}`);
    return verCita(s, c);
  }],

  ['GET', '/consultas/pendientes', (s) => s.consultas.filter((c) => c.estadoConsulta !== 'Firmada').sort(por('fechaHoraAtencion')).map((c) => verConsulta(s, c))],
  ['GET', '/consultas/:id', (s, [id], b, log) => {
    const r = verDetalle(s, buscarConsulta(s, id));
    log('CONSULTA_VISTA', `consulta=${id}`);
    return r;
  }],
  ['POST', '/consultas/triaje', (s, _, b, log) => {
    const cita = b.idCita ? buscarCita(s, b.idCita) : null;
    const c = {
      ...consultaVacia(s, b.idPaciente), motivoConsulta: texto(b.motivo), alergiasReportadas: texto(b.alergiasReportadas),
      notaEnfermeria: texto(b.notaEnfermeria), estadoConsulta: 'Triaje', signosVitales: b.signosVitales, idEnfermero: s.usuario,
    };
    s.consultas.push(c);
    if (cita) Object.assign(cita, { estado: 'EnAtencion', idConsulta: c.idConsulta, llegadaEn: cita.llegadaEn ?? ahora() });
    log('TRIAJE_REGISTRADO', `consulta=${c.idConsulta} paciente=${c.idPaciente}`);
    return { consultaId: c.idConsulta };
  }],
  ['POST', '/consultas', async (s, _, b, log) => {
    const c = consultaVacia(s, b.idHistoriaClinica);
    await escribirNota(s, c, b);
    s.consultas.push(c);
    log('CONSULTA_CREADA', `consulta=${c.idConsulta}`);
    return { consultaId: c.idConsulta };
  }],
  ['PUT', '/consultas/:id', async (s, [id], b, log) => {
    const c = buscarConsulta(s, id);
    exigirAbierta(c);
    await escribirNota(s, c, b);
    log('CONSULTA_ACTUALIZADA', `consulta=${id}`);
    return { consultaId: Number(id) };
  }],
  ['POST', '/consultas/:id/firmar', (s, [id], b, log) => {
    const c = buscarConsulta(s, id);
    exigirAbierta(c);
    if (!c.diagnosticos.length) falla(400, 'Registre al menos un diagnóstico antes de firmar');
    Object.assign(c, { estadoConsulta: 'Firmada', firmadaEn: ahora() });
    s.citas.filter((x) => x.idConsulta === c.idConsulta).forEach((x) => { x.estado = 'Atendida'; });
    log('CONSULTA_FIRMADA', `consulta=${id}`);
    return { firmadaEn: c.firmadaEn };
  }],
  ['POST', '/consultas/:id/adendas', (s, [id], b, log) => {
    const c = buscarConsulta(s, id);
    exigirFirmada(c, 'La consulta aún no está firmada: edite el borrador');
    const a = { idAdenda: s.siguiente++, texto: b.texto.trim(), motivo: b.motivo.trim(), autor: usuarioPorId(s, s.usuario).username, fecha: ahora() };
    c.adendas.push(a);
    log('ADENDA_CREADA', `consulta=${id}`);
    return a;
  }],
  ['POST', '/consultas/:id/certificados', (s, [id], b, log) => {
    const c = buscarConsulta(s, id);
    exigirFirmada(c, 'Firme la consulta antes de emitir certificados');
    const x = { idCertificado: s.siguiente++, tipo: b.tipo, diasReposo: b.diasReposo, observaciones: texto(b.observaciones), emitidoEn: ahora() };
    c.certificados.push(x);
    log('CERTIFICADO_EMITIDO', `consulta=${id} certificado=${x.idCertificado}`);
    return x;
  }],
  ['PUT', '/ordenes/:id/resultado', (s, [id], b, log) => {
    const o = Object.assign(buscarOrden(s, id), { resultado: b.resultado.trim(), resultadoEn: ahora(), estado: 'Resultado' });
    log('ORDEN_RESULTADO', `orden=${id}`);
    return o;
  }],
  ['POST', '/ordenes/:id/revisar', (s, [id], b, log) => {
    const o = buscarOrden(s, id);
    if (!o.resultado) falla(400, 'La orden todavía no tiene resultado');
    o.estado = 'Revisada';
    log('ORDEN_REVISADA', `orden=${id}`);
    return o;
  }],

  ['GET', '/catalogos/cie10/buscar', async (s, _, b, log, q) => {
    const t = (q.get('q') || '').trim().toUpperCase();
    if (t.length < 2) return [];
    const plano = sinTildes(t); // "neumonía" encuentra NEUMONIA
    return (await catalogo()).filter((c) => c.codigoCie.includes(t) || sinTildes(c.nombreEnfermedad).includes(plano)).slice(0, 50);
  }],

  ['GET', '/configuracion', (s) => s.configuracion],
  ['PUT', '/admin/configuracion', (s, _, b, log) => {
    if (b.horaApertura >= b.horaCierre) falla(400, 'La hora de apertura debe ser anterior a la de cierre');
    const conSegundos = (v) => (v.length === 5 ? `${v}:00` : v);
    Object.assign(s.configuracion, b, { horaApertura: conSegundos(b.horaApertura), horaCierre: conSegundos(b.horaCierre) });
    log('CONFIGURACION_ACTUALIZADA');
    return s.configuracion;
  }],
  ['GET', '/admin/auditoria', (s) => [...s.auditoria].reverse().slice(0, 200)],
  ['GET', '/admin/usuarios', (s) => [...s.usuarios].sort(por('username'))],
  ['POST', '/admin/usuarios', (s, _, b, log) => {
    if (s.usuarios.some((u) => u.username === b.username)) falla(400, 'El usuario ya existe');
    // La contraseña escrita se descarta: en la demostración no se guarda ninguna.
    const u = { idUsuario: s.siguiente++, username: b.username, nombresCompletos: b.nombresCompletos.trim(), rol: b.rol, registroProfesional: texto(b.registroProfesional), estado: true };
    s.usuarios.push(u);
    log('USUARIO_CREADO', `usuario=${u.username} rol=${u.rol}`);
    return u;
  }],
  ['PUT', '/admin/usuarios/:id', (s, [id], b, log) => {
    const u = usuarioPorId(s, Number(id)) ?? falla(404, 'Usuario no encontrado');
    Object.assign(u, { rol: b.rol, nombresCompletos: b.nombresCompletos, estado: b.activo, registroProfesional: texto(b.registroProfesional) });
    log('USUARIO_ACTUALIZADO', `usuario=${u.username}`);
    return u;
  }],
  ['PUT', '/admin/usuarios/:id/password', () => falla(400, 'En la demostración no hay contraseñas que restablecer.')],

  ['GET', '/pdf/historia/:id', (s, [id], b, log) => {
    const p = paciente(s, id);
    const cuerpo = s.consultas.filter((c) => c.idPaciente === p.idPaciente).sort(por('fechaHoraAtencion')).reverse()
      .map((c) => `${bloque(`${fechaLarga(c.fechaHoraAtencion)}: ${c.motivoConsulta}`, c.enfermedadActual || 'Nota sin completar.')}${bloque('Diagnóstico', listaDx(c))}${receta(c)}`).join('');
    log('PDF_DESCARGADO', `paciente=${id}`);
    return documento(s, 'Historia clínica', p, cuerpo || '<p>Sin consultas.</p>');
  }],
  ['GET', '/pdf/receta/:id', (s, [id], b, log) => {
    const c = buscarConsulta(s, id);
    exigirFirmada(c, 'Firme la consulta antes de imprimir la receta');
    log('RECETA_IMPRESA', `consulta=${id}`);
    return documento(s, 'Receta médica', paciente(s, c.idPaciente),
      `<p>${esc(fechaLarga(c.firmadaEn))}</p>${bloque('Diagnóstico', listaDx(c))}<h2>Prescripción</h2>${receta(c)}${bloque('Indicaciones', c.recomendaciones)}`, usuarioPorId(s, c.idMedico));
  }],
  ['GET', '/pdf/certificado/:id', (s, [id], b, log) => {
    const esEste = (x) => x.idCertificado === Number(id);
    const c = s.consultas.find((x) => x.certificados.some(esEste)) ?? falla(404, 'Certificado no encontrado');
    const x = c.certificados.find(esEste);
    log('CERTIFICADO_IMPRESO', `certificado=${id}`);
    return documento(s, `Certificado de ${x.tipo.toLowerCase()}`, paciente(s, c.idPaciente),
      `<p>Atendido el ${esc(fechaLarga(c.fechaHoraAtencion))}.${x.diasReposo ? ` Reposo de ${esc(x.diasReposo)} día(s).` : ''}</p>${bloque('Observaciones', x.observaciones)}`, usuarioPorId(s, c.idMedico));
  }],
].map(([metodo, ruta, fn]) => [metodo, new RegExp(`^${ruta.replaceAll(':id', '(\\d+)')}$`), fn]);

/** Atiende una petición. Devuelve una copia de los datos, o un Response en los documentos. */
export async function atender(url, { method = 'GET', body } = {}) {
  const s = abrir();
  const [ruta, consulta = ''] = url.split('?');
  if (s.usuario == null && !ruta.startsWith('/auth/')) falla(401, 'Su sesión expiró. Inicie sesión nuevamente.');
  for (const [metodo, patron, fn] of RUTAS) {
    const m = metodo === method && patron.exec(ruta);
    if (!m) continue;
    const log = (accion, detalle = null) => s.auditoria.push({
      id: s.siguiente++, fecha: ahora(), usuario: usuarioPorId(s, s.usuario)?.username ?? null, accion, detalle, ip: 'demostración',
    });
    const r = await fn(s, m.slice(1), body && structuredClone(body), log, new URLSearchParams(consulta));
    guardar();
    return r instanceof Response || r == null ? r : structuredClone(r);
  }
  return falla(404, 'Esta función no está disponible en la demostración.');
}
