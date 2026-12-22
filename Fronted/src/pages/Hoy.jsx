import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../auth/AuthContext';
import { Cifras, Encabezado, Estado, Seccion, Vacio } from '../components/ui';
import { hora, fechaHora } from '../utils/formato';
import { calcularEdad, refiereAlergia } from '../utils/clinica';

const saludo = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
};
const hoyLargo = () => new Date().toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long' });

export function Hoy() {
  const { usuario } = useAuth();
  const [stats, setStats] = useState(null);
  useEffect(() => { api.get('/estadisticas').then(setStats).catch(() => {}); }, []);
  // Primer nombre real: se omiten tratamientos como "Dra." o "Lcda.".
  const nombre = usuario?.nombresCompletos?.split(' ').find((p) => p && !p.endsWith('.')) || usuario?.username;

  return (
    <>
      <Encabezado titulo={`${saludo()}, ${nombre}`} datos={[hoyLargo()]}
        subtitulo={{
          Enfermeria: 'Agenda del día, sala de espera y triaje.',
          Medico: 'Pacientes listos para atender y notas por firmar.',
          Admin: 'Usuarios, configuración y trazabilidad. Sin acceso a información clínica.',
        }[usuario?.rol]} />
      {usuario?.rol === 'Enfermeria' && <HoyEnfermeria stats={stats} />}
      {usuario?.rol === 'Medico' && <HoyMedico stats={stats} />}
      {usuario?.rol === 'Admin' && <HoyAdmin stats={stats} />}
    </>
  );
}

function HoyEnfermeria({ stats }) {
  const navigate = useNavigate();
  const [citas, setCitas] = useState([]);
  useEffect(() => { api.get('/citas').then(setCitas).catch(() => {}); }, []);
  const activas = citas.filter((c) => !['Atendida', 'Cancelada', 'NoAsistio'].includes(c.estado));

  return (
    <div className="flex flex-col gap-6">
      <Cifras datos={[['Citas hoy', stats?.citasHoy], ['En sala de espera', stats?.enEspera], ['Triados, esperan médico', stats?.porAtender]]} />
      <Seccion titulo="Agenda de hoy"
        accion={<Link to="/agenda" className="btn btn-sm">Abrir agenda</Link>}>
        {activas.length === 0 ? <Vacio>No quedan citas pendientes hoy.</Vacio> : (
          <div>
            {activas.map((c) => (
              <div key={c.idCita} className="fila">
                <span className="num font-semibold w-14">{hora(c.fechaHora)}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium truncate">{c.paciente.nombresCompletos} {c.paciente.apellidosCompletos}</p>
                  <p className="tenue text-xs">{c.motivo || 'Sin motivo registrado'}</p>
                </div>
                <Estado valor={c.estado} />
                {c.estado === 'EnEspera' && (
                  <button className="btn btn-sm btn-acento" onClick={() => navigate(`/triaje/${c.paciente.idPaciente}?cita=${c.idCita}`)}>Triaje</button>
                )}
              </div>
            ))}
          </div>
        )}
      </Seccion>
    </div>
  );
}

function HoyMedico({ stats }) {
  const [cola, setCola] = useState([]);
  useEffect(() => { api.get('/consultas/pendientes').then(setCola).catch(() => {}); }, []);
  const triados = cola.filter((c) => c.estadoConsulta === 'Triaje');
  const borradores = cola.filter((c) => c.estadoConsulta === 'Borrador');

  const Fila = ({ c, accion }) => {
    const p = c.historiaClinica.paciente;
    return (
      <div className="fila">
        <div className="min-w-0 flex-1">
          <p className="font-medium truncate">{p.nombresCompletos} {p.apellidosCompletos}</p>
          <p className="tenue text-xs">{calcularEdad(p.fechaNacimiento)} años, {c.motivoConsulta}. Llegó: {fechaHora(c.fechaHoraAtencion)}</p>
        </div>
        {refiereAlergia(c.alergiasReportadas) && <span className="pill pill-critico">Alergia</span>}
        <Estado valor={c.estadoConsulta} />
        <Link to={`/consultas/${c.idConsulta}/editar`} className="btn btn-sm btn-primario">{accion}</Link>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <Cifras datos={[['Esperan atención', stats?.porAtender], ['Borradores sin firmar', stats?.borradores], ['Consultas hoy', stats?.consultasHoy]]} />
      <Seccion titulo="En espera">
        {triados.length === 0 ? <Vacio>Nadie en espera. Enfermería los enviará tras el triaje.</Vacio>
          : triados.map((c) => <Fila key={c.idConsulta} c={c} accion="Atender" />)}
      </Seccion>
      <Seccion titulo="Por firmar">
        {borradores.length === 0 ? <Vacio>Todas sus notas están firmadas.</Vacio>
          : borradores.map((c) => <Fila key={c.idConsulta} c={c} accion="Continuar" />)}
      </Seccion>
    </div>
  );
}

const RIESGO = new Set(['LOGIN_FALLIDO', 'LOGIN_BLOQUEADO', 'PASSWORD_RESTABLECIDA', 'USUARIO_ACTUALIZADO']);

function HoyAdmin({ stats }) {
  const [eventos, setEventos] = useState([]);
  useEffect(() => { api.get('/admin/auditoria').then((r) => setEventos(r.filter((e) => RIESGO.has(e.accion)).slice(0, 8))).catch(() => {}); }, []);
  return (
    <div className="flex flex-col gap-6">
      <Cifras datos={[['Usuarios activos', stats?.usuariosActivos], ['Pacientes registrados', stats?.pacientes], ['Consultas 7 días', stats?.consultasSemana]]} />
      <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-6">
        <Seccion titulo="Eventos de seguridad recientes"
          accion={<Link to="/admin/auditoria" className="btn btn-sm">Ver auditoría</Link>}>
          {eventos.length === 0 ? <Vacio>Sin intentos fallidos ni cambios sensibles recientes.</Vacio> : eventos.map((e) => (
            <div key={e.id} className="fila">
              <span className="num text-xs tenue w-32 shrink-0">{fechaHora(e.fecha)}</span>
              <span className="font-mono text-[13px]">{e.usuario || '—'}</span>
              <span className="pill pill-alerta ml-auto">{e.accion.replaceAll('_', ' ').toLowerCase()}</span>
            </div>
          ))}
        </Seccion>
        <Seccion titulo="Accesos directos">
          <div className="flex flex-col gap-2">
            <Link to="/admin/usuarios" className="btn justify-between">Crear o dar de baja usuarios<ChevronRight aria-hidden="true" /></Link>
            <Link to="/admin/configuracion" className="btn justify-between">Horario y documentos<ChevronRight aria-hidden="true" /></Link>
            <Link to="/cuenta/password" className="btn justify-between">Cambiar mi contraseña<ChevronRight aria-hidden="true" /></Link>
          </div>
          <p className="tenue text-xs mt-4">Respaldos: <code>docker compose run --rm backup</code> (docs/OPERACION.md).</p>
        </Seccion>
      </div>
    </div>
  );
}
