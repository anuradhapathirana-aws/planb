<?php

declare(strict_types=1);

namespace App\Http\Resources\Student;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Where the CV's PDF pages break, from `CvPdfService::layout()`.
 *
 * @property array{pages: int, breaks: list<string>} $resource
 */
class CvLayoutResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'pages' => $this->resource['pages'],
            // The `data-block` key of the block each page after the first begins with.
            'breaks' => $this->resource['breaks'],
        ];
    }
}
