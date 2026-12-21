#!/usr/bin/env sh
set -eu

PORT="${APP_PORT:-7101}"

echo "Menunggu PostgreSQL di ${DB_HOST:-host.docker.internal}:${DB_PORT:-5432}..."
until php -r "try { new PDO('pgsql:host=' . getenv('DB_HOST') . ';port=' . (getenv('DB_PORT') ?: '5432') . ';dbname=' . getenv('DB_DATABASE'), getenv('DB_USERNAME'), getenv('DB_PASSWORD')); exit(0); } catch (Throwable \$e) { exit(1); }"; do
    sleep 2
done

echo "Sinkronisasi skema database (.delcom-models)..."
npm --prefix /var/www/html/.delcom-models run db:sync

if [ "${AUTO_SEED:-true}" = "true" ]; then
    echo "Menjalankan seeder master (.delcom-models)..."
    npm --prefix /var/www/html/.delcom-models run db:seed || true
fi

if [ -z "${APP_KEY:-}" ]; then
    echo "Generating APP_KEY..."
    php artisan key:generate --force
fi

if [ ! -L /var/www/html/public/storage ]; then
    php artisan storage:link || true
fi

if [ "${SEED_DEMO:-false}" = "true" ]; then
    echo "Menjalankan DemoUserSeeder..."
    php artisan db:seed --class=DemoUserSeeder --force || true
fi

echo "Menjalankan Laravel server di 0.0.0.0:${PORT}..."
exec php artisan serve --host=0.0.0.0 --port="${PORT}" --no-reload
