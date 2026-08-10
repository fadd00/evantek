import { getSessionUser, jsonResponse, hashPassword } from './utils.js';

export async function onRequestGet(context) {
    const db = context.env.DB;
    
    // Verifikasi login
    const user = await getSessionUser(context.request, db);
    if (!user) {
        return jsonResponse({ error: "Unauthorized" }, 401);
    }

    try {
        const { results } = await db.prepare("SELECT id, username, created_at FROM admins ORDER BY id ASC").all();
        return jsonResponse({ admins: results });
    } catch (err) {
        return jsonResponse({ error: "Kesalahan mengambil data: " + err.message }, 500);
    }
}

export async function onRequestPost(context) {
    const db = context.env.DB;
    
    // Periksa apakah sudah ada admin di database
    let totalAdmins = 0;
    try {
        const { results } = await db.prepare("SELECT COUNT(*) as count FROM admins").all();
        totalAdmins = results[0]?.count || 0;
    } catch (e) {
        return jsonResponse({ error: "Gagal memeriksa status admin: " + e.message }, 500);
    }

    // Jika admin sudah ada, user harus login sebagai admin untuk menambah admin lain
    if (totalAdmins > 0) {
        const user = await getSessionUser(context.request, db);
        if (!user) {
            return jsonResponse({ error: "Akses ditolak. Silakan login terlebih dahulu." }, 401);
        }
    }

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

    const cleanUsername = username.trim();
    if (cleanUsername.length < 3) {
        return jsonResponse({ error: "Username harus minimal 3 karakter." }, 400);
    }

    if (password.length < 6) {
        return jsonResponse({ error: "Password harus minimal 6 karakter." }, 400);
    }

    try {
        // Periksa apakah username sudah dipakai
        const { results } = await db.prepare("SELECT id FROM admins WHERE username = ?").bind(cleanUsername).all();
        if (results && results.length > 0) {
            return jsonResponse({ error: "Username sudah terdaftar." }, 400);
        }

        const password_hash = await hashPassword(password);
        await db.prepare("INSERT INTO admins (username, password_hash) VALUES (?, ?)")
            .bind(cleanUsername, password_hash)
            .run();

        return jsonResponse({ success: true, message: "Admin berhasil ditambahkan." });
    } catch (err) {
        return jsonResponse({ error: "Gagal menyimpan admin: " + err.message }, 500);
    }
}

export async function onRequestDelete(context) {
    const db = context.env.DB;
    
    // Verifikasi login
    const user = await getSessionUser(context.request, db);
    if (!user) {
        return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const url = new URL(context.request.url);
    const id = url.searchParams.get("id");

    if (!id) {
        return jsonResponse({ error: "ID admin wajib disertakan." }, 400);
    }

    // Cegah admin menghapus dirinya sendiri
    if (parseInt(id) === user.id) {
        return jsonResponse({ error: "Anda tidak bisa menghapus akun Anda sendiri." }, 400);
    }

    try {
        await db.prepare("DELETE FROM admins WHERE id = ?").bind(id).run();
        // Hapus juga sesi admin tersebut dari database
        await db.prepare("DELETE FROM admin_sessions WHERE admin_id = ?").bind(id).run();
        return jsonResponse({ success: true, message: "Admin berhasil dihapus." });
    } catch (err) {
        return jsonResponse({ error: "Gagal menghapus admin: " + err.message }, 500);
    }
}

export async function onRequestPut(context) {
    const db = context.env.DB;
    
    // Verifikasi login
    const user = await getSessionUser(context.request, db);
    if (!user) {
        return jsonResponse({ error: "Unauthorized" }, 401);
    }

    let body;
    try {
        body = await context.request.json();
    } catch (e) {
        return jsonResponse({ error: "Format request tidak valid." }, 400);
    }

    const { id, password } = body;
    if (!id || !password) {
        return jsonResponse({ error: "ID admin dan password baru wajib diisi." }, 400);
    }

    if (password.length < 6) {
        return jsonResponse({ error: "Password harus minimal 6 karakter." }, 400);
    }

    try {
        const password_hash = await hashPassword(password);
        await db.prepare("UPDATE admins SET password_hash = ? WHERE id = ?")
            .bind(password_hash, id)
            .run();

        // Hapus sesi aktif admin tersebut agar dia harus login ulang dengan password baru
        await db.prepare("DELETE FROM admin_sessions WHERE admin_id = ?").bind(id).run();

        return jsonResponse({ success: true, message: "Password admin berhasil diperbarui. Silakan login ulang." });
    } catch (err) {
        return jsonResponse({ error: "Gagal memperbarui password: " + err.message }, 500);
    }
}

