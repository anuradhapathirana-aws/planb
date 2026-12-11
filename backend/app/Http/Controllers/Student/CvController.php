<?php

declare(strict_types=1);

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\Cv\SaveStudentCvRequest;
use App\Http\Resources\Student\CvLayoutResource;
use App\Http\Resources\Student\StudentCvResource;
use App\Models\Student;
use App\Models\StudentCv;
use App\Services\Cv\CvPdfService;
use App\Services\Cv\StudentCvService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * The CV Builder. Every route acts on the signed-in student's own CV and takes
 * no id, so there is no other student's CV to reach — the `student.actor`
 * middleware decides whose it is.
 */
class CvController extends Controller
{
    public function __construct(
        private readonly StudentCvService $cvs,
        private readonly CvPdfService $pdf,
    ) {}

    public function show(Request $request): JsonResponse
    {
        $student = $this->student($request);

        return $this->respond($this->cvs->forStudent($student), $student);
    }

    public function update(SaveStudentCvRequest $request): JsonResponse
    {
        $student = $this->student($request);

        return $this->respond($this->cvs->save($student, $request->validated()), $student);
    }

    /**
     * The page breaks of the CV as it stands in the builder, saved or not.
     * Nothing is written: the preview asks this as the student types.
     */
    public function layout(SaveStudentCvRequest $request): JsonResponse
    {
        $cv = $this->cvs->unsaved($request->validated());

        return response()->json(['data' => new CvLayoutResource($this->pdf->layout($cv))]);
    }

    public function pdf(Request $request): Response
    {
        $student = $this->student($request);
        $cv = $student->builtCv;

        abort_if($cv === null, Response::HTTP_NOT_FOUND, 'Save your CV before downloading it.');

        return $this->pdf->download($cv, $student);
    }

    private function respond(StudentCv $cv, Student $student): JsonResponse
    {
        $cv->setRelation('student', $student);

        return response()->json(['data' => new StudentCvResource($cv)]);
    }

    private function student(Request $request): Student
    {
        /** @var Student $student — guaranteed by the `student.actor` middleware. */
        $student = $request->user();

        return $student;
    }
}
