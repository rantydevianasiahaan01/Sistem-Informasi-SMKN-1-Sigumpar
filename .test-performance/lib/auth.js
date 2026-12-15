import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL, DEMO_PASSWORD } from './config.js';

function extractCookieValue(res, cookieName) {
    const cookieJar = http.cookieJar();
    const cookies = cookieJar.cookiesForURL(BASE_URL);
    const values = cookies[cookieName];
    if (values && values.length > 0) {
        return decodeURIComponent(values[0]);
    }
    const setCookieHeader = res.headers['Set-Cookie'] || res.headers['set-cookie'];
    if (typeof setCookieHeader === 'string') {
        const match = setCookieHeader.match(new RegExp(`${cookieName}=([^;]+)`));
        if (match && match[1]) {
            return decodeURIComponent(match[1]);
        }
    }
    return '';
}

export function loginWithCsrf(username, password = DEMO_PASSWORD) {
    const loginPage = http.get(`${BASE_URL}/login`, {
        tags: { endpoint: 'login_page' },
    });

    const xsrfToken = extractCookieValue(loginPage, 'XSRF-TOKEN');

    const loginRes = http.post(
        `${BASE_URL}/login`,
        JSON.stringify({ username, password }),
        {
            headers: {
                'Content-Type': 'application/json',
                Accept: 'text/html, application/xhtml+xml',
                'X-XSRF-TOKEN': xsrfToken,
            },
            tags: { endpoint: 'login_submit' },
        },
    );

    const ok = check(loginRes, {
        'login berhasil (status 200/302)': (r) => r.status === 200 || r.status === 302,
        'tidak kembali ke /login': (r) => !String(r.url).endsWith('/login'),
    });

    return ok;
}

export function getPage(path, tagName) {
    const res = http.get(`${BASE_URL}${path}`, {
        tags: { endpoint: tagName },
    });

    check(res, {
        [`GET ${path} status 200`]: (r) => r.status === 200,
    });

    return res;
}
