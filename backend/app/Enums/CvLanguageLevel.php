<?php

declare(strict_types=1);

namespace App\Enums;

/** How well a student speaks a language, as printed in the CV's sidebar. */
enum CvLanguageLevel: string
{
    case Basic = 'basic';
    case Good = 'good';
    case Fluent = 'fluent';
    case Native = 'native';

    public function label(): string
    {
        return match ($this) {
            self::Basic => 'Basic',
            self::Good => 'Good',
            self::Fluent => 'Fluent',
            self::Native => 'Native',
        };
    }

    /** Filled dots out of four, for the sidebar's level meter. */
    public function dots(): int
    {
        return match ($this) {
            self::Basic => 1,
            self::Good => 2,
            self::Fluent => 3,
            self::Native => 4,
        };
    }
}
