import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Card,
  Table,
  Tag,
  Input,
  Select,
  Button,
  Row,
  Col,
  Typography,
  Space,
  Badge,
} from 'antd';
import {
  SearchOutlined,
  SafetyCertificateOutlined,
  FilePdfOutlined,
} from '@ant-design/icons';
import { CandidateReportModal } from './candidate-report';
import { pilotApi } from './api';
import { usePilotSession } from './context';
import type { AnonymousCandidate } from './types';
import { Container } from '../components/shared/container/container';
import { StatusTag } from './presentation';

export function CandidatePoolPage() {
  const { session } = usePilotSession();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [careerFilter, setCareerFilter] = useState<string | undefined>();
  const [modalityFilter, setModalityFilter] = useState<string | undefined>();
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  // Query candidate pool list
  const { data, isLoading, refetch } = useQuery({
    queryKey: session.key('candidate-pool', page, search, careerFilter ?? '', modalityFilter ?? ''),
    queryFn: ({ signal }) =>
      pilotApi.candidatePool(
        {
          page,
          per_page: 15,
          search: search.trim() || undefined,
          career: careerFilter || undefined,
          modality: modalityFilter || undefined,
        },
        signal
      ),
    staleTime: 30000,
  });

  // Query candidate detail for modal
  const detailQuery = useQuery({
    queryKey: session.key('candidate-pool-detail', selectedCode ?? ''),
    queryFn: ({ signal }) =>
      selectedCode ? pilotApi.candidatePoolDetail(selectedCode, signal) : Promise.resolve(null),
    enabled: !!selectedCode,
  });

  const candidates = data?.data ?? [];
  const meta = data?.meta;

  return (
    <Container style={{ paddingTop: 24, paddingBottom: 48 }}>
      <div style={{ marginBottom: 24 }}>
        <Typography.Title level={2} style={{ marginBottom: 6 }}>
          <SafetyCertificateOutlined style={{ marginRight: 10, color: '#1677ff' }} />
          Banco de Candidatos (Talento Universitario)
        </Typography.Title>
        <Typography.Paragraph type="secondary" style={{ fontSize: 15 }}>
          Directorio de postulantes universitarios y titulados de la UAGRM evaluados mediante pruebas psicométricas y de aptitud profesional.
        </Typography.Paragraph>
      </div>

      <Card style={{ marginBottom: 24, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} md={10}>
            <Input
              placeholder="Buscar por código, puesto, conocimientos técnicos..."
              prefix={<SearchOutlined />}
              allowClear
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onPressEnter={() => {
                setPage(1);
                void refetch();
              }}
            />
          </Col>
          <Col xs={12} md={6}>
            <Select
              placeholder="Modalidad de trabajo"
              allowClear
              style={{ width: '100%' }}
              value={modalityFilter}
              onChange={(val) => {
                setModalityFilter(val);
                setPage(1);
              }}
              options={[
                { value: 'Presencial', label: 'Presencial' },
                { value: 'Híbrido', label: 'Híbrido' },
                { value: 'Remoto', label: 'Remoto' },
              ]}
            />
          </Col>
          <Col xs={12} md={6}>
            <Select
              placeholder="Carrera / Área"
              allowClear
              style={{ width: '100%' }}
              value={careerFilter}
              onChange={(val) => {
                setCareerFilter(val);
                setPage(1);
              }}
              options={[
                { value: 'Sistemas', label: 'Ing. de Sistemas / Informática' },
                { value: 'Comercial', label: 'Ingeniería Comercial' },
                { value: 'Administración', label: 'Administración de Empresas' },
                { value: 'Contaduría', label: 'Contaduría Pública' },
                { value: 'Industrial', label: 'Ingeniería Industrial' },
              ]}
            />
          </Col>
          <Col xs={24} md={2}>
            <Button
              type="primary"
              onClick={() => {
                setPage(1);
                void refetch();
              }}
              style={{ width: '100%' }}
            >
              Filtrar
            </Button>
          </Col>
        </Row>
      </Card>

      <Card style={{ boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
        <Table<AnonymousCandidate>
          rowKey="candidate_code"
          loading={isLoading}
          dataSource={candidates}
          pagination={{
            current: meta?.current_page ?? 1,
            pageSize: meta?.per_page ?? 15,
            total: meta?.total ?? 0,
            onChange: (p) => setPage(p),
            showSizeChanger: false,
          }}
          columns={[
            {
              title: 'Código Postulante',
              dataIndex: 'candidate_code',
              width: 170,
              render: (code: string) => (
                <Tag color="blue" style={{ fontSize: 13, fontWeight: 700, padding: '3px 8px' }}>
                  {code}
                </Tag>
              ),
            },
            {
              title: 'Puesto / Vacante de Interés',
              dataIndex: 'target_position',
              width: 220,
              render: (pos: string) => <strong>{pos}</strong>,
            },
            {
              title: 'Carrera y Rendimiento',
              key: 'academic',
              render: (_, item) => (
                <div>
                  <Typography.Text strong style={{ display: 'block' }}>
                    {item.career}
                  </Typography.Text>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    Facultad: {item.faculty} {item.declared_ppa ? `· PPA: ${item.declared_ppa}` : ''}
                  </Typography.Text>
                </div>
              ),
            },
            {
              title: 'Condiciones',
              key: 'conditions',
              width: 200,
              render: (_, item) => (
                <Space direction="vertical" size={2}>
                  <Tag color={item.work_modality === 'Remoto' ? 'green' : item.work_modality === 'Híbrido' ? 'cyan' : 'default'}>
                    {item.work_modality}
                  </Tag>
                  <span style={{ fontSize: 12, color: '#555' }}>
                    Salario: <strong>{item.expected_salary}</strong>
                  </span>
                </Space>
              ),
            },
            {
              title: 'Conocimientos y Software',
              dataIndex: 'technical_knowledge',
              render: (tech: string | null) =>
                tech ? (
                  <Typography.Paragraph ellipsis={{ rows: 2 }} style={{ margin: 0, fontSize: 12 }}>
                    {tech}
                  </Typography.Paragraph>
                ) : (
                  <Typography.Text type="secondary">—</Typography.Text>
                ),
            },
            {
              title: 'Pruebas',
              key: 'evaluations',
              width: 130,
              align: 'center',
              render: (_, item) =>
                item.evaluations_completed_count > 0 ? (
                  <Badge count={`${item.evaluations_completed_count} rendidas`} style={{ backgroundColor: '#52c41a' }} />
                ) : (
                  <Tag>Sin rendir</Tag>
                ),
            },
            {
              title: 'Estado',
              dataIndex: 'status',
              width: 140,
              render: (status) => <StatusTag status={status} />,
            },
            {
              title: 'Acciones',
              key: 'action',
              width: 140,
              render: (_, item) => (
                <Button
                  type="primary"
                  ghost
                  size="small"
                  icon={<FilePdfOutlined />}
                  loading={
                    reportOpen &&
                    detailQuery.isLoading &&
                    selectedCode === item.candidate_code
                  }
                  onClick={() => {
                    setSelectedCode(item.candidate_code);
                    setReportOpen(true);
                  }}
                >
                  Reporte PDF
                </Button>
              ),
            },
          ]}
        />
      </Card>

      {/* Modal de Reporte Completo e Imprimible (PDF) */}
      <CandidateReportModal
        candidate={detailQuery.data ?? null}
        open={reportOpen && !detailQuery.isLoading && !!detailQuery.data}
        onClose={() => {
          setReportOpen(false);
          setSelectedCode(null);
        }}
      />
    </Container>
  );
}
