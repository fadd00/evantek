import { getSessionUser, jsonResponse } from './utils.js';

export async function onRequestGet(context) {
    const db = context.env.DB;
    try {
        const { results } = await db.prepare("SELECT * FROM activities ORDER BY id DESC").all();
        return jsonResponse({ activities: results });
    } catch (err) {
        return jsonResponse({ error: "Gagal mengambil data kegiatan: " + err.message }, 500);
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
        const caption = formData.get("caption");
        const file = formData.get("file");

        if (!caption || !file) {
            return jsonResponse({ error: "Deskripsi (caption) dan file foto kegiatan wajib diisi." }, 400);
        }

        const cleanCaption = caption.trim();
        if (!cleanCaption) {
            return jsonResponse({ error: "Deskripsi foto kegiatan tidak boleh kosong." }, 400);
        }

        // Tentukan ekstensi & contentType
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

        // Buat nama file unik untuk di R2
        const uniqueId = crypto.randomUUID();
        const fileKey = `activities/${uniqueId}${extension}`;

        // Upload berkas ke R2
        await r2.put(fileKey, file.stream(), {
            httpMetadata: {
                contentType: contentType,
                contentDisposition: `inline; filename="${encodeURIComponent(file.name)}"`
            }
        });

        // Simpan metadata ke D1
        await db.prepare("INSERT INTO activities (caption, file_key) VALUES (?, ?)")
            .bind(cleanCaption, fileKey)
            .run();

        return jsonResponse({ success: true, message: "Foto kegiatan berhasil ditambahkan." });
    } catch (err) {
        return jsonResponse({ error: "Gagal mengunggah foto kegiatan: " + err.message }, 500);
    }
}
