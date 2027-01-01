// Server address, taken from your deployed index.html.
window.SUZU_API_BASE = location.port === "8080" && ["localhost", "127.0.0.1"].includes(location.hostname) ? "http://127.0.0.1:8787" : location.hostname.endsWith(".pages.dev") ? "https://suzu-oir7.onrender.com" : "";
