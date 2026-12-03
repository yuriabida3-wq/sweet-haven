import { json } from '../_utils.js';

export async function onRequestPost() {
    return json({ ok: true }, 200, {
        'Set-Cookie': 'sh_session=; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=0'
    });
}
