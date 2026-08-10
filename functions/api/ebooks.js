import { getSessionUser, jsonResponse } from './utils.js';

export async function onRequestGet(context) {
    const db = context.env.DB;
    try {
        const { results } = await db.prepare("SELECT * FROM ebooks ORDER BY id DESC").all();
        return jsonResponse({ ebooks: results });
    } catch (err) {
        return jsonResponse({ error: "Gagal mengambil data E-Book: " + err.message }, 500);
    }
}

export async function onRequestPost(context) {
    const db = context.env.DB;
    const r2 = context.env.R2;

    // Verifikasi login
    const user = await getSessionUser(context.request, db);
    if (!user) {
        return jsonResponse({ error: "Unauthorized. Silakan login terlebih dahulu." }, 401);
    }

    if (!r2) {
        return jsonResponse({ error: "Cloudflare R2 binding ('R2') tidak ditemukan." }, 500);
    }

    try {
        const formData = await context.request.formData();
        const title = formData.get("title");
        const file = formData.get("file");

        if (!title || !file) {
            return jsonResponse({ error: "Judul dan file E-Book wajib diisi." }, 400);
        }

        const cleanTitle = title.trim();
        if (!cleanTitle) {
            return jsonResponse({ error: "Judul E-Book tidak boleh kosong." }, 400);
        }

        // Pastikan tipenya PDF
        if (typeof file === 'string' || !file.name.toLowerCase().endsWith(".pdf")) {
            return jsonResponse({ error: "Format berkas harus berupa file PDF (.pdf)." }, 400);
        }

        // Buat nama file unik untuk di R2
        const fileExtension = ".pdf";
        const uniqueId = crypto.randomUUID();
        const fileKey = `ebooks/${uniqueId}${fileExtension}`;

        // Upload berkas ke R2
        await r2.put(fileKey, file.stream(), {
            httpMetadata: {
                contentType: "application/pdf",
                contentDisposition: `inline; filename="${encodeURIComponent(file.name)}"`
            }
        });

        // Simpan metadata ke D1
        await db.prepare("INSERT INTO ebooks (title, file_key) VALUES (?, ?)")
            .bind(cleanTitle, fileKey)
            .run();

        return jsonResponse({ success: true, message: "E-Book berhasil ditambahkan." });
    } catch (err) {
        return jsonResponse({ error: "Gagal mengunggah E-Book: " + err.message }, 500);
    }
}
