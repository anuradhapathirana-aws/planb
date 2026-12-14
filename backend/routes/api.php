<?php

declare(strict_types=1);

use App\Enums\StudentDocumentType;
use App\Http\Controllers\Admin\AuthController;
use App\Http\Controllers\Admin\ChecklistItemController;
use App\Http\Controllers\Admin\CompanySettingController;
use App\Http\Controllers\Admin\CourseCategoryController;
use App\Http\Controllers\Admin\CourseOrderController;
use App\Http\Controllers\Admin\CoursePaperController;
use App\Http\Controllers\Admin\CourseProgrammeController;
use App\Http\Controllers\Admin\CourseVideoController;
use App\Http\Controllers\Admin\HomeBannerController;
use App\Http\Controllers\Admin\IndustryController;
use App\Http\Controllers\Admin\OrderController;
use App\Http\Controllers\Admin\ProfessionController;
use App\Http\Controllers\Admin\ServiceController;
use App\Http\Controllers\Admin\ServicePurchaseController;
use App\Http\Controllers\Admin\SiteHeroSlideController;
use App\Http\Controllers\Admin\StudentManagementController;
use App\Http\Controllers\Admin\TeamMemberController;
use App\Http\Controllers\BunnyStreamWebhookController;
use App\Http\Controllers\CheckoutRedirectController;
use App\Http\Controllers\CourseVideoPlaybackController;
use App\Http\Controllers\PaymentReceiptController;
use App\Http\Controllers\PaymentWebhookController;
use App\Http\Controllers\StudentCvPdfController;
use App\Http\Controllers\StudentDocumentController;
use App\Http\Controllers\StudentPhotoController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1/admin')->group(function () {
    // Public (unauthenticated) admin-auth endpoints.
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:6,1');
    // The uploaded logo, for the sign-in page. Branding only — nothing private.
    Route::get('/branding', [CompanySettingController::class, 'branding'])->middleware('throttle:60,1');
    Route::get('/unlock/{user}', [AuthController::class, 'unlock'])
        ->name('admin.unlock')
        ->middleware('signed');

    /*
     * Authenticated admin panel endpoints (Sanctum SPA cookie session).
     *
     * `admin.actor` is not redundant with `auth:sanctum`: Sanctum's stateful
     * branch checks one global guard list, so it rejects a signed-in *student*
     * that the guard alone would let through. See backend/CLAUDE.md §1.
     */
    Route::middleware(['auth:sanctum', 'admin.actor'])->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);

        Route::get('/students/stats', [StudentManagementController::class, 'stats']);
        Route::get('/students/next-id', [StudentManagementController::class, 'nextId']);
        Route::post('/students/import', [StudentManagementController::class, 'import']);
        Route::post('/students/{student}/block', [StudentManagementController::class, 'block']);
        Route::post('/students/{student}/unblock', [StudentManagementController::class, 'unblock']);
        Route::post('/students/{student}/photo', [StudentManagementController::class, 'uploadPhoto']);
        Route::delete('/students/{student}/photo', [StudentManagementController::class, 'deletePhoto']);
        Route::post('/students/{student}/cv', [StudentManagementController::class, 'uploadCv']);
        Route::delete('/students/{student}/cv', [StudentManagementController::class, 'deleteCv']);
        Route::post('/students/{student}/profile-video', [StudentManagementController::class, 'uploadProfileVideo']);
        Route::delete('/students/{student}/profile-video', [StudentManagementController::class, 'deleteProfileVideo']);
        // The CV the student wrote in the CV Builder, rendered as its PDF.
        Route::get('/students/{student}/built-cv/pdf', [StudentManagementController::class, 'builtCvPdf'])
            ->middleware('throttle:20,1');
        // Mints the signed link the browser then opens; the bytes come from the
        // unguarded signed route below, for the reason explained on it.
        Route::get('/students/{student}/documents/{document}/link', [StudentManagementController::class, 'documentLink'])
            ->whereIn('document', StudentDocumentType::values());
        Route::apiResource('students', StudentManagementController::class)
            ->parameters(['students' => 'student']);

        // Master data (FR-ADM-012): admin-managed industry / profession lists used by the Student form.
        Route::post('/industries/{industry}/activate', [IndustryController::class, 'activate']);
        Route::post('/industries/{industry}/deactivate', [IndustryController::class, 'deactivate']);
        Route::apiResource('industries', IndustryController::class)->except(['destroy']);

        Route::post('/professions/{profession}/activate', [ProfessionController::class, 'activate']);
        Route::post('/professions/{profession}/deactivate', [ProfessionController::class, 'deactivate']);
        Route::apiResource('professions', ProfessionController::class)->except(['destroy']);

        // Course Module content (FR-ADM-008/008a/008b): Category -> Programme -> Topic -> Video.
        Route::post('/course-categories/{category}/activate', [CourseCategoryController::class, 'activate']);
        Route::post('/course-categories/{category}/deactivate', [CourseCategoryController::class, 'deactivate']);
        // A sub-category's own uploaded icon (parents use the fixed icon list).
        Route::post('/course-categories/{category}/icon-image', [CourseCategoryController::class, 'uploadIconImage']);
        Route::delete('/course-categories/{category}/icon-image', [CourseCategoryController::class, 'deleteIconImage']);
        // The order a category's own courses are taken in ("Course 1, Course 2…").
        Route::get('/course-categories/{category}/course-order', [CourseOrderController::class, 'show']);
        Route::put('/course-categories/{category}/course-order', [CourseOrderController::class, 'update']);
        Route::apiResource('course-categories', CourseCategoryController::class)
            ->parameters(['course-categories' => 'category']);

        // Topics and videos have no endpoints of their own: the Course form saves
        // the whole tree through the programme, which keeps a partly-saved course
        // impossible. Only the lesson *files* are handled per video.
        Route::post('/course-programmes/{programme}/thumbnail', [CourseProgrammeController::class, 'uploadThumbnail']);
        Route::delete('/course-programmes/{programme}/thumbnail', [CourseProgrammeController::class, 'deleteThumbnail']);
        Route::post('/course-programmes/{programme}/publish', [CourseProgrammeController::class, 'publish']);
        Route::post('/course-programmes/{programme}/unpublish', [CourseProgrammeController::class, 'unpublish']);
        Route::apiResource('course-programmes', CourseProgrammeController::class)
            ->parameters(['course-programmes' => 'programme']);

        // Q&A paper (FR-ADM-008c): a singleton under its programme, saved whole.
        Route::get('/course-programmes/{programme}/paper', [CoursePaperController::class, 'show']);
        Route::put('/course-programmes/{programme}/paper', [CoursePaperController::class, 'update']);
        Route::delete('/course-programmes/{programme}/paper', [CoursePaperController::class, 'destroy']);

        Route::post('/course-videos/{video}/file', [CourseVideoController::class, 'uploadFile']);
        /*
         * Bunny Stream path: the browser asks for an upload ticket, pushes the
         * file straight to Bunny, then reports back. `uploadFile` above stays for
         * local development, where there is no Bunny library to upload to.
         */
        Route::post('/course-videos/{video}/upload-ticket', [CourseVideoController::class, 'uploadTicket']);
        Route::post('/course-videos/{video}/upload-complete', [CourseVideoController::class, 'completeUpload']);
        Route::get('/course-videos/{video}/processing-status', [CourseVideoController::class, 'processingStatus']);
        Route::delete('/course-videos/{video}/file', [CourseVideoController::class, 'deleteFile']);
        Route::post('/course-videos/{video}/thumbnail', [CourseVideoController::class, 'uploadThumbnail']);
        Route::delete('/course-videos/{video}/thumbnail', [CourseVideoController::class, 'deleteThumbnail']);
        Route::get('/course-videos/{video}/stream', [CourseVideoController::class, 'stream']);

        /*
         * Premium services. The second thing students can buy, and it reuses the
         * order/payment layer unchanged - only fulfilment is new. Static
         * sub-routes are declared before the apiResource so `{service}` never
         * swallows them.
         */
        Route::post('/services/{service}/thumbnail', [ServiceController::class, 'uploadThumbnail']);
        Route::delete('/services/{service}/thumbnail', [ServiceController::class, 'deleteThumbnail']);
        Route::post('/services/{service}/publish', [ServiceController::class, 'publish']);
        Route::post('/services/{service}/unpublish', [ServiceController::class, 'unpublish']);
        Route::apiResource('services', ServiceController::class);

        /*
         * The delivery queue. A course purchase is finished once it is paid; a
         * service still has to be done by somebody, so each one is a job an
         * admin works through here.
         */
        Route::get('/service-purchases/stats', [ServicePurchaseController::class, 'stats']);
        Route::get('/service-purchases', [ServicePurchaseController::class, 'index']);
        Route::get('/service-purchases/{purchase}', [ServicePurchaseController::class, 'show']);
        Route::post('/service-purchases/{purchase}/status', [ServicePurchaseController::class, 'advance']);

        // Orders, payments and the bank-transfer verification queue (FR-ADM-018-021).
        Route::get('/orders/stats', [OrderController::class, 'stats']);
        Route::get('/orders', [OrderController::class, 'index']);
        Route::get('/orders/{order}', [OrderController::class, 'show']);
        // Minted on click, like student documents: the link lives 10 minutes.
        Route::get('/payments/{payment}/receipt-link', [OrderController::class, 'receiptLink']);
        Route::post('/payments/{payment}/approve', [OrderController::class, 'approve']);
        Route::post('/payments/{payment}/reject', [OrderController::class, 'reject']);

        /*
         * Arrival checklists. Two fixed phases, each saved whole:
         * `{phase}` resolves by implicit enum binding, so an unknown phase 404s
         * before the controller runs. Not a paginated resource — the admin
         * edits the entire list in one tab.
         */
        /*
         * Mobile configuration > Home banners. The student app's Home carousel,
         * an ordered collection. `reorder` is declared before the apiResource so
         * `{home_banner}` never swallows it. The image is uploaded on its own
         * endpoint so a multi-MB file does not ride along with every wording
         * tweak - which also means a new slide must exist before it can be
         * given artwork, since Media Library needs a saved model.
         */
        Route::post('/home-banners/reorder', [HomeBannerController::class, 'reorder']);
        Route::post('/home-banners/{home_banner}/image', [HomeBannerController::class, 'uploadImage']);
        Route::delete('/home-banners/{home_banner}/image', [HomeBannerController::class, 'deleteImage']);
        Route::apiResource('home-banners', HomeBannerController::class);

        /*
         * Settings > Bank Details and Settings > App Intro. One singleton row,
         * saved in two halves with different permissions: the bank account is
         * Super Admin only, branding is content work.
         */
        Route::get('/company-settings', [CompanySettingController::class, 'show']);
        Route::put('/company-settings/bank-details', [CompanySettingController::class, 'updateBankDetails']);
        Route::put('/company-settings/app-intro', [CompanySettingController::class, 'updateAppIntro']);
        Route::post('/company-settings/logo', [CompanySettingController::class, 'uploadLogo']);
        Route::delete('/company-settings/logo', [CompanySettingController::class, 'deleteLogo']);

        /*
         * Website Configuration — the public site's admin-managed content.
         * Anonymous visitors read the same three things through
         * `GET api/v1/public/site-content`, which has its own Resources: the
         * shapes here carry both language columns and editorial state, and
         * `company-settings` carries the bank account, so none of them may be
         * reused on the public route (root CLAUDE.md §16.4).
         *
         * The "About video" half of the website content is a third slice of
         * the `company_settings` singleton, beside bank details and app intro.
         *
         * `reorder` is declared before each apiResource so the `{id}` parameter
         * never swallows it. Images upload on their own endpoints, same as home
         * banner artwork — which also means a record must exist before it can be
         * given one, since Media Library needs a saved model.
         */
        Route::put('/company-settings/website', [CompanySettingController::class, 'updateWebsiteContent']);
        Route::post('/company-settings/community-poster', [CompanySettingController::class, 'uploadCommunityPoster']);
        Route::delete('/company-settings/community-poster', [CompanySettingController::class, 'deleteCommunityPoster']);
        // The hero's figures strip — shared by every slide, so not a slide field.
        Route::put('/company-settings/hero-figures', [CompanySettingController::class, 'updateHeroFigures']);

        Route::post('/site-hero-slides/reorder', [SiteHeroSlideController::class, 'reorder']);
        Route::post('/site-hero-slides/{site_hero_slide}/image', [SiteHeroSlideController::class, 'uploadImage']);
        Route::delete('/site-hero-slides/{site_hero_slide}/image', [SiteHeroSlideController::class, 'deleteImage']);
        Route::apiResource('site-hero-slides', SiteHeroSlideController::class);

        Route::post('/team-members/reorder', [TeamMemberController::class, 'reorder']);
        Route::post('/team-members/{team_member}/photo', [TeamMemberController::class, 'uploadPhoto']);
        Route::delete('/team-members/{team_member}/photo', [TeamMemberController::class, 'deletePhoto']);
        Route::apiResource('team-members', TeamMemberController::class);

        Route::get('/checklists/{phase}', [ChecklistItemController::class, 'index']);
        Route::put('/checklists/{phase}', [ChecklistItemController::class, 'update']);
    });
});

