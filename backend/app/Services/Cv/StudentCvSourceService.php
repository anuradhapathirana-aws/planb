<?php

declare(strict_types=1);

namespace App\Services\Cv;

use App\Enums\CvSource;
use App\Enums\StudentDocumentType;
use App\Models\Student;
use App\Services\Student\StudentDocumentService;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\ValidationException;

/**
 * A student has one CV: an uploaded PDF, or the one built in the CV Builder.
 *
 * Both may be kept — a student who uploads a PDF does not lose the CV they
 * spent an evening building, and can switch back — but `students.cv_source`
 * names the one that is theirs, and staff only ever see that one. The rule is
 * "the last one saved or uploaded is the CV", plus an explicit switch.
 *
 * Every write that adds or removes either kind of CV goes through here, for the
 * student and for staff alike, so the column never drifts from the files.
 */
class StudentCvSourceService
{
    public function __construct(private readonly StudentDocumentService $documents) {}

    /** A new PDF replaces any earlier one and becomes the CV. */
    public function upload(Student $student, UploadedFile $file): Student
    {
        $student = $this->documents->attach($student, StudentDocumentType::Cv, $file);

        return $this->set($student, CvSource::Uploaded);
    }

    /** Removing the PDF falls back to the built CV, when there is one. */
    public function removeUpload(Student $student): Student
    {
        $student = $this->documents->remove($student, StudentDocumentType::Cv);

        return $this->set($student, $student->builtCv()->exists() ? CvSource::Built : null);
    }

    /** Saving in the CV Builder makes the built CV the student's CV. */
    public function builtSaved(Student $student): Student
    {
        return $this->set($student, CvSource::Built);
    }

    /** The student switches between the two they have. */
    public function choose(Student $student, CvSource $source): Student
    {
        $exists = match ($source) {
            CvSource::Uploaded => $student->cvMedia() !== null,
            CvSource::Built => $student->builtCv()->exists(),
        };

        if (! $exists) {
            throw ValidationException::withMessages([
                'source' => $source === CvSource::Uploaded
                    ? 'Upload a PDF before choosing it as your CV.'
                    : 'Save your CV in the CV Builder before choosing it.',
            ]);
        }

        return $this->set($student, $source);
    }

    private function set(Student $student, ?CvSource $source): Student
    {
        $student->forceFill(['cv_source' => $source])->save();

        return $student;
    }
}
