<?php

namespace Database\Seeders;

use App\Models\CandidateCurriculum;
use App\Models\EvaluationAssignment;
use App\Models\InstrumentVersion;
use App\Models\Person;
use App\Models\RegistrationDocument;
use App\Models\Role;
use App\Models\TalentRegistration;
use App\Models\User;
use App\Support\EvaluationData;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class DemoCandidateSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function () {
            $email = 'guzmanluisdavid12@gmail.com';
            $fullName = 'Luis David Guzman Rojas';

            $user = User::query()->updateOrCreate(
                ['email' => $email],
                [
                    'name' => $fullName,
                    'password' => Hash::make('DemoLuis2026!'),
                    'is_graduate' => true,
                    'pilot_enabled' => true,
                ]
            );

            $role = Role::where('slug', 'titular_talento')->first();
            if ($role && method_exists($user, 'roles')) {
                $user->roles()->syncWithoutDetaching([$role->id]);
            }

            $person = Person::query()->updateOrCreate(
                ['contact_email' => $email],
                [
                    'full_name' => $fullName,
                    'university_registration' => '222008601',
                    'contact_phone' => '75354668',
                    'birth_date' => '2004-03-04',
                    'sex' => 'Masculino',
                ]
            );

            $registration = TalentRegistration::query()->updateOrCreate(
                ['candidate_code' => 'POST-2026-0001'],
                [
                    'holder_user_id' => $user->id,
                    'person_id' => $person->id,
                    'status' => 'review_concluded',
                    'faculty_catalog_id' => 'uagrm-fac-ficct',
                    'faculty' => 'Facultad de Ingeniería en Ciencias de la Computación y Telecomunicaciones',
                    'career_catalog_id' => 'uagrm-opcion-ficct-ingenieria-en-sistemas',
                    'career' => 'Ingeniería en Sistemas',
                    'declared_ppa' => '64',
                    'interest_area' => 'SQA',
                    'submitted_at' => now(),
                ]
            );

            CandidateCurriculum::query()->updateOrCreate(
                ['registration_id' => $registration->id],
                [
                    'target_position' => 'Desarrollador Full Stack',
                    'expected_salary' => '5000 Bs',
                    'incorporation_availability' => 'Inmediata',
                    'work_modality' => 'Híbrido',
                    'schedule_availability' => 'Tiempo completo',
                    'travel_availability' => 'Sí',
                    'driver_license' => 'Categoría A',
                    'relatives_in_company' => 'No',
                    'technical_knowledge' => 'Laravel, React, TypeScript, PostgreSQL, Docker',
                    'languages' => 'Español (Nativo), Inglés (Intermedio)',
                    'education_levels' => [
                        [
                            'year' => '2023',
                            'level' => 'Licenciatura',
                            'career' => 'Ingeniería en Sistemas',
                            'status' => 'Titulado',
                            'institution' => 'UAGRM',
                        ],
                    ],
                    'work_experiences' => [
                        [
                            'period' => '2023-2024',
                            'company' => 'Tech Corp',
                            'position' => 'Desarrollador',
                            'supervisor' => 'Juan Pérez',
                            'achievements' => 'Desarrollo de módulos web y APIs REST',
                            'leaving_reason' => 'Crecimiento profesional',
                            'reference_phone' => '70000000',
                        ],
                    ],
                    'declaration_accepted' => true,
                ]
            );

            // Documentos PDF de prueba y fotografía en almacenamiento privado
            $disk = Storage::disk('talent_private');
            $pdfBytes = $this->minimalPdfBytes("Documento de prueba - {$fullName} (POST-2026-0001)");

            $pdfTypes = [
                'historico' => 'historico_academico_demo.pdf',
                'ci' => 'cedula_identidad_demo.pdf',
                'titulo_academico' => 'titulo_academico_demo.pdf',
                'provision_nacional' => 'provision_nacional_demo.pdf',
                'cv' => 'curriculum_vitae_demo.pdf',
            ];

            foreach ($pdfTypes as $type => $originalName) {
                $existingDoc = RegistrationDocument::where('registration_id', $registration->id)
                    ->where('type', $type)
                    ->orderByDesc('version')
                    ->first();

                if ($existingDoc && $disk->exists($existingDoc->path)) {
                    continue;
                }

                $path = "talent/{$registration->id}/" . Str::uuid() . '.pdf';
                $disk->put($path, $pdfBytes, ['visibility' => 'private']);

                RegistrationDocument::create([
                    'registration_id' => $registration->id,
                    'type' => $type,
                    'version' => 1,
                    'original_name' => $originalName,
                    'mime' => 'application/pdf',
                    'size' => strlen($pdfBytes),
                    'path' => $path,
                ]);
            }

            // Fotografía (conserva la existente si ya está en disco; si no, crea una de prueba)
            $photoDoc = RegistrationDocument::where('registration_id', $registration->id)
                ->where('type', 'fotografia')
                ->orderByDesc('version')
                ->first();

            if (! $photoDoc || ! $disk->exists($photoDoc->path)) {
                $jpgBytes = $this->minimalJpegBytes();
                $photoPath = "talent/{$registration->id}/" . Str::uuid() . '.jpg';
                $disk->put($photoPath, $jpgBytes, ['visibility' => 'private']);

                RegistrationDocument::create([
                    'registration_id' => $registration->id,
                    'type' => 'fotografia',
                    'version' => 1,
                    'original_name' => 'fotografia_demo.jpg',
                    'mime' => 'image/jpeg',
                    'size' => strlen($jpgBytes),
                    'path' => $photoPath,
                ]);
            }

            // 5 pruebas principales + McClelland opcional
            $this->seedEvaluations($registration, $user->id);
        });

        $this->command?->info('✔ Expediente demo de Luis David Guzman Rojas (POST-2026-0001) cargado con PDFs y 5+1 pruebas.');
    }

    protected function seedEvaluations(TalentRegistration $registration, int $actorId): void
    {
        $instruments = InstrumentVersion::with('exercises')->get()->keyBy('name');

        // 1. Inteligencia: Dominós (36/48 = 75%)
        if ($dom = $instruments->get('Test de Dominós (D-48)')) {
            $answers = [];
            foreach ($dom->exercises->sortBy('number')->values() as $idx => $ex) {
                $answers[$ex->source_id] = $idx < 36
                    ? ['first' => $ex->correct_first, 'second' => $ex->correct_second]
                    : ['first' => 0, 'second' => 0];
            }
            $raw = EvaluationData::calculateDominosScore($dom, $answers);
            $this->upsertAssignment($registration->id, $dom->id, $actorId, $answers, $raw);
        }

        // 2. Personalidad: 16 FP Forma A
        if ($fp16 = $instruments->get('Cuestionario 16 FP — Forma A')) {
            $answers = [];
            $opts = ['a', 'b', 'c'];
            foreach ($fp16->exercises->sortBy('number')->values() as $idx => $ex) {
                $answers[$ex->source_id] = $opts[$idx % 3];
            }
            $raw = EvaluationData::calculate16FpScore($fp16, $answers);
            $this->upsertAssignment($registration->id, $fp16->id, $actorId, $answers, $raw);
        }

        // 3. Habilidades Profesionales 1: Razonamiento con Símbolos (28/35 = 80%)
        if ($simb = $instruments->get('Test de Razonamiento con Símbolos')) {
            $answers = [];
            foreach ($simb->exercises->sortBy('number')->values() as $idx => $ex) {
                $correct = strtoupper((string) ($ex->correct_option ?? 'A'));
                $answers[$ex->source_id] = $idx < 28 ? $correct : ($correct === 'A' ? 'B' : 'A');
            }
            $raw = EvaluationData::calculatePercentageScore($simb, $answers);
            $this->upsertAssignment($registration->id, $simb->id, $actorId, $answers, $raw);
        }

        // 4. Habilidades Profesionales 2: Series de Números (21/25 = 84%)
        if ($series = $instruments->get('Test de Aptitud Numérica - Series de Números')) {
            $answers = [];
            foreach ($series->exercises->sortBy('number')->values() as $idx => $ex) {
                $correct = strtoupper((string) ($ex->correct_option ?? 'A'));
                $answers[$ex->source_id] = $idx < 21 ? $correct : ($correct === 'A' ? 'B' : 'A');
            }
            $raw = EvaluationData::calculatePercentageScore($series, $answers);
            $this->upsertAssignment($registration->id, $series->id, $actorId, $answers, $raw);
        }

        // 5. Habilidades Blandas
        if ($soft = $instruments->get('Formulario de Evaluación de Habilidades Blandas')) {
            $answers = [];
            foreach ($soft->exercises->sortBy('number')->values() as $idx => $ex) {
                $answers[$ex->source_id] = (string) (3 + ($idx % 3)); // valores 3, 4, 5
            }
            $raw = EvaluationData::calculateSoftSkillsScore($soft, $answers);
            $this->upsertAssignment($registration->id, $soft->id, $actorId, $answers, $raw);
        }

        // 6. Test de Liderazgo McClelland (Opcional - Datos extras)
        if ($mcc = $instruments->get('Test de Logro y Liderazgo (Motivación de McClelland)')) {
            $answers = [];
            foreach ($mcc->exercises->sortBy('number')->values() as $idx => $ex) {
                $answers[$ex->source_id] = (string) (($idx % 3 === 1) ? 5 : 4);
            }
            $raw = EvaluationData::calculateMcClellandScore($mcc, $answers);
            $this->upsertAssignment($registration->id, $mcc->id, $actorId, $answers, $raw);
        }
    }

    protected function upsertAssignment(
        string $registrationId,
        string $instrumentVersionId,
        int $actorId,
        array $answers,
        array $rawResult
    ): void {
        EvaluationAssignment::query()->updateOrCreate(
            [
                'registration_id' => $registrationId,
                'instrument_version_id' => $instrumentVersionId,
            ],
            [
                'assigned_by' => $actorId,
                'version' => 1,
                'status' => 'submitted',
                'answers' => $answers,
                'raw_result' => $rawResult,
                'submitted_at' => now(),
            ]
        );
    }

    protected function minimalPdfBytes(string $title): string
    {
        $safe = str_replace(['(', ')', '\\'], '', $title);
        $stream = "BT /F1 12 Tf 50 740 Td ({$safe}) Tj ET";
        $len = strlen($stream);

        return "%PDF-1.4\n"
            . "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n"
            . "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n"
            . "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n"
            . "4 0 obj << /Length {$len} >> stream\n{$stream}\nendstream endobj\n"
            . "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n"
            . "xref\n0 6\n0000000000 65535 f \n"
            . "trailer << /Size 6 /Root 1 0 R >>\nstartxref\n0\n%%EOF\n";
    }

    protected function minimalJpegBytes(): string
    {
        if (function_exists('imagecreatetruecolor') && function_exists('imagejpeg')) {
            $img = imagecreatetruecolor(180, 220);
            $bg = imagecolorallocate($img, 226, 232, 240);
            $fg = imagecolorallocate($img, 30, 58, 138);
            imagefill($img, 0, 0, $bg);
            imagefilledellipse($img, 90, 80, 70, 70, $fg);
            imagefilledellipse($img, 90, 190, 130, 110, $fg);
            ob_start();
            imagejpeg($img, null, 85);
            $bytes = (string) ob_get_clean();
            imagedestroy($img);
            return $bytes;
        }

        // 1x1 JPEG fallback if GD is not enabled
        return base64_decode(
            '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='
        );
    }
}
