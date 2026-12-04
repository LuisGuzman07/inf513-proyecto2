import { useRef } from 'react';
import { Button, Tag, Typography, Modal } from 'antd';
import {
  PrinterOutlined,
  UserOutlined,
  FilePdfOutlined,
  BarChartOutlined,
} from '@ant-design/icons';
import type { AnonymousCandidateDetail, CandidateEvaluationItem } from './types';
import {
  SoftSkillsResultsView,
  is16FpName,
  isSoftSkillsName,
} from './evaluations-results';
import { isMcClellandName, McClellandResultsView } from './evaluations';
import type {
  EvaluationAssignment,
  Fp16Result,
} from './evaluations-types';
import './candidate-report.css';

interface CandidateReportModalProps {
  candidate: AnonymousCandidateDetail | null;
  open: boolean;
  onClose: () => void;
}

const FP16_FACTOR_KEYS = [
  'A',
  'B',
  'C',
  'E',
  'F',
  'G',
  'H',
  'I',
  'L',
  'M',
  'N',
  'O',
  'Q1',
  'Q2',
  'Q3',
  'Q4',
] as const;

const FP16_FACTOR_LABELS: Record<string, string> = {
  A: 'Sociabilidad',
  B: 'Capacidad escolar',
  C: 'Estabilidad emocional',
  E: 'Sumisión / Dominancia',
  F: 'Retraimiento / Ánimo',
  G: 'Superego',
  H: 'Timidez / Audacia',
  I: 'Severidad / Sensib.',
  L: 'Confianza',
  M: 'Objetividad',
  N: 'Ingenuidad / Astucia',
  O: 'Seguridad de sí mismo',
  Q1: 'Conservadurismo',
  Q2: 'Dependencia grupal',
  Q3: 'Control / Indiferencia',
  Q4: 'Tranquilidad',
};

function extractPercentage(ev: CandidateEvaluationItem): number | null {
  const raw = ev.raw_result;
  if (!raw || typeof raw !== 'object') return null;

  if ('percentage' in raw && typeof (raw as any).percentage === 'number') {
    return Number((raw as any).percentage);
  }
  if (
    'score' in raw &&
    'max_score' in raw &&
    typeof (raw as any).score === 'number' &&
    typeof (raw as any).max_score === 'number' &&
    (raw as any).max_score > 0
  ) {
    return Number((((raw as any).score / (raw as any).max_score) * 100).toFixed(2));
  }
  return null;
}

function computeFp16Percentage(fp: Fp16Result): number {
  let sumSten = 0;
  let count = 0;
  for (const key of FP16_FACTOR_KEYS) {
    const factor = fp.factors?.[key];
    if (!factor) continue;
    sumSten += factor.sten;
    count++;
  }
  if (count === 0) return 0;
  return Number((((sumSten / count) / 10) * 100).toFixed(2));
}

function formatDecimal(val: number | null): string {
  if (val === null) return '—';
  return val.toFixed(2).replace('.', ',');
}

function makeSyntheticAssignment(ev: CandidateEvaluationItem): EvaluationAssignment {
  const instName = ev.instrument_name || ev.instrument_title || '';
  return {
    id: ev.id,
    registration_id: '',
    version: 1,
    status: ev.status as any,
    assigned_at: '',
    submitted_at: ev.submitted_at,
    answer_type: (ev.answer_type as any) || 'single_choice',
    answered_count: 0,
    unanswered_count: 0,
    partial_count: 0,
    instrument: {
      id: ev.instrument_id || '',
      name: instName,
      version_label: ev.version_label || '1.0.0',
      answer_type: (ev.answer_type as any) || 'single_choice',
      scoring_enabled: true,
      source_review_state: 'aprobado',
      exercise_count: 0,
      conformity: null,
    },
    instructions: '',
    example_text: '',
    example_image_url: null,
    exercises: [],
    answers: {},
    raw_result: ev.raw_result,
  };
}

