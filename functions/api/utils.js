// Utilities for Cloudflare Pages Functions

export async function hashPassword(password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const passwordBuffer = new TextEncoder().encode(password);
    const importedKey = await crypto.subtle.importKey(
        "raw",
        passwordBuffer,
        { name: "PBKDF2" },
        false,
        ["deriveBits", "deriveKey"]
    );
    const saltHex = Array.from(salt).map(b => b.toString(16).padStart(2, '0')).join('');
    const derivedBits = await crypto.subtle.deriveBits(
        {
            name: "PBKDF2",
            salt: salt,
            iterations: 100000,
            hash: "SHA-256"
        },
        importedKey,
        256
    );
    const hashHex = Array.from(new Uint8Array(derivedBits)).map(b => b.toString(16).padStart(2, '0')).join('');
    return `${saltHex}:${hashHex}`;
}

export async function verifyPassword(password, storedHash) {
    if (!storedHash || !storedHash.includes(':')) return false;
    const [saltHex, hashHex] = storedHash.split(':');
    if (!saltHex || !hashHex) return false;
    const salt = new Uint8Array(saltHex.match(/.{1,2}/g).map(byte => parseInt(byte, 16)));
    const passwordBuffer = new TextEncoder().encode(password);
    const importedKey = await crypto.subtle.importKey(
        "raw",
        passwordBuffer,
        { name: "PBKDF2" },
        false,
        ["deriveBits", "deriveKey"]
    );
    const derivedBits = await crypto.subtle.deriveBits(
        {
            name: "PBKDF2",
            salt: salt,
            iterations: 100000,
            hash: "SHA-256"
        },
        importedKey,
        256
    );
    const calculatedHashHex = Array.from(new Uint8Array(derivedBits)).map(b => b.toString(16).padStart(2, '0')).join('');
    return calculatedHashHex === hashHex;
}

export function parseCookies(request) {
    const list = {};
    const cookieHeader = request.headers.get("Cookie");
    if (!cookieHeader) return list;

    cookieHeader.split(";").forEach(cookie => {
        let [name, ...rest] = cookie.split("=");
        name = name.trim();
        if (!name) return;
        const val = rest.join("=").trim();
        list[name] = decodeURIComponent(val);
    });

    return list;
}

export async function getSessionUser(request, db) {
    const cookies = parseCookies(request);
    const token = cookies.session;
    if (!token) return null;

    try {
        // Fetch session and admin from D1
        // Note: SQLite datetime('now') uses UTC, so make sure session expiry is also calculated in UTC.
        const { results } = await db.prepare(
            `SELECT a.id, a.username 
             FROM admins a 
             JOIN admin_sessions s ON a.id = s.admin_id 
             WHERE s.token = ? AND s.expires_at > datetime('now')`
        ).bind(token).all();

        if (results && results.length > 0) {
            return results[0];
        }
    } catch (e) {
        console.error("Session lookup error:", e);
    }
    return null;
}

export function jsonResponse(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            "Content-Type": "application/json"
        }
    });
}
