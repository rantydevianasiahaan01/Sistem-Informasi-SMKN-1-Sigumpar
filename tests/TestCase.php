<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    /**
     * Uji tak butuh aset Vite yang sudah di-build — tag vite di template Blade
     * akan mencari manifest.json yang tak ada di lingkungan uji.
     */
    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();
    }
}