function PersonalityProfileChart({ fp }: { fp: Fp16Result }) {
  const width = 760;
  const height = 290;
  const padLeft = 46;
  const padRight = 24;
  const padTop = 22;
  const padBottom = 105;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const xAt = (idx: number) =>
    padLeft + (idx / (FP16_FACTOR_KEYS.length - 1)) * plotW;
  const yAt = (sten: number) => padTop + ((10 - sten) / 10) * plotH;

  const realValues = FP16_FACTOR_KEYS.map((k) => fp.factors?.[k]?.sten ?? 5);
  const realPoints = realValues
    .map((sten, idx) => `${xAt(idx)},${yAt(sten)}`)
    .join(' ');

  return (
    <div className="report-chart-box">
      <div className="report-chart-title">
        PERFIL DE PERSONALIDAD ({fp.form || 'Cuestionario 16 FP'})
      </div>
      <div className="report-chart-svg-wrap">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="report-chart-svg"
          role="img"
          aria-label="Gráfica del Perfil de Personalidad 16 FP"
        >
          {/* Y-axis grid lines 0..10 */}
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((tick) => {
            const y = yAt(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke={tick % 2 === 0 ? '#cbd5e1' : '#e2e8f0'}
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="#334155"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Axes */}
          <line
            x1={padLeft}
            y1={padTop}
            x2={padLeft}
            y2={padTop + plotH}
            stroke="#475569"
            strokeWidth={1.2}
          />
          <line
            x1={padLeft}
            y1={padTop + plotH}
            x2={width - padRight}
            y2={padTop + plotH}
            stroke="#475569"
            strokeWidth={1.2}
          />

          {/* Y axis label */}
          <text
            x={14}
            y={padTop + plotH / 2}
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill="#1e3a8a"
            transform={`rotate(-90 14 ${padTop + plotH / 2})`}
          >
            PUNTAJE (ESTENES)
          </text>

          {/* Real Profile Line (Blue) */}
          <polyline
            fill="none"
            stroke="#1e3a8a"
            strokeWidth={2.2}
            points={realPoints}
          />

          {/* Data Points & X-axis labels */}
          {FP16_FACTOR_KEYS.map((k, idx) => {
            const x = xAt(idx);
            const realSten = realValues[idx];
            const realY = yAt(realSten);
            return (
              <g key={k}>
                <circle cx={x} cy={realY} r={3.5} fill="#1e3a8a" />
                <text
                  x={x}
                  y={realY - 7}
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="700"
                  fill="#1e3a8a"
                >
                  {realSten}
                </text>
                <text
                  x={x}
                  y={padTop + plotH + 12}
                  textAnchor="end"
                  fontSize="9.5"
                  fill="#1e293b"
                  transform={`rotate(-42 ${x} ${padTop + plotH + 12})`}
                >
                  {`${k} · ${FP16_FACTOR_LABELS[k]}`}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="report-chart-legend">
        <span>
          <span className="legend-line legend-real" /> PERFIL REAL ({fp.form || '16 FP'})
        </span>
      </div>
    </div>
  );
}

export function CandidateReportModal({
  candidate,
  open,
  onClose,
}: CandidateReportModalProps) {
  const printableRef = useRef<HTMLDivElement | null>(null);

  if (!candidate) return null;

  const handlePrint = () => {
    const node = printableRef.current;
    if (!node) {
      window.print();
      return;
    }

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      window.print();
      return;
    }

    const headStyles = Array.from(
      document.head.querySelectorAll('style, link[rel="stylesheet"]')
    )
      .map((el) => el.outerHTML)
      .join('\n');

    doc.open();
    doc.write(`<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <title>Evaluación del Candidato - ${candidate.candidate_code}</title>
    ${headStyles}
    <style>
      @page { size: A4 portrait; margin: 10mm 12mm; }
      html, body {
        background: #ffffff !important;
        margin: 0 !important;
        padding: 0 !important;
        height: auto !important;
        overflow: visible !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .candidate-report-printable {
        padding: 0 !important;
        width: 100% !important;
      }
    </style>
  </head>
  <body>
    ${node.outerHTML}
  </body>
</html>`);
    doc.close();

    const triggerPrint = () => {
      const win = iframe.contentWindow;
      if (!win) return;
      win.focus();
      win.print();
      setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }, 1500);
    };

    const imgs = Array.from(doc.images);
    if (imgs.length === 0) {
      setTimeout(triggerPrint, 250);
    } else {
      let loaded = 0;
      const done = () => {
        loaded++;
        if (loaded >= imgs.length) {
          setTimeout(triggerPrint, 150);
        }
      };
      imgs.forEach((img) => {
        if (img.complete) {
          done();
        } else {
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
        }
      });
    }
  };

  const isStaff = Boolean(candidate.is_staff_view);
  const evals = candidate.evaluations ?? [];

  // 1. Inteligencia (Dominós / Raven / Hábil)
  const intelligenceEvals = evals.filter(
    (ev) => ev.classified_area === 'inteligencia' && ev.status === 'submitted'
  );
  const intelligenceScores = intelligenceEvals
    .map(extractPercentage)
    .filter((n): n is number => n !== null);
  const intelligenceScore =
    intelligenceScores.length > 0
      ? Number(
          (
            intelligenceScores.reduce((a, b) => a + b, 0) /
            intelligenceScores.length
          ).toFixed(2)
        )
      : null;

  // 2. Personalidad (16 FP)
  const fp16Eval = evals.find(
    (ev) =>
      is16FpName(ev.instrument_name || ev.instrument_title || '') &&
      ev.status === 'submitted' &&
      ev.raw_result &&
      'model' in ev.raw_result &&
      ev.raw_result.model === '16fp'
  );
  const fp16Result = fp16Eval?.raw_result as Fp16Result | undefined;
  const personalityScore = fp16Result ? computeFp16Percentage(fp16Result) : null;

  // 3. Habilidades Profesionales (2 tests individuales)
  const professionalEvals = evals.filter(
    (ev) => ev.classified_area === 'habilidades_profesionales'
  );
  const submittedProfessional = professionalEvals.filter(
    (ev) => ev.status === 'submitted'
  );
  const profScores = submittedProfessional
    .map((ev) => ({
      name: ev.instrument_name || ev.instrument_title || 'Prueba profesional',
      score: extractPercentage(ev),
    }))
    .filter((item): item is { name: string; score: number } => item.score !== null);

  // 4. Habilidades Blandas (sin calificación porcentual, excluida del ponderado)
  const softSkillsEval = evals.find(
    (ev) =>
      isSoftSkillsName(ev.instrument_name || ev.instrument_title || '') &&
      ev.status === 'submitted'
  );

  // 5. Test de Liderazgo McClelland (Opcional - Datos extras en Página 2)
  const mcclellandEval = evals.find(
    (ev) =>
      isMcClellandName(ev.instrument_name || ev.instrument_title || '') &&
      ev.status === 'submitted'
  );

  // Promedio directo de los tests calificables sobre 100 (Inteligencia + Personalidad + 2 Profesionales)
  const gradableScores: number[] = [];
  if (intelligenceScore !== null) gradableScores.push(intelligenceScore);
  if (personalityScore !== null) gradableScores.push(personalityScore);
  for (const p of profScores) {
    gradableScores.push(p.score);
  }

  const totalScore =
    gradableScores.length > 0
      ? Number(
          (
            gradableScores.reduce((sum, s) => sum + s, 0) /
            gradableScores.length
          ).toFixed(2)
        )
      : null;

  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={940}
      style={{ top: 20 }}
      footer={[
        <Button key="close" onClick={onClose}>
          Cerrar
        </Button>,
        <Button
          key="print"
          type="primary"
          icon={<PrinterOutlined />}
          onClick={handlePrint}
          style={{ background: '#1e3a8a', borderColor: '#1e3a8a' }}
        >
          Descargar Reporte PDF / Imprimir
        </Button>,
      ]}
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <FilePdfOutlined style={{ color: '#dc2626', fontSize: 20 }} />
          <span>Evaluación del Candidato (Formato PDF)</span>
          <Tag color={isStaff ? 'gold' : 'blue'} style={{ fontWeight: 700 }}>
            {candidate.candidate_code}
          </Tag>
          <Tag color={isStaff ? 'gold' : 'cyan'}>
            {isStaff ? 'Vista Administrador' : 'Vista Pública'}
          </Tag>
        </div>
      }
    >
      <div ref={printableRef} className="candidate-report-printable">
        {/* ======================== PÁGINA 1 ======================== */}
        <div className="report-page">
          <div className="report-classic-title">EVALUACIÓN DEL CANDIDATO</div>
          <div className="report-classic-subtitle">
            UAGRM · Dirección de Selección y Evaluación de Personal · Código{' '}
            <strong>{candidate.candidate_code}</strong>
          </div>

          {/* CABECERA CON DATOS Y FOTOGRAFÍA */}
          <div className="report-top-grid">
            <table className="report-info-table">
              <tbody>
                {isStaff ? (
                  <>
                    <tr>
                      <td className="info-label">NOMBRE</td>
                      <td colSpan={3} className="info-value-strong">
                        {candidate.full_name || 'No declarado'}
                      </td>
                    </tr>
                    <tr>
                      <td className="info-label">CORREO</td>
                      <td className="info-value">{candidate.email || '—'}</td>
                      <td className="info-label">TELÉFONO</td>
                      <td className="info-value">{candidate.phone || '—'}</td>
                    </tr>
                  </>
                ) : (
                  <tr>
                    <td className="info-label">POSTULANTE</td>
                    <td colSpan={3} className="info-value-strong">
                      {candidate.candidate_code} (Identidad reservada)
                    </td>
                  </tr>
                )}
                <tr>
                  <td className="info-label">CARGO</td>
                  <td colSpan={3} className="info-value-strong">
                    {candidate.target_position}
                  </td>
                </tr>
                <tr>
                  <td className="info-label">CARRERA</td>
                  <td colSpan={3} className="info-value">
                    {candidate.career} · {candidate.faculty}
                  </td>
                </tr>
                <tr>
                  <td className="info-label">EDAD</td>
                  <td className="info-value">
                    {candidate.age ? `${candidate.age} años` : '—'}
                  </td>
                  <td className="info-label">SEXO</td>
                  <td className="info-value">{candidate.sex || '—'}</td>
                </tr>
                <tr>
                  <td className="info-label">MODALIDAD</td>
                  <td className="info-value">{candidate.work_modality}</td>
                  <td className="info-label">PRETENSIÓN</td>
                  <td className="info-value">{candidate.expected_salary}</td>
                </tr>
              </tbody>
            </table>

            {/* FOTOGRAFÍA (VISIBLE PARA AMBOS: PÚBLICO Y ADMINISTRADORES) */}
            <div className="report-photo-box">
              {candidate.photo_url ? (
                <img
                  src={candidate.photo_url}
                  alt={`Fotografía de ${candidate.candidate_code}`}
                  className="report-photo-img"
                />
              ) : (
                <div className="report-photo-placeholder">
                  <UserOutlined style={{ fontSize: 32, color: '#94a3b8' }} />
                  <span>Sin fotografía</span>
                </div>
              )}
            </div>
          </div>

          {/* TABLA RESUMEN DE LAS 4 ÁREAS (SIN COEFICIENTE, PROMEDIO SOBRE 100) */}
          <table className="report-eval-table">
            <thead>
              <tr>
                <th style={{ width: '56%', textAlign: 'left' }}>
                  ÁREA / PRUEBA EVALUADA
                </th>
                <th style={{ width: '22%' }}>PUNTAJE BRUTO (%)</th>
                <th style={{ width: '22%' }}>PUNTAJE (SOBRE 100)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Inteligencia</strong>
                  {intelligenceEvals[0] ? (
                    <span className="area-sub">
                      {' '}
                      ({intelligenceEvals[0].instrument_name})
                    </span>
                  ) : null}
                </td>
                <td className="num">
                  {intelligenceScore !== null
                    ? `${formatDecimal(intelligenceScore)}%`
                    : '—'}
                </td>
                <td className="num-strong">{formatDecimal(intelligenceScore)}</td>
              </tr>

              <tr>
                <td>
                  <strong>Personalidad</strong>
                  {fp16Eval ? (
                    <span className="area-sub"> ({fp16Eval.instrument_name})</span>
                  ) : null}
                </td>
                <td className="num">
                  {personalityScore !== null
                    ? `${formatDecimal(personalityScore)}%`
                    : '—'}
                </td>
                <td className="num-strong">{formatDecimal(personalityScore)}</td>
              </tr>

              {profScores.length > 0 ? (
                profScores.map((prof, idx) => (
                  <tr key={`${prof.name}-${idx}`}>
                    <td>
                      <strong>Habilidades Profesionales {idx + 1}</strong>
                      <span className="area-sub"> ({prof.name})</span>
                    </td>
                    <td className="num">{`${formatDecimal(prof.score)}%`}</td>
                    <td className="num-strong">{formatDecimal(prof.score)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td>
                    <strong>Habilidades Profesionales (2 pruebas)</strong>
                  </td>
                  <td className="num">—</td>
                  <td className="num-strong">—</td>
                </tr>
              )}

              <tr className="row-unscored">
                <td>
                  <strong>Habilidades Blandas</strong>
                  <span className="area-sub">
                    {' '}
                    (Evaluación conductual — sin calificación porcentual)
                  </span>
                </td>
                <td className="num">
                  {softSkillsEval ? 'Rendida (Ver Pág. 2)' : 'Pendiente'}
                </td>
                <td className="num">Informativo</td>
              </tr>

              <tr className="row-total">
                <td colSpan={2} style={{ textAlign: 'right', paddingRight: 16 }}>
                  <strong>
                    PUNTAJE TOTAL ({gradableScores.length} pruebas calificables)
                  </strong>
                </td>
                <td className="num-total">{formatDecimal(totalScore)}</td>
              </tr>
            </tbody>
          </table>

          {/* GRÁFICA DEL CUESTIONARIO 16 FP EN LA MISMA PÁGINA 1 */}
          {fp16Result ? (
            <PersonalityProfileChart fp={fp16Result} />
          ) : (
            <div className="report-chart-box report-chart-empty">
              <div className="report-chart-title">PERFIL DE PERSONALIDAD (16 FP)</div>
              <Typography.Text type="secondary">
                El postulante aún no ha completado el Cuestionario 16 FP.
              </Typography.Text>
            </div>
          )}
        </div>

        {/* ======================== PÁGINA 2 ======================== */}
        <div className="report-page report-page-break">
          <div className="report-page2-header">
            <span>
              <strong>DATOS COMPLEMENTARIOS Y GRÁFICAS EXTRAS</strong> ·{' '}
              {candidate.candidate_code}
            </span>
            <span>Página 2</span>
          </div>

          {/* TEST DE LIDERAZGO (MCCLELLAND) COMO DATOS EXTRAS */}
          <div className="report-section-box">
            <div className="report-section-title">
              <BarChartOutlined /> TEST DE LOGRO Y LIDERAZGO (MOTIVACIÓN DE MCCLELLAND — DATOS EXTRAS)
            </div>
            {mcclellandEval && mcclellandEval.raw_result ? (
              <McClellandResultsView
                assignment={makeSyntheticAssignment(mcclellandEval)}
                result={mcclellandEval.raw_result}
              />
            ) : (
              <Typography.Text type="secondary">
                El postulante no rindió el test opcional de Logro y Liderazgo (McClelland).
              </Typography.Text>
            )}
          </div>

          {/* HABILIDADES BLANDAS (PSICOGRAMA CONDUCTUAL) */}
          {softSkillsEval &&
          softSkillsEval.raw_result &&
          'model' in softSkillsEval.raw_result &&
          softSkillsEval.raw_result.model === 'habilidades_blandas' ? (
            <div className="report-section-box">
              <div className="report-section-title">
                <BarChartOutlined /> HABILIDADES BLANDAS (NO INCLUIDA EN PONDERACIÓN PORCENTUAL)
              </div>
              <SoftSkillsResultsView
                assignment={makeSyntheticAssignment(softSkillsEval)}
                result={softSkillsEval.raw_result}
                staffView={isStaff}
              />
            </div>
          ) : null}

          {/* PIE DE PÁGINA */}
          <div className="report-footer">
            <Typography.Paragraph
              type="secondary"
              style={{ margin: 0, fontSize: 11, textAlign: 'center' }}
            >
              Universidad Autónoma Gabriel René Moreno · Sistema de Gestión de
              Selección de Personal (Grupo 18B)
              <br />
              Reporte generado electrónicamente el{' '}
              {new Date().toLocaleDateString('es-BO', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
              .
            </Typography.Paragraph>
          </div>
        </div>
      </div>
    </Modal>
  );
}
