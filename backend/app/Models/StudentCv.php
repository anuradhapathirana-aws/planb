<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A student's CV from the CV Builder. `sections` is an ordered list of
 * `{type, title, items}` whose shape `StoreStudentCvRequest` enforces — see
 * `App\Enums\CvSectionType` for what each type holds.
 *
 * Not to be confused with `Student::CV_COLLECTION`, the PDF an admin uploads.
 */
class StudentCv extends Model
{
    protected $fillable = [
        'full_name',
        'headline',
        'email',
        'phone',
        'address',
        'nationality',
        'date_of_birth',
        'summary',
        'sections',
    ];

    protected function casts(): array
    {
        return [
            'date_of_birth' => 'date',
            'sections' => 'array',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }
}
