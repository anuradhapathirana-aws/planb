<?php

declare(strict_types=1);

namespace App\Http\Requests\Cv;

use App\Enums\CvSource;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * The student picks which of their CVs is their CV. Only ever their own — the
 * route carries no id. Whether that CV exists is checked by the service.
 */
class ChooseCvSourceRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        return [
            'source' => ['required', Rule::enum(CvSource::class)],
        ];
    }
}
