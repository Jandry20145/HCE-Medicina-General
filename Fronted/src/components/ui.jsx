import { useEffect } from 'react';
import { TriangleAlert } from 'lucide-react';

/** Título de página. `datos` son los identificadores que acompañan al título (HC, edad, fecha…). */
export function Encabezado({ titulo, datos, subtitulo, children }) {
  useEffect(() => { document.title = `${titulo} | SoftMed`; }, [titulo]);
  const ficha = (datos || []).filter(Boolean);
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 mb-7">
      <div className="min-w-0">
        <h1 className="titulo">{titulo}</h1>
        {ficha.length > 0 && <ul className="ficha">{ficha.map((d) => <li key={d}>{d}</li>)}</ul>}
        {subtitulo && <p className="subtitulo">{subtitulo}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

/** Banda de conteos del día: [[etiqueta, valor], …]. */
export function Cifras({ datos }) {
  return (
    <dl className="tarjeta cifras">
      {datos.map(([etiqueta, valor]) => (
        <div key={etiqueta}><dt>{etiqueta}</dt><dd className="dato">{valor ?? '—'}</dd></div>
      ))}
    </dl>
  );
}

export function Campo({ etiqueta, children, ayuda, className = '' }) {
  return (
    <label className={`campo ${className}`}>
      <span>{etiqueta}</span>
      {children}
      {ayuda && <small className="tenue text-xs">{ayuda}</small>}
    </label>
  );
}

export function Seccion({ titulo, accion, children, className = '' }) {
  return (
    <section className={`tarjeta ${className}`}>
      <div className="flex items-center justify-between gap-4 mb-4">
        <h2 className="h2">{titulo}</h2>
        {accion}
      </div>
      {children}
    </section>
  );
}

export function Vacio({ children }) {
  return <p className="tenue text-sm py-6 text-center">{children}</p>;
}

export function Mensaje({ estado }) {
  if (!estado?.texto) return null;
  const clase = estado.tipo === 'error' ? 'aviso-critico' : estado.tipo === 'ok' ? 'aviso-ok' : 'aviso-info';
  return <p role={estado.tipo === 'error' ? 'alert' : 'status'} className={`aviso ${clase} mb-4`}>{estado.texto}</p>;
}

const ESTADOS = {
  // Citas
  Programada: ['pill', 'Programada'],
  Confirmada: ['pill pill-acento', 'Confirmada'],
  EnEspera: ['pill pill-alerta', 'En sala de espera'],
  EnAtencion: ['pill pill-acento', 'En atención'],
  Atendida: ['pill pill-ok', 'Atendida'],
  Cancelada: ['pill', 'Cancelada'],
  NoAsistio: ['pill pill-critico', 'No asistió'],
  // Consultas
  Triaje: ['pill pill-alerta', 'Espera médico'],
  Borrador: ['pill pill-acento', 'Borrador'],
  Firmada: ['pill pill-tinta', 'Firmada'],
  // Órdenes
  Solicitada: ['pill', 'Solicitada'],
  Resultado: ['pill pill-alerta', 'Resultado sin revisar'],
  Revisada: ['pill pill-ok', 'Revisada'],
};

export function Estado({ valor }) {
  const [clase, texto] = ESTADOS[valor] || ['pill', valor];
  return <span className={clase}>{texto}</span>;
}

/** Avisos de signos vitales (utils/clinica.alertasSignos). */
export function AvisosSignos({ avisos }) {
  if (!avisos?.length) return null;
  return (
    <ul className="flex flex-col gap-1.5" aria-live="polite">
      {avisos.map((a) => (
        <li key={a.texto} className={`pill ${a.nivel === 'critico' ? 'pill-critico' : 'pill-alerta'}`}>
          {a.nivel === 'critico' ? 'Crítico: ' : 'Atención: '}{a.texto}
        </li>
      ))}
    </ul>
  );
}

export function Alergias({ lista }) {
  if (!lista?.length) return null;
  return (
    <div role="alert" className="aviso aviso-critico">
      <TriangleAlert size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
      <div>
        <p className="font-semibold">Alergias registradas</p>
        <p>{lista.join(', ')}</p>
      </div>
    </div>
  );
}