/*
 * Video playback. Sits outside /admin and outside the session guard on purpose:
 * a <video> element fetches its source without cookies, so the signature on the
 * short-lived URL is the authorization (CLAUDE.md §7.11). Same route will serve
 * the student player.
 */
Route::prefix('v1')->group(function () {
    /*
     * Gateway callbacks. Unauthenticated by necessity - the caller is the
     * gateway's server. The signature inside the payload is the authentication,
     * checked by the driver before anything is written (CLAUDE.md §7.9).
     */
    Route::post('/payments/webhook/{gateway}', PaymentWebhookController::class)
        ->name('payments.webhook')
        ->middleware('throttle:60,1');

    /*
     * Hands a student's in-app browser to the gateway's hosted checkout. Not
     * authenticated: a browser tab carries no bearer token, so the signature on
     * the URL is the authorization - the same reasoning as video playback. It
     * writes nothing and cannot settle a payment.
     */
    Route::get('/payments/checkout/{payment}', CheckoutRedirectController::class)
        ->name('payments.checkout.redirect')
        ->middleware(['signed', 'throttle:30,1']);

    // Local stand-in for a hosted checkout page; 404s in production.
    Route::get('/payments/sandbox/{payment}/confirm', [PaymentWebhookController::class, 'sandboxConfirm'])
        ->name('payments.sandbox.confirm')
        ->middleware('signed');

    Route::get('/course-videos/{video}/playback', CourseVideoPlaybackController::class)
        ->name('course-videos.playback')
        ->middleware('signed');

    /*
     * Bunny tells us a lesson finished encoding. No session or token: Bunny's
     * HMAC signature is checked in the handler, which then trusts nothing in the
     * body beyond which video to re-read, and reads the status with our own key.
     */
    Route::post('/videos/bunny/webhook', BunnyStreamWebhookController::class)
        ->name('videos.bunny.webhook')
        ->middleware('throttle:120,1');

    Route::get('/payments/{payment}/receipt', PaymentReceiptController::class)
        ->name('payments.receipt.show')
        ->middleware(['signed', 'throttle:60,1']);

    // Generous limit: an admin student list renders one of these per row.
    Route::get('/students/{student}/photo', StudentPhotoController::class)
        ->name('student-photos.show')
        ->middleware(['signed', 'throttle:300,1']);

    Route::get('/students/{student}/documents/{document}', StudentDocumentController::class)
        ->name('student-documents.show')
        ->whereIn('document', StudentDocumentType::values())
        ->middleware('signed');

    // The built CV as a PDF, for the app's browser tab. Rendering costs CPU,
    // hence the tighter limit than the stored-file routes above.
    Route::get('/students/{student}/cv-pdf', StudentCvPdfController::class)
        ->name('student-cvs.pdf')
        ->middleware(['signed', 'throttle:10,1']);
});
