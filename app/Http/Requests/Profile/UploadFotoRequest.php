<?php

namespace App\Http\Requests\Profile;

use Illuminate\Foundation\Http\FormRequest;

class UploadFotoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, list<string>>
     */
    public function rules(): array
    {
        return [
            'foto' => ['required', 'file', 'mimetypes:image/jpeg,image/png,image/webp,image/gif', 'max:2048'],
        ];
    }
}
