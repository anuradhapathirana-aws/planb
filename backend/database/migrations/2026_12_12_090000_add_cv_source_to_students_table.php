<?php

declare(strict_types=1);

use App\Models\Student;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * A student has one CV: an uploaded PDF or the one built in the CV Builder.
 * Both can be kept, so the student can switch back without losing work;
 * `cv_source` records which one is theirs. Null means no CV at all.
 *
 * Indexed because the admin Students list filters on it.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('students', function (Blueprint $table): void {
            $table->string('cv_source', 16)->nullable()->after('bio')->index();
        });

        $this->backfill();
    }

    public function down(): void
    {
        Schema::table('students', function (Blueprint $table): void {
            $table->dropIndex(['cv_source']);
            $table->dropColumn('cv_source');
        });
    }

    /**
     * Students who already have a CV get the newer of the two — the rule that
     * applies from now on (the last one saved or uploaded is the CV).
     */
    private function backfill(): void
    {
        $uploads = DB::table('media')
            ->where('model_type', (new Student)->getMorphClass())
            ->where('collection_name', Student::CV_COLLECTION)
            ->pluck('created_at', 'model_id');

        $built = DB::table('student_cvs')->pluck('updated_at', 'student_id');

        foreach ($uploads->keys()->merge($built->keys())->unique() as $studentId) {
            $uploadedAt = $uploads->get($studentId);
            $builtAt = $built->get($studentId);

            $source = match (true) {
                $uploadedAt === null => 'built',
                $builtAt === null => 'uploaded',
                default => strtotime((string) $builtAt) >= strtotime((string) $uploadedAt) ? 'built' : 'uploaded',
            };

            DB::table('students')->where('id', $studentId)->update(['cv_source' => $source]);
        }
    }
};
