<?php

declare(strict_types=1);

namespace App\Http\Requests\Cv;

use App\Enums\CvLanguageLevel;
use App\Enums\CvSectionType;
use App\Support\PlainText;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * The whole CV, saved in one PUT. Mirrored by `studentCvSchema` in
 * `shared/src/schemas/cv.ts`; this stays the enforcement point.
 *
 * The rules for an item depend on its section's type, so they are built per
 * index from the input rather than as one wildcard set. A 422 then names the
 * exact row (`sections.2.items.0.title`) and the form puts it under that input.
 *
 * Everything here is printed as text — escaped in the PDF view, never rendered
 * as markup anywhere — so no HTML sanitising is needed, only cleaning.
 */
class SaveStudentCvRequest extends FormRequest
{
    public const MAX_SECTIONS = 12;

    public const MAX_CUSTOM_SECTIONS = 5;

    public const MAX_ITEMS = 15;

    /** Skills are one-word tags, so a section holds more of them. */
    public const MAX_SKILLS = 30;

    public const SUMMARY_MAX_CHARS = 1000;

    public const DETAILS_MAX_CHARS = 1500;

    /** Free text that keeps its line breaks: each line of `details` is one bullet. */
    private const MULTILINE_KEYS = ['summary', 'details'];

    /** Year and month, as a browser's `<input type="month">` sends it. */
    private const MONTH_PATTERN = '/^\d{4}-(0[1-9]|1[0-2])$/';

    public function authorize(): bool
    {
        return true;
    }

    /**
     * Cleans every string before the rules measure it (see `PlainText`), and
     * flattens line breaks out of the one-line fields. A row marked "current"
     * has no end date, so a stale one left in the form is dropped here rather
     * than failing the save.
     */
    protected function prepareForValidation(): void
    {
        $this->replace($this->cleanValue($this->all()));

        $sections = $this->input('sections');

        if (! is_array($sections)) {
            return;
        }

        foreach ($sections as $s => $section) {
            if (! is_array($section) || ! is_array($section['items'] ?? null)) {
                continue;
            }

            foreach ($section['items'] as $i => $item) {
                if (is_array($item) && ($item['is_current'] ?? false) === true) {
                    $sections[$s]['items'][$i]['end'] = null;
                }
            }
        }

        $this->merge(['sections' => $sections]);
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        $text = fn (int $max): array => ['nullable', 'string', 'max:'.$max, $this->printable()];

        $rules = [
            'full_name' => ['required', 'string', 'max:255', $this->printable()],
            'headline' => $text(120),
            'email' => ['nullable', 'string', 'email', 'max:255'],
            'phone' => $text(40),
            'address' => $text(255),
            'nationality' => $text(80),
            'date_of_birth' => ['nullable', 'date_format:Y-m-d', 'before:today'],
            'summary' => $text(self::SUMMARY_MAX_CHARS),
            'sections' => ['present', 'array', 'max:'.self::MAX_SECTIONS],
            'sections.*' => ['array:type,title,items'],
            'sections.*.type' => ['required', Rule::enum(CvSectionType::class)],
            'sections.*.items' => ['present', 'array'],
        ];

        foreach ((array) $this->input('sections', []) as $s => $section) {
            $type = is_array($section) ? CvSectionType::tryFrom((string) ($section['type'] ?? '')) : null;

            if ($type === null) {
                continue;
            }

            $rules["sections.$s.title"] = $type === CvSectionType::Custom
                ? ['required', 'string', 'max:60', $this->printable()]
                : ['prohibited'];

            $rules["sections.$s.items"] = [
                'present',
                'array',
                'max:'.($type === CvSectionType::Skills ? self::MAX_SKILLS : self::MAX_ITEMS),
            ];

            $rules += $this->itemRules("sections.$s.items.*", $type, $text);
        }

        return $rules;
    }

