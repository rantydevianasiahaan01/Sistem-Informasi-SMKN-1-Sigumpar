<?php

/*
 * Akun `admin` yang memegang semua peran (K-30), dibuat oleh AdminSeeder.
 * Dibaca lewat config() supaya tetap berfungsi setelah `php artisan config:cache`.
 */
return [
    'username' => env('ADMIN_USERNAME', 'admin'),
    'password' => env('ADMIN_PASSWORD', ''),
];
