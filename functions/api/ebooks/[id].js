import { getSessionUser, jsonResponse } from '../utils.js';

export async function onRequestDelete(context) {
    const db = context.env.DB;
    const r2 = context.env.R2;
    const { id } = context.params;

    // Verifikasi login
    const user = await getSessionUser(context.request, db);
    if (!user) {
        return jsonResponse({ error: "Unauthorized. Silakan login terlebih dahulu." }, 401);
    }

    if (!r2) {
        return jsonResponse({ error: "Cloudflare R2 binding ('R2') tidak ditemukan." }, 500);
    }

    try {
        // Ambil data file_key dari D1 terlebih dahulu
        const { results } = await db.prepare("SELECT file_key FROM ebooks WHERE id = ?").bind(id).all();
        if (!results || results.length === 0) {
            return jsonResponse({ error: "E-Book tidak ditemukan." }, 404);
        }

        const ebook = results[0];
        const fileKey = ebook.file_key;

        // Hapus data dari D1
        await db.prepare("DELETE FROM ebooks WHERE id = ?").bind(id).run();

        // Hapus file dari R2
        await r2.delete(fileKey);

        return jsonResponse({ success: true, message: "E-Book berhasil dihapus." });
    } catch (err) {
        return jsonResponse({ error: "Gagal menghapus E-Book: " + err.message }, 500);
    }
}

export async function onRequestPut(context) {
    const db = context.env.DB;
    const r2 = context.env.R2;
    const { id } = context.params;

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
        const file = formData.get("file"); // Opsional

        if (!title) {
            return jsonResponse({ error: "Judul E-Book wajib diisi." }, 400);
        }

        const cleanTitle = title.trim();

        // Ambil data file_key lama dari database
        const { results } = await db.prepare("SELECT file_key FROM ebooks WHERE id = ?").bind(id).all();
        if (!results || results.length === 0) {
            return jsonResponse({ error: "E-Book tidak ditemukan." }, 404);
        }
        
        const currentEbook = results[0];
        let fileKey = currentEbook.file_key;

        // Jika ada berkas baru diunggah, ganti di R2
        if (file && typeof file !== 'string' && file.size > 0) {
            if (!file.name.toLowerCase().endsWith(".pdf")) {
                return jsonResponse({ error: "Format berkas harus berupa file PDF (.pdf)." }, 400);
            }

            // Hapus berkas lama dari R2
            await r2.delete(fileKey);

            // Buat fileKey baru agar tidak terkena cache browser
            const uniqueId = crypto.randomUUID();
            fileKey = `ebooks/${uniqueId}.pdf`;

            // Upload berkas baru
            await r2.put(fileKey, file.stream(), {
                httpMetadata: {
                    contentType: "application/pdf",
                    contentDisposition: `inline; filename="${encodeURIComponent(file.name)}"`
                }
            });
        }

        // Update database
        await db.prepare("UPDATE ebooks SET title = ?, file_key = ? WHERE id = ?")
            .bind(cleanTitle, fileKey, id)
            .run();

        return jsonResponse({ success: true, message: "E-Book berhasil diperbarui." });
    } catch (err) {
        return jsonResponse({ error: "Gagal memperbarui E-Book: " + err.message }, 500);
    }
}

