<?php

declare(strict_types=1);

namespace App\Services\Cv;

use App\Enums\CvLanguageLevel;
use App\Enums\CvSectionType;
use App\Models\Student;
use App\Models\StudentCv;

/**
 * Reading and saving the one CV a student has.
 *
 * A student who has never saved gets a **draft** — an unsaved model filled in
 * from their profile — so the builder never opens on a blank page and nobody
 * types their name twice. Nothing is written until they press Save, and from
 * then on the CV's details are its own: editing the CV never changes the
 * profile, and a later profile edit never overwrites the CV.
 */
class StudentCvService
{
    /** Nearly every Plan B student is a Sri Lankan heading to the UAE. Editable. */
    private const DEFAULT_NATIONALITY = 'Sri Lankan';

    public function __construct(private readonly StudentCvSourceService $sources) {}

    public function forStudent(Student $student): StudentCv
    {
        return $student->builtCv ?? $this->draftFor($student);
    }

    /** @param  array<string, mixed>  $data  Validated by `SaveStudentCvRequest`. */
    public function save(Student $student, array $data): StudentCv
    {
        $cv = $student->builtCv()->updateOrCreate([], $this->attributes($data));

        $student->setRelation('builtCv', $cv);
        // The CV saved last is the student's CV — this one, now.
        $this->sources->builtSaved($student);

        return $cv;
    }

    /**
     * The CV as the student has it in the builder right now, never written —
     * for laying out pages they have not saved yet.
     *
     * @param  array<string, mixed>  $data  Validated by `SaveStudentCvRequest`.
     */
    public function unsaved(array $data): StudentCv
    {
        return new StudentCv($this->attributes($data));
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function attributes(array $data): array
    {
        return [
            'full_name' => $data['full_name'],
            'headline' => $data['headline'] ?? null,
            'email' => $data['email'] ?? null,
            'phone' => $data['phone'] ?? null,
            'address' => $data['address'] ?? null,
            'nationality' => $data['nationality'] ?? null,
            'date_of_birth' => $data['date_of_birth'] ?? null,
            'summary' => $data['summary'] ?? null,
            'sections' => array_map(fn (array $section): array => [
                'type' => $section['type'],
                'title' => $section['title'] ?? null,
                'items' => array_values($section['items']),
            ], array_values($data['sections'])),
        ];
    }

    private function draftFor(Student $student): StudentCv
    {
        $student->loadMissing('profession');

        $education = $student->highest_qualification === null ? [] : [[
            'title' => $student->highest_qualification,
            'organisation' => null,
            'location' => null,
            'start' => null,
            'end' => null,
            'is_current' => false,
            'details' => null,
        ]];

        // The profile records which languages, not how well — "Good" is a
        // starting point the student is shown and can change.
        $languages = array_map(fn (string $name): array => [
            'name' => $name,
            'level' => CvLanguageLevel::Good->value,
        ], array_values($student->languages_spoken ?? []));

        $cv = new StudentCv([
            'full_name' => $student->full_name,
            'headline' => $student->profession?->name,
            'email' => $student->email,
            'phone' => $student->contact_number,
            'address' => $student->address,
            'nationality' => self::DEFAULT_NATIONALITY,
            'date_of_birth' => $student->date_of_birth,
            'summary' => $student->bio,
            'sections' => [
                $this->section(CvSectionType::Experience),
                $this->section(CvSectionType::Education, $education),
                $this->section(CvSectionType::Qualifications),
                $this->section(CvSectionType::Skills),
                $this->section(CvSectionType::Languages, $languages),
            ],
        ]);

        $cv->setRelation('student', $student);

        return $cv;
    }

    /**
     * @param  list<array<string, mixed>>  $items
     * @return array{type: string, title: null, items: list<array<string, mixed>>}
     */
    private function section(CvSectionType $type, array $items = []): array
    {
        return ['type' => $type->value, 'title' => null, 'items' => $items];
    }
}
