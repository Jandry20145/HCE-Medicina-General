import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { Encabezado, Mensaje, Vacio } from '../../components/ui';
import { calcularEdad, ORDEN_PACIENTES, ordenarPacientes } from '../../utils/clinica';

const CLAVE_ORDEN = 'hce.pacientes.orden';

function ordenGuardado() {
  try {
    const o = JSON.parse(localStorage.getItem(CLAVE_ORDEN));
    if (o && ORDEN_PACIENTES[o.criterio] && (o.direccion === 'asc' || o.direccion === 'desc')) return o;
  } catch { /* valor corrupto: se usa el orden por defecto */ }
  return { criterio: 'apellido', direccion: 'asc' };
}

/** Encabezado de columna que ordena al pulsarlo; un segundo clic invierte el sentido. */
function Columna({ criterio, orden, onOrdenar, children }) {
  const activo = orden.criterio === criterio;
  return (
    <th className="etiqueta" aria-sort={activo ? (orden.direccion === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="inline-flex items-center gap-1 uppercase tracking-[inherit] hover:underline"
        onClick={() => onOrdenar(criterio)} title={`Ordenar por ${ORDEN_PACIENTES[criterio].etiqueta.toLowerCase()}`}>
        {children}
        <span aria-hidden="true" style={{ opacity: activo ? 1 : 0.25 }}>{activo && orden.direccion === 'desc' ? '↓' : '↑'}</span>
      </button>
    </th>
  );
}

export function Pacientes() {
  const navigate = useNavigate();
  const [pacientes, setPacientes] = useState(null);
  const [q, setQ] = useState('');
  const [sexo, setSexo] = useState('');
  const [orden, setOrden] = useState(ordenGuardado);
  const [error, setError] = useState(null);
  useEffect(() => { api.get('/pacientes').then(setPacientes).catch((e) => setError({ tipo: 'error', texto: e.message })); }, []);
  useEffect(() => { localStorage.setItem(CLAVE_ORDEN, JSON.stringify(orden)); }, [orden]);

  const ordenar = (criterio) => setOrden((o) => ({
    criterio, direccion: o.criterio === criterio && o.direccion === 'asc' ? 'desc' : 'asc',
  }));

  const t = q.trim().toLowerCase();
  const filtrados = (pacientes || []).filter((p) => (!sexo || p.sexo === sexo) && (!t
    || `${p.nombresCompletos} ${p.apellidosCompletos}`.toLowerCase().includes(t)
    || p.cedulaIdentidad.includes(t) || p.numeroHistoriaClinica.toLowerCase().includes(t)));
  const lista = ordenarPacientes(filtrados, orden.criterio, orden.direccion);
  const nombreVisible = (p) => (orden.criterio === 'nombre'
    ? `${p.nombresCompletos} ${p.apellidosCompletos}`
    : `${p.apellidosCompletos}, ${p.nombresCompletos}`);
  const col = { orden, onOrdenar: ordenar };

  return (
    <>
      <Encabezado indice="Expedientes" titulo="Pacientes" subtitulo="Busque por nombre, cédula o número de historia clínica. Pulse un encabezado para ordenar.">
        <Link to="/pacientes/nuevo" className="btn btn-primario">Nuevo paciente<span className="flecha">→</span></Link>
      </Encabezado>
      <Mensaje estado={error} />
      <div className="flex flex-wrap items-center gap-3 mb-5 aparece">
        <input className="input max-w-md flex-1 min-w-[220px]" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar paciente" />
        <select className="input w-auto" value={orden.criterio} aria-label="Ordenar por"
          onChange={(e) => setOrden({ criterio: e.target.value, direccion: 'asc' })}>
          {Object.entries(ORDEN_PACIENTES).map(([k, v]) => <option key={k} value={k}>Ordenar: {v.etiqueta}</option>)}
        </select>
        <button type="button" className="btn btn-texto" aria-label="Invertir orden"
          onClick={() => setOrden((o) => ({ ...o, direccion: o.direccion === 'asc' ? 'desc' : 'asc' }))}>
          {orden.direccion === 'asc' ? '↑ Ascendente' : '↓ Descendente'}
        </button>
        <select className="input w-auto" value={sexo} onChange={(e) => setSexo(e.target.value)} aria-label="Filtrar por sexo">
          <option value="">Todos los sexos</option><option>Femenino</option><option>Masculino</option><option>Otro</option>
        </select>
        {pacientes && <span className="tenue text-xs num ml-auto">{lista.length} de {pacientes.length} pacientes</span>}
      </div>
      <div className="tarjeta p-0 overflow-x-auto aparece">
        <table className="tabla">
          <thead>
            <tr>
              <Columna criterio="hc" {...col}>HC</Columna>
              <Columna criterio={orden.criterio === 'nombre' ? 'nombre' : 'apellido'} {...col}>
                {orden.criterio === 'nombre' ? 'Paciente (nombres)' : 'Paciente (apellidos)'}
              </Columna>
              <Columna criterio="cedula" {...col}>Cédula</Columna>
              <Columna criterio="edad" {...col}>Edad</Columna>
              <Columna criterio="sexo" {...col}>Sexo</Columna>
              <th className="etiqueta">Teléfono</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((p) => (
              <tr key={p.idPaciente} className="cursor-pointer" onClick={() => navigate(`/pacientes/${p.idPaciente}`)}>
                <td className="num tenue whitespace-nowrap">{p.numeroHistoriaClinica}</td>
                <td><Link to={`/pacientes/${p.idPaciente}`} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>{nombreVisible(p)}</Link></td>
                <td className="num">{p.cedulaIdentidad}</td>
                <td className="num">{calcularEdad(p.fechaNacimiento) ?? '—'}</td>
                <td>{p.sexo}</td>
                <td className="num tenue">{p.telefono || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {pacientes && lista.length === 0 && <Vacio>{t || sexo ? 'Sin coincidencias.' : 'Aún no hay pacientes registrados.'}</Vacio>}
        {!pacientes && !error && <Vacio>Cargando…</Vacio>}
      </div>
    </>
  );
}
