<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">

    <title inertia>SMKN 1 Sigumpar</title>

    {{-- Favicon disamakan dengan proyek lama --}}
    <link rel="icon" type="image/jpeg" href="/images/logo.jpeg">

    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.tsx'])
    @inertiaHead
</head>
<body class="min-h-screen bg-slate-50 text-slate-900 antialiased">
    @inertia
</body>
</html>
