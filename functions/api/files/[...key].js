export async function onRequestGet(context) {
    const r2 = context.env.R2;
    if (!r2) {
        return new Response("R2 binding ('R2') tidak dikonfigurasi.", { status: 500 });
    }

    const keyArray = context.params.key;
    if (!keyArray || keyArray.length === 0) {
        return new Response("Nama berkas (key) tidak dispesifikasikan.", { status: 400 });
    }

    // Gabungkan array untuk mendapatkan full key di R2 (misal: "ebooks/123.pdf")
    const fileKey = keyArray.join('/');

    try {
        const object = await r2.get(fileKey);
        if (!object) {
            return new Response("Berkas tidak ditemukan.", { status: 404 });
        }

        const headers = new Headers();
        // Salin metadata HTTP dari R2 jika ada (misal: Content-Type)
        object.writeHttpMetadata(headers);
        headers.set("etag", object.httpEtag);
        
        // Cache berkas selama 1 hari untuk optimalisasi performa
        headers.set("Cache-Control", "public, max-age=86400");

        // Fallback jika Content-Type belum terdefinisi di R2
        if (!headers.has("content-type")) {
            const lowerKey = fileKey.toLowerCase();
            if (lowerKey.endsWith(".pdf")) {
                headers.set("content-type", "application/pdf");
            } else if (lowerKey.endsWith(".jpg") || lowerKey.endsWith(".jpeg")) {
                headers.set("content-type", "image/jpeg");
            } else if (lowerKey.endsWith(".png")) {
                headers.set("content-type", "image/png");
            } else if (lowerKey.endsWith(".gif")) {
                headers.set("content-type", "image/gif");
            } else if (lowerKey.endsWith(".webp")) {
                headers.set("content-type", "image/webp");
            } else {
                headers.set("content-type", "application/octet-stream");
            }
        }

        return new Response(object.body, { headers });
    } catch (err) {
        return new Response("Gagal mengambil file: " + err.message, { status: 500 });
    }
}