    /**
     * @param  Closure(int): array<int, mixed>  $text
     * @return array<string, array<int, mixed>>
     */
    private function itemRules(string $prefix, CvSectionType $type, Closure $text): array
    {
        if ($type->hasEntryItems()) {
            return [
                $prefix => ['array:title,organisation,location,start,end,is_current,details'],
                "$prefix.title" => ['required', 'string', 'max:150', $this->printable()],
                "$prefix.organisation" => $text(150),
                "$prefix.location" => $text(100),
                "$prefix.start" => ['nullable', 'string', 'regex:'.self::MONTH_PATTERN],
                "$prefix.end" => ['nullable', 'string', 'regex:'.self::MONTH_PATTERN],
                "$prefix.is_current" => ['boolean'],
                "$prefix.details" => $text(self::DETAILS_MAX_CHARS),
            ];
        }

        return match ($type) {
            CvSectionType::Skills => [
                $prefix => ['array:name'],
                "$prefix.name" => ['required', 'string', 'max:60', $this->printable()],
            ],
            CvSectionType::Languages => [
                $prefix => ['array:name,level'],
                "$prefix.name" => ['required', 'string', 'max:40', $this->printable()],
                "$prefix.level" => ['required', Rule::enum(CvLanguageLevel::class)],
            ],
            CvSectionType::References => [
                $prefix => ['array:name,position,organisation,phone,email'],
                "$prefix.name" => ['required', 'string', 'max:120', $this->printable()],
                "$prefix.position" => $text(120),
                "$prefix.organisation" => $text(150),
                "$prefix.phone" => $text(40),
                "$prefix.email" => ['nullable', 'string', 'email', 'max:255'],
            ],
            default => [],
        };
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'full_name.required' => 'Enter your full name.',
            'sections.*.title.required' => 'Give this section a title.',
            'sections.*.items.*.title.required' => 'Fill in the title, or remove this line.',
            'sections.*.items.*.name.required' => 'Fill in the name, or remove this line.',
            'sections.*.items.*.level.required' => 'Choose a level.',
            'sections.*.items.*.start.regex' => 'Choose a month and year.',
            'sections.*.items.*.end.regex' => 'Choose a month and year.',
            'date_of_birth.before' => 'Enter a date in the past.',
        ];
    }

    /**
     * What the array syntax cannot say: which sections must exist and how many
     * of each, and that a row does not end before it starts.
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $sections = (array) $this->input('sections', []);
                $types = array_map(fn (array $section): string => $section['type'], $sections);
                $counts = array_count_values($types);

                foreach (CvSectionType::cases() as $type) {
                    $count = $counts[$type->value] ?? 0;

                    if ($type->isRequired() && $count === 0) {
                        $validator->errors()->add('sections', "Your CV needs a {$type->heading()} section.");
                    }

                    if (! $type->isRepeatable() && $count > 1) {
                        $validator->errors()->add('sections', "Your CV can only have one {$type->heading()} section.");
                    }
                }

                if (($counts[CvSectionType::Custom->value] ?? 0) > self::MAX_CUSTOM_SECTIONS) {
                    $validator->errors()->add(
                        'sections',
                        'You can add up to '.self::MAX_CUSTOM_SECTIONS.' sections of your own.',
                    );
                }

                foreach ($sections as $s => $section) {
                    foreach ($section['items'] as $i => $item) {
                        $start = $item['start'] ?? null;
                        $end = $item['end'] ?? null;

                        // `Y-m` strings sort the same as the dates they name.
                        if (is_string($start) && is_string($end) && $end < $start) {
                            $validator->errors()->add("sections.$s.items.$i.end", 'The end date is before the start date.');
                        }
                    }
                }
            },
        ];
    }

    /**
     * The PDF is set in DejaVu Sans, which has no Sinhala or Tamil letters —
     * they would print as empty boxes, silently. UAE employers read English
     * CVs, so the builder asks for English and this says so up front.
     */
    private function printable(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            if (! is_string($value)) {
                return;
            }

            if (! PlainText::isValidUtf8($value)) {
                $fail('This text contains characters we cannot store. Please retype it.');

                return;
            }

            if (preg_match('/[\x{0B80}-\x{0BFF}\x{0D80}-\x{0DFF}]/u', $value) === 1) {
                $fail('Write your CV in English. Sinhala and Tamil letters cannot be printed on it.');
            }
        };
    }

    private function cleanValue(mixed $value, ?string $key = null): mixed
    {
        if (is_array($value)) {
            $cleaned = [];

            foreach ($value as $k => $v) {
                $cleaned[$k] = $this->cleanValue($v, is_string($k) ? $k : $key);
            }

            return $cleaned;
        }

        if (! is_string($value)) {
            return $value;
        }

        $value = PlainText::clean($value);

        if ($value !== null && ! in_array($key, self::MULTILINE_KEYS, true) && PlainText::isValidUtf8($value)) {
            $value = (string) preg_replace('/\s*\n\s*/', ' ', $value);
        }

        return $value;
    }
}
