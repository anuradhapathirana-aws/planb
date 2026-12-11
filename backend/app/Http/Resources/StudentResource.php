<?php

declare(strict_types=1);

namespace App\Http\Resources;

use App\Enums\CvSource;
use App\Models\Student;
use App\Services\Student\StudentPhotoService;
use App\Support\DocumentSummary;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Student */
class StudentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $source = $this->activeCvSource();

        return [
            'id' => $this->id,
            'student_id' => $this->student_id,
            'full_name' => $this->full_name,
            'email' => $this->email,
            'contact_number' => $this->contact_number,
            'address' => $this->address,
            'date_of_birth' => $this->date_of_birth?->toDateString(),
            'highest_qualification' => $this->highest_qualification,
            // Written by the student on their own profile, and by an admin on the
            // student form — the same 500-character plain-text field either way.
            'bio' => $this->bio,
            'industry_id' => $this->industry_id,
            'profession_id' => $this->profession_id,
            'industry' => $this->industry ? new IndustryResource($this->industry) : null,
            'profession' => $this->profession ? new ProfessionResource($this->profession) : null,
            'visa_status' => $this->visa_status?->value,
            'languages_spoken' => $this->languages_spoken ?? [],
            'is_blocked' => $this->is_blocked,
            'is_registered' => $this->isRegistered(),
            'registered_at' => $this->registered_at?->toIso8601String(),
            // A signed link, not a storage URL: only reachable by whoever was
            // allowed to load this record.
            'profile_photo_url' => app(StudentPhotoService::class)->url($this->resource),
            /*
             * The student's one CV: an uploaded PDF or the one they built in the
             * portal. Staff see only the one in use — a CV the student set aside
             * stays theirs. Uploaded: open it via a signed link from
             * /students/{id}/documents/cv/link. Built: /students/{id}/built-cv/pdf.
             */
            'active_cv' => $this->activeCv(),
            // The uploaded PDF, for the edit form's upload slot — reported only
            // while it is the CV in use. Metadata only, never a URL.
            'cv' => DocumentSummary::from($source === CvSource::Uploaded ? $this->cvMedia() : null),
            'profile_video' => DocumentSummary::from($this->profileVideoMedia()),
            'imported_by' => $this->whenLoaded('importedBy', fn () => $this->importedBy?->name),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }

    /** @return array{source: string, file_name: string|null, updated_at: string|null}|null */
    private function activeCv(): ?array
    {
        return match ($this->activeCvSource()) {
            CvSource::Uploaded => [
                'source' => CvSource::Uploaded->value,
                'file_name' => DocumentSummary::from($this->cvMedia())['file_name'],
                'updated_at' => $this->cvMedia()?->created_at?->toIso8601String(),
            ],
            CvSource::Built => [
                'source' => CvSource::Built->value,
                'file_name' => null,
                'updated_at' => $this->builtCv?->updated_at?->toIso8601String(),
            ],
            null => null,
        };
    }
}
