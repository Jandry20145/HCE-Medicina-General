import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { atender } from './servidor';

const post = (ruta, body) => atender(ruta, { method: 'POST', body });

describe('servidor de la demostración', () => {
  beforeAll(() => {
    const catalogo = readFileSync(new URL('./cie10.txt', import.meta.url), 'utf8');
    vi.stubGlobal('fetch', async () => new Response(catalogo));
  });

  it('exige elegir un rol antes de mostrar datos', async () => {
    await expect(atender('/pacientes')).rejects.toMatchObject({ status: 401 });
    expect((await post('/auth/login', { username: 'enfermeria' })).rol).toBe('Enfermeria');
  });

  it('usa solo cédulas que no pueden pertenecer a una persona', async () => {
    const pacientes = await atender('/pacientes');
    expect(pacientes).toHaveLength(20);
    expect(pacientes.every((p) => Number(p.cedulaIdentidad[2]) >= 6)).toBe(true);
  });

  it('completa el flujo cita → triaje → nota → firma', async () => {
    const cita = (await atender('/citas')).find((c) => c.estado === 'EnEspera');
    const signosVitales = { presionArterial: '120/80', temperatura: 36.5 };
    const { consultaId } = await post('/consultas/triaje', { idPaciente: cita.idPaciente, idCita: cita.idCita, motivo: 'Control', signosVitales });
    await post('/auth/login', { username: 'medico' });
    expect((await atender('/consultas/pendientes')).some((c) => c.idConsulta === consultaId)).toBe(true);

    const [cie] = await atender('/catalogos/cie10/buscar?q=neumon%C3%ADa');
    expect(cie.nombreEnfermedad).toContain('NEUMON');
    const nota = { idHistoriaClinica: cita.idPaciente, motivoConsulta: 'Control', examenFisico: [], tratamientos: [], ordenes: [], diagnosticos: [] };
    const guardar = (extra) => atender(`/consultas/${consultaId}`, { method: 'PUT', body: { ...nota, ...extra } });

    await guardar({});
    await expect(post(`/consultas/${consultaId}/firmar`)).rejects.toThrow('diagnóstico');
    const receta = { nombreMedicamento: 'Codeína', formaFarmaceutica: 'Tableta', concentracion: '30 mg', dosis: '1', via: 'Oral', frecuencia: 'Cada 8 horas', duracion: '3 días', cantidad: '9' };
    await expect(guardar({ tratamientos: [receta] })).rejects.toThrow('receta especial');

    await guardar({ tratamientos: [{ ...receta, nombreMedicamento: 'Paracetamol' }], diagnosticos: [{ idCie10: cie.idCie10, tipoDiagnostico: 'Definitivo', condicionDiagnostico: 'Principal' }] });
    await post(`/consultas/${consultaId}/firmar`);
    const d = await atender(`/consultas/${consultaId}`);
    expect(d.consulta.estadoConsulta).toBe('Firmada');
    expect(d.signosVitales.enfermero.rol).toBe('Enfermeria');
    expect((await atender('/citas')).find((c) => c.idCita === cita.idCita).estado).toBe('Atendida');
    await expect(guardar({})).rejects.toMatchObject({ status: 409 });
  });

  it('escapa el texto escrito por el usuario en los documentos', async () => {
    await post('/consultas/1/certificados', { tipo: 'Salud', observaciones: '<img src=x onerror=alert(1)>' });
    const { certificados } = await atender('/consultas/1');
    const html = await (await atender(`/pdf/certificado/${certificados[0].idCertificado}`)).text();
    expect(html).not.toContain('<img');
  });
});
