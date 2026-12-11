<?php

declare(strict_types=1);

namespace Tests\Feature\Student;

use App\Enums\RoleName;
use App\Models\Profession;
use App\Models\Student;
use App\Models\StudentCv;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class StudentCvTest extends TestCase
{
    use RefreshDatabase;

    private Student $student;

    protected function setUp(): void
    {
        parent::setUp();

        $this->student = Student::factory()->create([
            'is_blocked' => false,
            'full_name' => 'Nimal Perera',
            'email' => 'nimal@example.com',
            'contact_number' => '+94771234567',
            'highest_qualification' => 'G.C.E. A/L',
            'bio' => 'Hard-working and reliable.',
            'languages_spoken' => ['English', 'Sinhala'],
        ]);
    }

    private function asStudent(?Student $student = null): self
    {
        Sanctum::actingAs($student ?? $this->student, ['student'], 'student');

        return $this;
    }

    /** @return array<string, mixed> */
    private function validCv(array $overrides = []): array
    {
        return array_merge([
            'full_name' => 'Nimal Perera',
            'headline' => 'Hotel Receptionist',
            'email' => 'nimal@example.com',
            'phone' => '+94 77 123 4567',
            'address' => 'Colombo, Sri Lanka',
            'nationality' => 'Sri Lankan',
            'date_of_birth' => '1999-04-12',
            'summary' => "Friendly receptionist.\nThree years in city hotels.",
            'sections' => [
                ['type' => 'experience', 'title' => null, 'items' => [[
                    'title' => 'Front Desk Agent',
                    'organisation' => 'Galle Face Hotel',
                    'location' => 'Colombo',
                    'start' => '2021-03',
                    'end' => null,
                    'is_current' => true,
                    'details' => "- Checked in 60 guests a day\n- Handled bookings",
                ]]],
                ['type' => 'education', 'title' => null, 'items' => [[
                    'title' => 'G.C.E. A/L — Commerce',
                    'organisation' => 'Royal College',
                    'start' => '2015-01',
                    'end' => '2017-12',
                ]]],
                ['type' => 'qualifications', 'title' => null, 'items' => []],
                ['type' => 'skills', 'title' => null, 'items' => [['name' => 'Customer service'], ['name' => 'MS Office']]],
                ['type' => 'languages', 'title' => null, 'items' => [['name' => 'English', 'level' => 'fluent']]],
                ['type' => 'references', 'title' => null, 'items' => [[
                    'name' => 'Mr. Silva',
                    'position' => 'Front Office Manager',
                    'organisation' => 'Galle Face Hotel',
                    'phone' => '+94 11 234 5678',
                    'email' => 'silva@example.com',
                ]]],
                ['type' => 'custom', 'title' => 'Achievements', 'items' => [['title' => 'Employee of the month']]],
            ],
        ], $overrides);
    }

    // ------------------------------------------------------------------ reading

    public function test_a_new_student_gets_a_draft_filled_from_their_profile(): void
    {
        $profession = Profession::factory()->create(['name' => 'Chef']);
        $this->student->update(['profession_id' => $profession->id, 'industry_id' => $profession->industry_id]);

        $this->asStudent()->getJson('/api/v1/student/cv')
            ->assertOk()
            ->assertJsonPath('data.is_saved', false)
            ->assertJsonPath('data.full_name', 'Nimal Perera')
            ->assertJsonPath('data.headline', 'Chef')
            ->assertJsonPath('data.phone', '+94771234567')
            ->assertJsonPath('data.summary', 'Hard-working and reliable.')
            ->assertJsonPath('data.sections.1.type', 'education')
            ->assertJsonPath('data.sections.1.items.0.title', 'G.C.E. A/L')
            ->assertJsonPath('data.sections.4.items.1.name', 'Sinhala');

        // Reading writes nothing.
        $this->assertSame(0, StudentCv::count());
    }

    public function test_the_cv_requires_a_signed_in_student(): void
    {
        $this->getJson('/api/v1/student/cv')->assertUnauthorized();
    }

    // ------------------------------------------------------------------- saving

    public function test_a_student_can_save_their_cv(): void
    {
        $this->asStudent()->putJson('/api/v1/student/cv', $this->validCv())
            ->assertOk()
            ->assertJsonPath('data.is_saved', true)
            ->assertJsonPath('data.headline', 'Hotel Receptionist')
            ->assertJsonPath('data.sections.6.title', 'Achievements');

        $cv = $this->student->builtCv()->sole();
        $this->assertSame('Front Desk Agent', $cv->sections[0]['items'][0]['title']);

        // The profile is untouched — the CV's details are its own.
        $this->assertSame('+94771234567', $this->student->fresh()->contact_number);
    }

    public function test_saving_again_updates_the_same_cv(): void
    {
        $this->asStudent()->putJson('/api/v1/student/cv', $this->validCv())->assertOk();
        $this->asStudent()->putJson('/api/v1/student/cv', $this->validCv(['headline' => 'Chef']))->assertOk();

        $this->assertSame(1, StudentCv::count());
        $this->assertSame('Chef', $this->student->builtCv()->sole()->headline);
    }

    public function test_a_current_role_drops_any_end_date(): void
    {
        $cv = $this->validCv();
        $cv['sections'][0]['items'][0]['end'] = '2020-01';

        $this->asStudent()->putJson('/api/v1/student/cv', $cv)
            ->assertOk()
            ->assertJsonPath('data.sections.0.items.0.end', null);
    }

    public function test_one_line_fields_lose_their_line_breaks_and_details_keep_theirs(): void
    {
        $this->asStudent()->putJson('/api/v1/student/cv', $this->validCv(['headline' => "Hotel\nReceptionist"]))
            ->assertOk()
            ->assertJsonPath('data.headline', 'Hotel Receptionist')
            ->assertJsonPath('data.sections.0.items.0.details', "- Checked in 60 guests a day\n- Handled bookings");
    }

    public function test_a_name_is_required(): void
    {
        $this->asStudent()->putJson('/api/v1/student/cv', $this->validCv(['full_name' => '  ']))
            ->assertStatus(422)
            ->assertJsonValidationErrors('full_name');
    }

    public function test_education_and_qualifications_cannot_be_removed(): void
    {
        $cv = $this->validCv();
        $cv['sections'] = array_values(array_filter($cv['sections'], fn ($s) => $s['type'] !== 'qualifications'));

        $this->asStudent()->putJson('/api/v1/student/cv', $cv)
            ->assertStatus(422)
            ->assertJsonValidationErrors('sections');
    }

    public function test_a_built_in_section_cannot_appear_twice(): void
    {
        $cv = $this->validCv();
        $cv['sections'][] = ['type' => 'skills', 'title' => null, 'items' => []];

        $this->asStudent()->putJson('/api/v1/student/cv', $cv)
            ->assertStatus(422)
            ->assertJsonValidationErrors('sections');
    }

    public function test_a_custom_section_needs_a_title(): void
    {
        $cv = $this->validCv();
        $cv['sections'][6]['title'] = '';

        $this->asStudent()->putJson('/api/v1/student/cv', $cv)
            ->assertStatus(422)
            ->assertJsonValidationErrors('sections.6.title');
    }

    /** The error lands on the exact row, so the form can put it under the input. */
    public function test_an_item_error_names_its_row(): void
    {
        $cv = $this->validCv();
        $cv['sections'][1]['items'][0]['title'] = '';
        $cv['sections'][4]['items'][0]['level'] = 'expert';

        $this->asStudent()->putJson('/api/v1/student/cv', $cv)
            ->assertStatus(422)
            ->assertJsonValidationErrors(['sections.1.items.0.title', 'sections.4.items.0.level']);
    }

    public function test_an_end_date_before_the_start_is_refused(): void
    {
        $cv = $this->validCv();
        $cv['sections'][1]['items'][0]['end'] = '2014-01';

        $this->asStudent()->putJson('/api/v1/student/cv', $cv)
            ->assertStatus(422)
            ->assertJsonValidationErrors('sections.1.items.0.end');
    }

    public function test_dates_must_be_a_month_and_year(): void
    {
        $cv = $this->validCv();
        $cv['sections'][1]['items'][0]['start'] = '2015-13';

        $this->asStudent()->putJson('/api/v1/student/cv', $cv)
            ->assertStatus(422)
            ->assertJsonValidationErrors('sections.1.items.0.start');
    }

    /** DejaVu Sans has no Sinhala glyphs: the PDF would print empty boxes. */
    public function test_sinhala_text_is_refused_with_a_reason(): void
    {
        $this->asStudent()->putJson('/api/v1/student/cv', $this->validCv(['headline' => 'පිළිගැනීමේ නිලධාරී']))
            ->assertStatus(422)
            ->assertJsonValidationErrors('headline');
    }

    public function test_unknown_keys_on_an_item_are_refused(): void
    {
        $cv = $this->validCv();
        $cv['sections'][3]['items'][0]['level'] = 'fluent';

        $this->asStudent()->putJson('/api/v1/student/cv', $cv)
            ->assertStatus(422)
            ->assertJsonValidationErrors('sections.3.items.0');
    }

    // --------------------------------------------------------------------- PDF

    // ------------------------------------------------------------------- layout

    public function test_a_short_cv_lays_out_on_one_page_without_saving(): void
    {
        $this->asStudent()->postJson('/api/v1/student/cv/layout', $this->validCv())
            ->assertOk()
            ->assertJsonPath('data.pages', 1)
            ->assertJsonPath('data.breaks', []);

        // Laying out is a question, not a save.
        $this->assertSame(0, StudentCv::count());
    }

    public function test_a_long_cv_names_the_block_each_new_page_starts_with(): void
    {
        $job = [
            'title' => 'Front Desk Agent',
            'organisation' => 'Galle Face Hotel',
            'start' => '2021-03',
            'is_current' => true,
            'details' => implode("\n", array_fill(0, 6, 'Checked in sixty guests a day and handled every booking')),
        ];
        $cv = $this->validCv();
        $cv['sections'][0]['items'] = array_fill(0, 10, $job);

        $layout = $this->asStudent()->postJson('/api/v1/student/cv/layout', $cv)
            ->assertOk()
            ->json('data');

        $this->assertGreaterThan(1, $layout['pages']);
        $this->assertCount($layout['pages'] - 1, $layout['breaks']);
        // Section 0 is Work Experience: page two begins with one of its jobs.
        $this->assertMatchesRegularExpression('/^0-\d+$/', $layout['breaks'][0]);
    }

    public function test_layout_validates_like_saving(): void
    {
        $this->asStudent()->postJson('/api/v1/student/cv/layout', $this->validCv(['full_name' => '']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('full_name');
    }

    public function test_a_saved_cv_downloads_as_a_pdf(): void
    {
        Storage::fake(Student::DOCUMENT_DISK);
        $this->student->addMedia(UploadedFile::fake()->image('me.jpg', 600, 600))
            ->toMediaCollection(Student::PHOTO_COLLECTION);

        $this->asStudent()->putJson('/api/v1/student/cv', $this->validCv())->assertOk();

        $response = $this->asStudent()->get('/api/v1/student/cv/pdf')
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        $this->assertStringStartsWith('%PDF', (string) $response->getContent());
        $this->assertStringContainsString('Nimal_Perera_CV.pdf', (string) $response->headers->get('Content-Disposition'));
        $this->assertStringContainsString('no-store', (string) $response->headers->get('Cache-Control'));
    }

    public function test_an_unsaved_cv_cannot_be_downloaded(): void
    {
        $this->asStudent()->getJson('/api/v1/student/cv/pdf')->assertNotFound();
    }

    // ------------------------------------------------------------------- admin

    public function test_an_admin_can_download_a_students_built_cv(): void
    {
        $this->student->builtCv()->create($this->validCv());

        Role::firstOrCreate(['name' => RoleName::SuperAdmin->value, 'guard_name' => 'web']);
        $admin = User::factory()->create();
        $admin->assignRole(RoleName::SuperAdmin->value);

        $this->actingAs($admin)->getJson("/api/v1/admin/students/{$this->student->id}")
            ->assertOk()
            ->assertJsonStructure(['data' => ['built_cv' => ['updated_at']]]);

        $this->actingAs($admin)->get("/api/v1/admin/students/{$this->student->id}/built-cv/pdf")
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
    }

    public function test_a_student_cannot_reach_the_admin_cv_download(): void
    {
        $this->student->builtCv()->create($this->validCv());

        $this->asStudent()->getJson("/api/v1/admin/students/{$this->student->id}/built-cv/pdf")
            ->assertUnauthorized();
    }

    public function test_the_admin_download_is_404_when_nothing_was_built(): void
    {
        Role::firstOrCreate(['name' => RoleName::SuperAdmin->value, 'guard_name' => 'web']);
        $admin = User::factory()->create();
        $admin->assignRole(RoleName::SuperAdmin->value);

        $this->actingAs($admin)->getJson("/api/v1/admin/students/{$this->student->id}/built-cv/pdf")
            ->assertNotFound();
    }
}
