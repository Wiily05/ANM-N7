
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_DIR = path.join(__dirname, "dist");
const HOST = "127.0.0.1";
const PORT = 8000;

const MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".ico": "image/x-icon",
    ".woff": "font/woff",
    ".woff2": "font/woff2"
};

// Kiểm tra thư mục build của Vite
if (!fs.existsSync(path.join(ROOT_DIR, "index.html"))) {
    console.error("Chưa tìm thấy dist/index.html.");
    console.error("Hãy chạy lệnh: npm run build");
    process.exit(1);
}

const server = http.createServer((req, res) => {
    if (!["GET", "HEAD"].includes(req.method)) {
        res.writeHead(405);
        return res.end("Method Not Allowed");
    }

    let pathname;

    try {
        pathname = decodeURIComponent(
            new URL(req.url, `http://${HOST}:${PORT}`).pathname
        );
    } catch {
        res.writeHead(400);
        return res.end("Bad Request");
    }

    const requestedPath = path.resolve(ROOT_DIR, `.${pathname}`);
    const relativePath = path.relative(ROOT_DIR, requestedPath);

    // Ngăn truy cập ra ngoài thư mục dist
    if (
        relativePath.startsWith("..") ||
        path.isAbsolute(relativePath)
    ) {
        res.writeHead(403);
        return res.end("Forbidden");
    }

    let filePath = requestedPath;

    // Chỉ fallback về index.html cho các đường dẫn giao diện
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        if (path.extname(pathname)) {
            res.writeHead(404);
            return res.end("Not Found");
        }

        filePath = path.join(ROOT_DIR, "index.html");
    }

    const contentType =
        MIME_TYPES[path.extname(filePath).toLowerCase()] ||
        "application/octet-stream";

    res.writeHead(200, {
        "Content-Type": contentType,
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "Cache-Control": "no-cache"
    });

    if (req.method === "HEAD") {
        return res.end();
    }

    fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, HOST, () => {
    console.log(`RSA Mail ready at http://${HOST}:${PORT}`);
});
