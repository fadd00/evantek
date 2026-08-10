import { getSessionUser, jsonResponse, verifyPassword, parseCookies } from './utils.js';

export async function onRequestGet(context) {
    const db = context.env.DB;
    try {
        const user = await getSessionUser(context.request, db);
        if (user) {
            return jsonResponse({ loggedIn: true, user });
        }
        // Periksa apakah sudah ada admin sama sekali
        const { results } = await db.prepare("SELECT COUNT(*) as count FROM admins").all();
        const totalAdmins = results[0]?.count || 0;
        return jsonResponse({ loggedIn: false, setupMode: totalAdmins === 0 });
    } catch (e) {
        return jsonResponse({ loggedIn: false, setupMode: false, error: e.message });
    }
}

export async function onRequestPost(context) {
    const db = context.env.DB;
    let body;
    try {
        body = await context.request.json();
    } catch (e) {
        return jsonResponse({ error: "Format request tidak valid." }, 400);
    }
    
    const { username, password } = body;

    if (!username || !password) {
        return jsonResponse({ error: "Username dan password wajib diisi." }, 400);
    }

    try {
        // Ambil admin berdasarkan username
        const { results } = await db.prepare("SELECT * FROM admins WHERE username = ?")
            .bind(username)
            .all();

        if (!results || results.length === 0) {
            return jsonResponse({ error: "Username atau password salah." }, 401);
        }

        const admin = results[0];
        const passwordMatch = await verifyPassword(password, admin.password_hash);
        if (!passwordMatch) {
            return jsonResponse({ error: "Username atau password salah." }, 401);
        }

        // Buat token acak yang aman
        const tokenBytes = crypto.getRandomValues(new Uint8Array(24));
        const token = Array.from(tokenBytes).map(b => b.toString(16).padStart(2, '0')).join('');

        // Tentukan kadaluwarsa (7 hari dari sekarang)
        const expiresDate = new Date();
        expiresDate.setDate(expiresDate.getDate() + 7);
        // Format ISO UTC yang kompatibel dengan fungsi datetime() di SQLite
        const expiresStr = expiresDate.toISOString().replace('T', ' ').substring(0, 19);

        // Simpan sesi ke D1
        await db.prepare("INSERT INTO admin_sessions (token, admin_id, expires_at) VALUES (?, ?, ?)")
            .bind(token, admin.id, expiresStr)
            .run();

        // Buat session cookie
        const cookieString = `session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${7 * 24 * 60 * 60}; Secure`;

        return new Response(JSON.stringify({ success: true, user: { id: admin.id, username: admin.username } }), {
            status: 200,
            headers: {
                "Content-Type": "application/json",
                "Set-Cookie": cookieString
            }
        });
    } catch (err) {
        return jsonResponse({ error: "Kesalahan database: " + err.message }, 500);
    }
}

export async function onRequestDelete(context) {
    const db = context.env.DB;
    const cookies = parseCookies(context.request);
    const token = cookies.session;

    try {
        if (token) {
            // Hapus sesi dari database D1
            await db.prepare("DELETE FROM admin_sessions WHERE token = ?").bind(token).run();
        }
    } catch (e) {
        console.error("Logout error in DB:", e);
    }

    // Hapus session cookie dari browser
    const clearCookieString = `session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0; Secure`;

    return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: {
            "Content-Type": "application/json",
            "Set-Cookie": clearCookieString
        }
    });
}
