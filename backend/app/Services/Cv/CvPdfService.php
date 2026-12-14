<?php

declare(strict_types=1);

namespace App\Services\Cv;

use App\Enums\CvLanguageLevel;
use App\Enums\CvSectionType;
use App\Models\Student;
use App\Models\StudentCv;
use Barryvdh\DomPDF\Facade\Pdf;
use Barryvdh\DomPDF\PDF as DomPdfWrapper;
use Carbon\CarbonImmutable;
use DOMElement;
use Dompdf\Canvas;
use Dompdf\Frame;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

/**
 * Turns a saved CV into the one PDF layout every student shares. Built here,
 * not in a client, so the portal, the app and the admin panel all get the same
 * bytes for the same CV.
 *
 * The photo is embedded as a data URI read straight off the private disk —
 * dompdf's remote fetching stays off (its default), so the template can never
 * be made to request a URL.
 */
class CvPdfService
{
    /** @var array<int, string> */
    private const MONTHS = [1 => 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    /** Short: the link is opened the moment the app asks for it. */
    private const LINK_MINUTES = 15;

    /** As a file download — the portal and the admin panel save it. */
    public function download(StudentCv $cv, Student $student): Response
    {
        return $this->respond($cv, $student, inline: false);
    }

    /**
     * Shown in the browser rather than saved — the app opens it in an in-app
     * browser tab, which renders an inline PDF and offers its own save/share.
     */
    public function inline(StudentCv $cv, Student $student): Response
    {
        return $this->respond($cv, $student, inline: true);
    }

    /**
     * A short-lived signed link to the student's built CV as a PDF.
     *
     * The app opens it in a browser tab, which carries none of the app's
     * credentials, so the signature is the authorization — the same reasoning
     * as lesson playback. The link names the student, never the CV, and always
     * renders whatever CV they have saved when it is opened.
     *
     * @return array{url: string, expires_at: string}
     */
    public function link(Student $student): array
    {
        $expiresAt = now()->addMinutes(self::LINK_MINUTES);

        return [
            'url' => URL::temporarySignedRoute('student-cvs.pdf', $expiresAt, ['student' => $student->id]),
            'expires_at' => $expiresAt->toIso8601String(),
        ];
    }

    private function respond(StudentCv $cv, Student $student, bool $inline): Response
    {
        $pdf = $this->make($this->viewData($cv, $this->photoDataUri($student)))
            // Embeds only the glyphs used: ~1.2 MB down to tens of KB, which matters
            // for an email attachment and for a student on mobile data.
            ->setOption('enable_font_subsetting', true);

        $name = $this->fileName($cv, $student);
        $response = $inline ? $pdf->stream($name) : $pdf->download($name);

        // A CV is personal data: no shared cache may keep a copy.
        $response->headers->set('Cache-Control', 'private, no-store');

        return $response;
    }

    /**
     * Where the PDF's pages break, found by laying the CV out with the very
     * renderer and template the download uses — so the builder's preview can
     * show the pages the student will get, instead of guessing them from a
     * browser's own layout, which never quite agrees with dompdf's.
     *
     * Every block the template keeps whole (the name, a profile paragraph, an
     * entry, a referee) carries a `data-block` key the preview also uses. The
     * answer is the key of the block each page after the first begins with.
     * The sidebar is absolutely placed and never moves a page break, so the
     * photo is left out and nothing is read off disk.
     *
     * @return array{pages: int, breaks: list<string>}
     */
    public function layout(StudentCv $cv): array
    {
        $pageOf = [];

        $pdf = $this->make($this->viewData($cv, null));
        $pdf->getDomPDF()->setCallbacks([[
            'event' => 'begin_frame',
            'f' => function (Frame $frame, Canvas $canvas) use (&$pageOf): void {
                $node = $frame->get_node();

                if ($node instanceof DOMElement && $node->hasAttribute('data-block')) {
                    // A block taller than a page is drawn on several; it starts on the first.
                    $pageOf[$node->getAttribute('data-block')] ??= $canvas->get_page_number();
                }
            },
        ]]);
        $pdf->render();

        $breaks = [];
        $page = 1;

        foreach ($pageOf as $key => $blockPage) {
            if ($blockPage > $page) {
                $breaks[] = (string) $key;
                $page = $blockPage;
            }
        }

        return [
            'pages' => $pdf->getDomPDF()->getCanvas()->get_page_count(),
            'breaks' => $breaks,
        ];
    }

    /** @param  array<string, mixed>  $data */
    private function make(array $data): DomPdfWrapper
    {
        return Pdf::loadView('cv.standard', $data)
            ->setPaper('a4')
            ->setOption('default_font', 'DejaVu Sans');
    }

    public function fileName(StudentCv $cv, Student $student): string
    {
        // Keeps the name's capitals ("Nimal_Perera_CV.pdf"): this lands on an employer's desktop.
        $name = trim((string) preg_replace('/[^A-Za-z0-9]+/', '_', Str::ascii((string) ($cv->full_name ?? $student->full_name))), '_');

        return ($name === '' ? $student->student_id : $name).'_CV.pdf';
    }

    /** @return array<string, mixed> */
    private function viewData(StudentCv $cv, ?string $photo): array
    {
        $main = [];
        $sidebar = [];

        // The key is the section's place in the CV as the builder holds it, so
        // `layout()` and the preview name the same block the same way.
        foreach ($cv->sections as $index => $section) {
            $type = CvSectionType::from($section['type']);
            $items = $section['items'];

            // An empty section prints nothing — no heading over a blank space.
            if ($items === []) {
                continue;
            }

            $prepared = [
                'key' => $index,
                'type' => $type->value,
                'heading' => $type === CvSectionType::Custom ? (string) $section['title'] : $type->heading(),
                'items' => $type->hasEntryItems() ? array_map($this->entry(...), $items) : $items,
            ];

            if ($type === CvSectionType::Languages) {
                $prepared['items'] = array_map(fn (array $item): array => [
                    'name' => $item['name'],
                    'level' => CvLanguageLevel::from($item['level']),
                ], $items);
            }

            if ($type->isSidebar()) {
                $sidebar[$type->value] = $prepared;
            } else {
                $main[] = $prepared;
            }
        }

        return [
            'cv' => $cv,
            'photo' => $photo,
            'dateOfBirth' => $cv->date_of_birth?->format('j F Y'),
            'main' => $main,
            'skills' => $sidebar[CvSectionType::Skills->value] ?? null,
            'languages' => $sidebar[CvSectionType::Languages->value] ?? null,
            'summaryLines' => $this->lines($cv->summary, bullets: false),
        ];
    }

    /**
     * @param  array<string, mixed>  $item
     * @return array<string, mixed>
     */
    private function entry(array $item): array
    {
        return [
            'title' => $item['title'],
            'organisation' => $item['organisation'] ?? null,
            'location' => $item['location'] ?? null,
            'dates' => $this->dateRange($item['start'] ?? null, $item['end'] ?? null, (bool) ($item['is_current'] ?? false)),
            'bullets' => $this->lines($item['details'] ?? null, bullets: true),
        ];
    }

    private function dateRange(?string $start, ?string $end, bool $current): ?string
    {
        $from = $this->month($start);
        $to = $current ? 'Present' : $this->month($end);

        return match (true) {
            $from !== null && $to !== null => "$from – $to",
            default => $from ?? $to,
        };
    }

    private function month(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $date = CarbonImmutable::createFromFormat('!Y-m', $value);

        return $date === null ? null : self::MONTHS[$date->month].' '.$date->year;
    }

    /**
     * One printed line per typed line. For bullets, a leading "-", "*" or "•"
     * the student typed out of habit is dropped, so it never prints twice.
     *
     * @return list<string>
     */
    private function lines(?string $text, bool $bullets): array
    {
        if ($text === null) {
            return [];
        }

        $lines = array_map('trim', explode("\n", $text));

        if ($bullets) {
            $lines = array_map(fn (string $line): string => trim((string) preg_replace('/^[-*•]+\s*/u', '', $line)), $lines);
        }

        return array_values(array_filter($lines, fn (string $line): bool => $line !== ''));
    }

    private function photoDataUri(Student $student): ?string
    {
        $media = $student->photoMedia();

        if ($media === null || $media->disk !== Student::DOCUMENT_DISK) {
            return null;
        }

        $path = $media->getPath();

        if (! is_file($path)) {
            return null;
        }

        return 'data:'.$media->mime_type.';base64,'.base64_encode((string) file_get_contents($path));
    }
}
