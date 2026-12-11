<?php

declare(strict_types=1);

namespace App\Http\Resources\Student;

use App\Models\StudentCv;
use App\Services\Student\StudentPhotoService;
use App\Support\DocumentSummary;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The signed-in student's CV, as the builder edits it.
 *
 * `is_saved` is false for the draft filled in from the profile: the client
 * shows it as unsaved and the PDF endpoint refuses it until it is saved.
 * `photo_url` is the profile photo's signed link — the CV uses that photo, and
 * a changed profile photo shows up on the CV straight away.
 *
 * @mixin StudentCv
 */
class StudentCvResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'is_saved' => $this->exists,
            'full_name' => $this->full_name,
            'headline' => $this->headline,
            'email' => $this->email,
            'phone' => $this->phone,
            'address' => $this->address,
            'nationality' => $this->nationality,
            'date_of_birth' => $this->date_of_birth?->toDateString(),
            'summary' => $this->summary,
            'sections' => $this->sections,
            'photo_url' => app(StudentPhotoService::class)->url($this->student),
            'updated_at' => $this->exists ? $this->updated_at?->toIso8601String() : null,
            /*
             * The student has one CV: this built one or an uploaded PDF. `active`
             * says which is theirs (null: neither yet); `upload` describes the
             * PDF, kept even while the built CV is the active one. No URL — the
             * file comes from GET /student/cv/upload/file.
             */
            'active' => $this->student->activeCvSource()?->value,
            'upload' => DocumentSummary::from($this->student->cvMedia()),
        ];
    }
}
