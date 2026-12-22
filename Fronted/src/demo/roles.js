/** La demostración pública se compila con npm run build:demo (modo "demo" de Vite). */
export const DEMO = import.meta.env.MODE === 'demo';

export const ROLES_DEMO = [
  { usuario: 'medico', rol: 'Medico', corto: 'Médico', nombre: 'Entrar como médico', detalle: 'Atienda la cola, escriba la nota y firme la receta' },
  { usuario: 'enfermeria', rol: 'Enfermeria', corto: 'Enfermería', nombre: 'Entrar como enfermería', detalle: 'Reciba pacientes, tome signos vitales y agende' },
  { usuario: 'admin', rol: 'Admin', corto: 'Administración', nombre: 'Entrar como administración', detalle: 'Gestione usuarios, horarios y auditoría' },
];
