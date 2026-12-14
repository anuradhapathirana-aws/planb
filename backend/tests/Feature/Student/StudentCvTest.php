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

    // ------------------------------------------ signed links, for the app's browser

    public function test_the_app_gets_a_signed_link_that_shows_the_pdf_in_the_browser(): void
    {
        $this->asStudent()->putJson('/api/v1/student/cv', $this->validCv())->assertOk();

        $url = $this->asStudent()->getJson('/api/v1/student/cv/pdf/link')
            ->assertOk()
            ->assertJsonStructure(['data' => ['url', 'expires_at']])
            ->json('data.url');

        // A browser tab: no token, no session.
        $this->app['auth']->forgetGuards();
        $response = $this->get($url)
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        $this->assertStringStartsWith('%PDF', (string) $response->getContent());
        $this->assertStringStartsWith('inline', (string) $response->headers->get('Content-Disposition'));
        $this->assertStringContainsString('no-store', (string) $response->headers->get('Cache-Control'));
    }

    public function test_there_is_no_pdf_link_before_the_cv_is_saved(): void
    {
        $this->asStudent()->getJson('/api/v1/student/cv/pdf/link')->assertNotFound();
    }

    public function test_the_pdf_route_refuses_a_missing_or_altered_signature(): void
    {
        $this->student->builtCv()->create($this->validCv());
        $other = Student::factory()->create(['is_blocked' => false]);
        $other->builtCv()->create($this->validCv(['full_name' => 'Someone Else']));

        $this->get("/api/v1/students/{$this->student->id}/cv-pdf")->assertForbidden();

        $url = $this->asStudent()->getJson('/api/v1/student/cv/pdf/link')->json('data.url');
        $this->app['auth']->forgetGuards();

        // The signature covers the student id: pointing it at another student fails.
        $tampered = str_replace("/students/{$this->student->id}/", "/students/{$other->id}/", (string) $url);
        $this->get($tampered)->assertForbidden();
    }

    public function test_a_blocked_students_pdf_link_stops_working(): void
    {
        $this->student->builtCv()->create($this->validCv());
        $url = $this->asStudent()->getJson('/api/v1/student/cv/pdf/link')->json('data.url');

        $this->student->update(['is_blocked' => true]);
        $this->app['auth']->forgetGuards();

        $this->get($url)->assertNotFound();
    }

    public function test_the_app_gets_a_signed_link_to_its_uploaded_pdf(): void
    {
        Storage::fake(Student::DOCUMENT_DISK);
        $this->asStudent()->getJson('/api/v1/student/cv/upload/link')->assertNotFound();

        $this->asStudent()->post('/api/v1/student/cv/upload', ['cv' => $this->pdf()])->assertOk();
        // Each real request loads the student afresh; this one instance is reused.
        $this->student->refresh();

        $url = $this->asStudent()->getJson('/api/v1/student/cv/upload/link')
            ->assertOk()
            ->json('data.url');

        $this->app['auth']->forgetGuards();
        $this->get($url)->assertOk()->assertHeader('Content-Type', 'application/pdf');
    }

    // ------------------------------------------------------------------- admin

    public function test_an_admin_can_download_a_students_built_cv(): void
    {
        $this->asStudent()->putJson('/api/v1/student/cv', $this->validCv())->assertOk();
        $admin = $this->admin();

        $this->asAdmin($admin)->getJson("/api/v1/admin/students/{$this->student->id}")
            ->assertOk()
            ->assertJsonPath('data.active_cv.source', 'built')
            ->assertJsonStructure(['data' => ['active_cv' => ['updated_at']]]);

        $this->asAdmin($admin)->get("/api/v1/admin/students/{$this->student->id}/built-cv/pdf")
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

        $this->asAdmin($admin)->getJson("/api/v1/admin/students/{$this->student->id}/built-cv/pdf")
            ->assertNotFound();
    }

    // ------------------------------------------------- one CV: upload or build

    public function test_a_student_can_upload_a_pdf_and_it_becomes_their_cv(): void
    {
        Storage::fake(Student::DOCUMENT_DISK);

        $this->asStudent()->post('/api/v1/student/cv/upload', ['cv' => $this->pdf()])
            ->assertOk()
            ->assertJsonPath('data.active', 'uploaded')
            ->assertJsonPath('data.upload.has_file', true)
            ->assertJsonPath('data.upload.file_name', 'my-cv.pdf');

        $this->assertSame('uploaded', $this->student->fresh()->cv_source?->value);
    }

    public function test_only_a_pdf_can_be_uploaded(): void
    {
        Storage::fake(Student::DOCUMENT_DISK);

        $this->asStudent()->postJson('/api/v1/student/cv/upload', ['cv' => UploadedFile::fake()->image('cv.png')])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('cv');
    }

    public function test_the_cv_saved_last_is_the_cv_and_the_other_is_kept(): void
    {
        Storage::fake(Student::DOCUMENT_DISK);

        $this->asStudent()->post('/api/v1/student/cv/upload', ['cv' => $this->pdf()])->assertOk();

        $this->asStudent()->putJson('/api/v1/student/cv', $this->validCv())
            ->assertOk()
            ->assertJsonPath('data.active', 'built')
            // The uploaded PDF is set aside, not deleted.
            ->assertJsonPath('data.upload.has_file', true);
    }

    public function test_a_student_can_switch_back_to_their_upload(): void
    {
        Storage::fake(Student::DOCUMENT_DISK);
        $this->asStudent()->post('/api/v1/student/cv/upload', ['cv' => $this->pdf()])->assertOk();
        $this->asStudent()->putJson('/api/v1/student/cv', $this->validCv())->assertOk();

        $this->asStudent()->putJson('/api/v1/student/cv/active', ['source' => 'uploaded'])
            ->assertOk()
            ->assertJsonPath('data.active', 'uploaded');

        // Staff see only the CV in use: the built one is now out of their reach.
        $admin = $this->admin();
        $this->asAdmin($admin)->getJson("/api/v1/admin/students/{$this->student->id}")
            ->assertJsonPath('data.active_cv.source', 'uploaded')
            ->assertJsonPath('data.cv.has_file', true);
        $this->asAdmin($admin)->getJson("/api/v1/admin/students/{$this->student->id}/built-cv/pdf")
            ->assertNotFound();
        $this->asAdmin($admin)->getJson("/api/v1/admin/students/{$this->student->id}/documents/cv/link")
            ->assertOk();
    }

    public function test_an_uploaded_cv_set_aside_is_hidden_from_staff(): void
    {
        Storage::fake(Student::DOCUMENT_DISK);
        $this->asStudent()->post('/api/v1/student/cv/upload', ['cv' => $this->pdf()])->assertOk();
        $this->asStudent()->putJson('/api/v1/student/cv', $this->validCv())->assertOk();

        $admin = $this->admin();
        $this->asAdmin($admin)->getJson("/api/v1/admin/students/{$this->student->id}")
            ->assertJsonPath('data.active_cv.source', 'built')
            ->assertJsonPath('data.cv.has_file', false);
        $this->asAdmin($admin)->getJson("/api/v1/admin/students/{$this->student->id}/documents/cv/link")
            ->assertNotFound();
    }

    public function test_a_student_cannot_choose_a_cv_they_do_not_have(): void
    {
        $this->asStudent()->putJson('/api/v1/student/cv/active', ['source' => 'uploaded'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('source');
    }

    public function test_removing_the_upload_falls_back_to_the_built_cv(): void
    {
        Storage::fake(Student::DOCUMENT_DISK);
        $this->asStudent()->putJson('/api/v1/student/cv', $this->validCv())->assertOk();
        $this->asStudent()->post('/api/v1/student/cv/upload', ['cv' => $this->pdf()])->assertOk();

        $this->asStudent()->deleteJson('/api/v1/student/cv/upload')
            ->assertOk()
            ->assertJsonPath('data.active', 'built')
            ->assertJsonPath('data.upload.has_file', false);
    }

    public function test_a_student_can_open_their_own_upload(): void
    {
        Storage::fake(Student::DOCUMENT_DISK);
        $this->asStudent()->post('/api/v1/student/cv/upload', ['cv' => $this->pdf()])->assertOk();

        $this->asStudent()->get('/api/v1/student/cv/upload/file')
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
    }

    public function test_an_admin_upload_becomes_the_students_cv(): void
    {
        Storage::fake(Student::DOCUMENT_DISK);
        $this->asStudent()->putJson('/api/v1/student/cv', $this->validCv())->assertOk();

        $this->asAdmin($this->admin())->post("/api/v1/admin/students/{$this->student->id}/cv", ['cv' => $this->pdf()])
            ->assertOk()
            ->assertJsonPath('data.active_cv.source', 'uploaded');
    }

    public function test_the_students_list_shows_and_filters_by_cv(): void
    {
        Storage::fake(Student::DOCUMENT_DISK);
        $this->asStudent()->putJson('/api/v1/student/cv', $this->validCv())->assertOk();
        $withoutCv = Student::factory()->create();
        $admin = $this->admin();

        $this->asAdmin($admin)->getJson('/api/v1/admin/students?cv=built')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $this->student->id)
            ->assertJsonPath('data.0.active_cv.source', 'built');

        $ids = collect($this->asAdmin($admin)->getJson('/api/v1/admin/students?cv=none')->json('data'))->pluck('id');
        $this->assertTrue($ids->contains($withoutCv->id));
        $this->assertFalse($ids->contains($this->student->id));
    }

    private function admin(): User
    {
        Role::firstOrCreate(['name' => RoleName::SuperAdmin->value, 'guard_name' => 'web']);
        $admin = User::factory()->create();
        $admin->assignRole(RoleName::SuperAdmin->value);

        return $admin;
    }

    /**
     * Signs the admin in for the next requests, dropping the student a test may
     * have acted as first — guards cache their user between test requests.
     */
    private function asAdmin(User $admin): self
    {
        $this->app['auth']->forgetGuards();
        Sanctum::actingAs($admin, ['*'], 'sanctum');

        return $this;
    }

    private function pdf(): UploadedFile
    {
        return UploadedFile::fake()->createWithContent('my-cv.pdf', "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF");
    }
}
