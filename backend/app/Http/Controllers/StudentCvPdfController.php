<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Models\Student;
use App\Services\Cv\CvPdfService;
use Symfony\Component\HttpFoundation\Response;

/**
 * Serves a student's built CV as a PDF through a signed link.
 *
 * No session or token: the app opens this in a browser tab, which carries
 * neither. The `signed` middleware is the authorization, and the only way to
 * get a signature is `GET /student/cv/pdf/link` as that student. A soft-deleted
 * student does not bind, so their link 404s; so does a blocked one's.
 */
class StudentCvPdfController extends Controller
{
    public function __construct(private readonly CvPdfService $pdf) {}

    public function __invoke(Student $student): Response
    {
        $cv = $student->builtCv;

        // A block landing after the link was issued ends it, as it ends the token.
        abort_if($cv === null || $student->is_blocked, Response::HTTP_NOT_FOUND);

        return $this->pdf->inline($cv, $student);
    }
}
