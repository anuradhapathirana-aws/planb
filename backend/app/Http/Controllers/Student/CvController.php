<?php

declare(strict_types=1);

namespace App\Http\Controllers\Student;

use App\Enums\CvSource;
use App\Enums\StudentDocumentType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Cv\ChooseCvSourceRequest;
use App\Http\Requests\Cv\SaveStudentCvRequest;
use App\Http\Requests\Student\UploadProfileCvRequest;
use App\Http\Resources\Student\CvLayoutResource;
use App\Http\Resources\Student\StudentCvResource;
use App\Models\Student;
use App\Models\StudentCv;
use App\Services\Cv\CvPdfService;
use App\Services\Cv\StudentCvService;
use App\Services\Cv\StudentCvSourceService;
use App\Services\Student\StudentDocumentService;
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
        private readonly StudentCvSourceService $sources,
        private readonly StudentDocumentService $documents,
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

    /** A ready-made PDF instead of a built CV. It becomes the student's CV. */
    public function upload(UploadProfileCvRequest $request): JsonResponse
    {
        $student = $this->sources->upload($this->student($request), $request->file('cv'));

        return $this->respond($this->cvs->forStudent($student), $student);
    }

    public function removeUpload(Request $request): JsonResponse
    {
        $student = $this->sources->removeUpload($this->student($request));

        return $this->respond($this->cvs->forStudent($student), $student);
    }

    /** The student's own uploaded PDF, so they can check what staff will see. */
    public function uploadFile(Request $request): Response
    {
        return $this->documents->fileResponse($this->student($request), StudentDocumentType::Cv);
    }

    /** Switch between the uploaded PDF and the built CV. */
    public function choose(ChooseCvSourceRequest $request): JsonResponse
    {
        $student = $this->sources->choose(
            $this->student($request),
            CvSource::from($request->validated('source')),
        );

        return $this->respond($this->cvs->forStudent($student), $student);
    }

    public function pdf(Request $request): Response
    {
        $student = $this->student($request);
        $cv = $student->builtCv;

        abort_if($cv === null, Response::HTTP_NOT_FOUND, 'Save your CV before downloading it.');

        return $this->pdf->download($cv, $student);
    }

    /**
     * A short-lived link to the built CV's PDF, for a client that cannot send
     * its credentials with the download — the app opens it in a browser tab.
     */
    public function pdfLink(Request $request): JsonResponse
    {
        $student = $this->student($request);

        abort_if($student->builtCv === null, Response::HTTP_NOT_FOUND, 'Save your CV before opening it.');

        return response()->json(['data' => $this->pdf->link($student)]);
    }

    /** The same for the student's own uploaded PDF. */
    public function uploadLink(Request $request): JsonResponse
    {
        $student = $this->student($request);

        abort_if($student->cvMedia() === null, Response::HTTP_NOT_FOUND, 'You have not uploaded a CV.');

        return response()->json(['data' => $this->documents->link($student, StudentDocumentType::Cv)]);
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
