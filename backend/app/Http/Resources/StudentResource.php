<?php

declare(strict_types=1);

namespace App\Http\Resources;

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
            // Metadata only. Neither file has a URL here by design — reading one
            // needs a fresh signed link from /students/{id}/documents/{type}/link.
            'cv' => DocumentSummary::from($this->cvMedia()),
            'profile_video' => DocumentSummary::from($this->profileVideoMedia()),
            /*
             * The CV the student wrote in the CV Builder — separate from the `cv`
             * file above, which staff upload. Detail view only (the list does not
             * load it); the PDF itself comes from /students/{id}/built-cv/pdf.
             */
            'built_cv' => $this->whenLoaded('builtCv', fn (): ?array => $this->builtCv === null ? null : [
                'updated_at' => $this->builtCv->updated_at?->toIso8601String(),
            ]),
            'imported_by' => $this->whenLoaded('importedBy', fn () => $this->importedBy?->name),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
