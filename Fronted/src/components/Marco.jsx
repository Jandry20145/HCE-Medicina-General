import { Suspense } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { CalendarDays, House, KeyRound, LogOut, ScrollText, Settings, Users, UserCog } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { etiquetaRol, puede } from '../auth/permisos';
import { DEMO, ROLES_DEMO } from '../demo/roles';
import { Logo } from './Logo';

const MENU = [
  { ruta: '/', nombre: 'Hoy', icono: House, ver: () => true },
  { ruta: '/agenda', nombre: 'Agenda', icono: CalendarDays, ver: (u) => puede(u, 'agenda') },
  { ruta: '/pacientes', nombre: 'Pacientes', icono: Users, ver: (u) => puede(u, 'pacientes') },
  { ruta: '/admin/usuarios', nombre: 'Usuarios', icono: UserCog, ver: (u) => puede(u, 'administrar') },
  { ruta: '/admin/configuracion', nombre: 'Configuración', icono: Settings, ver: (u) => puede(u, 'administrar') },
  { ruta: '/admin/auditoria', nombre: 'Auditoría', icono: ScrollText, ver: (u) => puede(u, 'administrar') },
];

/** Aviso permanente de la demostración y cambio de rol con un clic. */
function FranjaDemo() {
  const { usuario, login } = useAuth();
  const navigate = useNavigate();
  const cambiar = async (rol) => {
    await login(rol, '');
    navigate('/');
  };
  return (
    <div className="demo">
      <p>Demostración con pacientes ficticios. No escriba datos reales.</p>
      <div className="demo-roles" role="group" aria-label="Ver como">
        {ROLES_DEMO.map((r) => (
          <button key={r.usuario} type="button" aria-pressed={usuario?.rol === r.rol} onClick={() => cambiar(r.usuario)}>{r.corto}</button>
        ))}
      </div>
    </div>
  );
}

export function Marco() {
  const { usuario, logout } = useAuth();
  const navigate = useNavigate();
  const nombre = usuario?.nombresCompletos || usuario?.username || '';

  const salir = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <>
      <a href="#contenido" className="btn saltar">Saltar al contenido</a>
      {DEMO && <FranjaDemo />}
      <div className="marco">
        <aside className="riel">
          <Link to="/" className="no-underline" aria-label="SoftMed, inicio"><Logo /></Link>
          <nav aria-label="Menú principal" className="menu">
            {MENU.filter((m) => m.ver(usuario)).map(({ ruta, nombre: texto, icono: Icono }) => (
              <NavLink key={ruta} to={ruta} end={ruta === '/'} className={({ isActive }) => `nav-item ${isActive ? 'activo' : ''}`}>
                <Icono aria-hidden="true" strokeWidth={1.9} />{texto}
              </NavLink>
            ))}
          </nav>
          <div className="cuenta">
            <div className="cuenta-datos">
              <p className="font-semibold" title={nombre}>{nombre}</p>
              <p className="tenue">{etiquetaRol(usuario?.rol)}</p>
            </div>
            {!DEMO && <Link to="/cuenta/password" className="btn btn-texto btn-icono" aria-label="Cambiar contraseña" title="Cambiar contraseña"><KeyRound aria-hidden="true" /></Link>}
            <button type="button" onClick={salir} className="btn btn-texto btn-icono" aria-label="Cerrar sesión" title="Cerrar sesión"><LogOut aria-hidden="true" /></button>
          </div>
        </aside>
        <main id="contenido" tabIndex={-1} className="contenido">
          <Suspense fallback={<p className="tenue" role="status">Cargando…</p>}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </>
  );
}
