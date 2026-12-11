<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The CV a student writes in the CV Builder — one per student, one shared
 * layout for everybody.
 *
 * The personal details are columns, copied from the profile the first time and
 * then the CV's own: a student may tailor the headline or phone for employers
 * without changing what Plan B holds on them. The sections are one validated
 * JSON array (`StoreStudentCvRequest`) because they are ordered, repeatable and
 * partly student-named, and nothing ever searches inside them.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('student_cvs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('full_name')->nullable();
            $table->string('headline', 120)->nullable();
            $table->string('email')->nullable();
            $table->string('phone', 40)->nullable();
            $table->string('address', 255)->nullable();
            $table->string('nationality', 80)->nullable();
            $table->date('date_of_birth')->nullable();
            $table->text('summary')->nullable();
            $table->json('sections');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('student_cvs');
    }
};
