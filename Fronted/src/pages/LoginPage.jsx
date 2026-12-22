import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ClipboardPlus, HeartPulse, Settings, ShieldCheck, Stethoscope } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { Logo } from '../components/Logo';
import { DEMO, ROLES_DEMO } from '../demo/roles';
import './LoginPage.css';

const BASE = 66;
/** Un latido (P, QRS, T) de 200 unidades de ancho a partir de x. */
const latido = (x) => `L${x + 40} ${BASE}C${x + 48} ${BASE - 9} ${x + 58} ${BASE - 9} ${x + 66} ${BASE}L${x + 80} ${BASE}L${x + 86} ${BASE + 10}L${x + 96} ${BASE - 52}L${x + 106} ${BASE + 20}L${x + 114} ${BASE}L${x + 128} ${BASE}C${x + 140} ${BASE - 16} ${x + 158} ${BASE - 16} ${x + 170} ${BASE}L${x + 200} ${BASE}`;
const TRAZO = `M0 ${BASE}${[0, 200, 400, 600].map(latido).join('')}`;

const PASOS = [
  { icono: HeartPulse, titulo: 'Triaje con avisos en vivo', texto: 'Los signos fuera de rango se señalan mientras se escriben.' },
  { icono: ClipboardPlus, titulo: 'Nota y receta en una pantalla', texto: 'Con el catálogo CIE-10 y las alergias siempre a la vista.' },
  { icono: ShieldCheck, titulo: 'Firmada y auditada', texto: 'La nota firmada no se edita: se corrige con adendas.' },
];
const ICONO_ROL = { medico: Stethoscope, enfermeria: HeartPulse, admin: Settings };

export const LoginPage = () => {
  const { usuario, login, aviso } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const destino = location.state?.from?.pathname || '/';

  useEffect(() => { document.title = DEMO ? 'SoftMed, historia clínica electrónica' : 'Acceso | SoftMed'; }, []);

  if (usuario) return <Navigate to={destino} replace />;

  const entrar = async (nombre, clave) => {
    setError('');
    setEnviando(true);
    try {
      await login(nombre, clave);
      navigate(destino, { replace: true });
    } catch (err) {
      setError(err.message);
      setPassword('');
    } finally {
      setEnviando(false);
    }
  };
  const mensaje = error || aviso;

  return (
    <div className="acceso">
      <main className="acceso-entrada">
        <header><Logo /></header>
        <div className="acceso-cuerpo">
          <h1>{DEMO ? 'Pruebe SoftMed con un clic' : 'Acceso del personal'}</h1>
          <p className="acceso-bajada">
            {DEMO ? 'Historia clínica electrónica para medicina general. Elija un rol: no necesita cuenta ni contraseña.'
              : 'Ingrese con el usuario que le asignó el administrador.'}
          </p>
          {mensaje && <p className="aviso aviso-critico mb-4" role="alert">{mensaje}</p>}

          {DEMO ? (
            <ul className="acceso-roles">
              {ROLES_DEMO.map((r, i) => {
                const Icono = ICONO_ROL[r.usuario];
                return (
                  <li key={r.usuario}>
                    <button type="button" className={`acceso-rol ${i === 0 ? 'acceso-rol-principal' : ''}`} disabled={enviando} onClick={() => entrar(r.usuario, '')}>
                      <Icono aria-hidden="true" strokeWidth={1.9} /><strong>{r.nombre}</strong><span>{r.detalle}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <form className="acceso-formulario" onSubmit={(e) => { e.preventDefault(); entrar(username.trim(), password); }}>
              <label className="campo">
                <span>Usuario</span>
                <input className="input" autoComplete="username" autoCapitalize="none" required autoFocus value={username} onChange={(e) => setUsername(e.target.value)} />
              </label>
              <label className="campo">
                <span>Contraseña</span>
                <input className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              </label>
              <button className="btn btn-primario" disabled={enviando}>{enviando ? 'Verificando…' : 'Entrar'}</button>
            </form>
          )}

          <p className="acceso-ayuda">
            {DEMO ? 'Los pacientes son ficticios. Lo que cambie se guarda solo en esta pestaña y se borra al cerrarla.'
              : 'Tras 5 intentos fallidos el acceso se bloquea 15 minutos. Si olvidó su contraseña, el administrador la restablece.'}
          </p>
        </div>
      </main>

      <section className="acceso-relato" aria-label="Qué hace SoftMed">
        <p className="acceso-lema">Cada consulta, completa y segura.</p>
        <div className="acceso-trazo" aria-hidden="true">
          <svg viewBox="0 0 800 96" preserveAspectRatio="none"><path d={TRAZO} vectorEffect="non-scaling-stroke" /></svg>
        </div>
        <ul className="acceso-pasos">
          {PASOS.map(({ icono: Icono, titulo, texto }) => (
            <li key={titulo}><Icono aria-hidden="true" strokeWidth={1.9} /><strong>{titulo}</strong><span>{texto}</span></li>
          ))}
        </ul>
      </section>
    </div>
  );
};
