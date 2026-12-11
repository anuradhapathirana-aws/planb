<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * The kinds of section a CV can hold. Each decides the shape of its items and
 * where the shared layout draws it: the two sidebar kinds sit under the photo,
 * everything else runs down the main column in the student's order.
 */
enum CvSectionType: string
{
    case Education = 'education';
    case Qualifications = 'qualifications';
    case Experience = 'experience';
    case Skills = 'skills';
    case Languages = 'languages';
    case References = 'references';
    case Custom = 'custom';

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    /** Every CV has these, so a student can empty them but never remove them. */
    public function isRequired(): bool
    {
        return $this === self::Education || $this === self::Qualifications;
    }

    /** A student may add several of these, each with its own title. */
    public function isRepeatable(): bool
    {
        return $this === self::Custom;
    }

    public function isSidebar(): bool
    {
        return $this === self::Skills || $this === self::Languages;
    }

    /** Dated rows with a title, a place and bullet-point lines. */
    public function hasEntryItems(): bool
    {
        return in_array($this, [self::Education, self::Qualifications, self::Experience, self::Custom], true);
    }

    /** The heading printed on the CV. A custom section prints the student's own. */
    public function heading(): string
    {
        return match ($this) {
            self::Education => 'Education',
            self::Qualifications => 'Qualifications',
            self::Experience => 'Work Experience',
            self::Skills => 'Skills',
            self::Languages => 'Languages',
            self::References => 'References',
            self::Custom => '',
        };
    }
}
