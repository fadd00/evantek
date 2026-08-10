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
        const { results } = await db.prepare("SELECT file_key FROM gallery WHERE id = ?").bind(id).all();
        if (!results || results.length === 0) {
            return jsonResponse({ error: "Foto galeri tidak ditemukan." }, 404);
        }

        const item = results[0];
        const fileKey = item.file_key;

        // Hapus data dari D1
        await db.prepare("DELETE FROM gallery WHERE id = ?").bind(id).run();

        // Hapus file dari R2
        await r2.delete(fileKey);

        return jsonResponse({ success: true, message: "Foto galeri berhasil dihapus." });
    } catch (err) {
        return jsonResponse({ error: "Gagal menghapus foto galeri: " + err.message }, 500);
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
        const caption = formData.get("caption");
        const file = formData.get("file"); // Opsional

        if (!caption) {
            return jsonResponse({ error: "Deskripsi (caption) wajib diisi." }, 400);
        }

        const cleanCaption = caption.trim();

        // Ambil data lama dari database
        const { results } = await db.prepare("SELECT file_key FROM gallery WHERE id = ?").bind(id).all();
        if (!results || results.length === 0) {
            return jsonResponse({ error: "Foto galeri tidak ditemukan." }, 404);
        }
        
        const currentItem = results[0];
        let fileKey = currentItem.file_key;

        // Jika ada berkas baru diunggah, ganti di R2
        if (file && typeof file !== 'string' && file.size > 0) {
            const fileName = file.name.toLowerCase();
            let extension = "";
            let contentType = "application/octet-stream";

            if (fileName.endsWith(".jpg") || fileName.endsWith(".jpeg")) {
                extension = ".jpg";
                contentType = "image/jpeg";
            } else if (fileName.endsWith(".png")) {
                extension = ".png";
                contentType = "image/png";
            } else if (fileName.endsWith(".gif")) {
                extension = ".gif";
                contentType = "image/gif";
            } else if (fileName.endsWith(".webp")) {
                extension = ".webp";
                contentType = "image/webp";
            } else {
                return jsonResponse({ error: "Format berkas harus berupa gambar (.jpg, .jpeg, .png, .gif, .webp)." }, 400);
            }

            // Hapus berkas lama dari R2
            await r2.delete(fileKey);

            // Buat fileKey baru agar tidak terkena cache browser
            const uniqueId = crypto.randomUUID();
            fileKey = `gallery/${uniqueId}${extension}`;

            // Upload berkas baru
            await r2.put(fileKey, file.stream(), {
                httpMetadata: {
                    contentType: contentType,
                    contentDisposition: `inline; filename="${encodeURIComponent(file.name)}"`
                }
            });
        }

        // Update database
        await db.prepare("UPDATE gallery SET caption = ?, file_key = ? WHERE id = ?")
            .bind(cleanCaption, fileKey, id)
            .run();

        return jsonResponse({ success: true, message: "Foto galeri berhasil diperbarui." });
    } catch (err) {
        return jsonResponse({ error: "Gagal memperbarui foto galeri: " + err.message }, 500);
    }
}

