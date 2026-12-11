<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * Where a student's CV comes from. A student has **one** CV — the PDF they (or
 * staff) uploaded, or the one they made in the CV Builder. Both may be kept;
 * `students.cv_source` says which one is theirs, and only that one is shown to
 * staff.
 */
enum CvSource: string
{
    case Uploaded = 'uploaded';
    case Built = 'built';

    /** @return list<string> */
    public static function values(): array
    {
        return array_map(fn (self $source): string => $source->value, self::cases());
    }

    public function label(): string
    {
        return match ($this) {
            self::Uploaded => 'Uploaded PDF',
            self::Built => 'Built in the CV Builder',
        };
    }
}
