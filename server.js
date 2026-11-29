// Serveur des fiches CEP : Node.js seul, AUCUN "npm install" nécessaire.
// Lancer :  node server.js   puis ouvrir  http://localhost:3000
// Les fiches sont enregistrées dans data.json (même dossier).
const http = require("http"), fs = require("fs"), path = require("path");
const DIR = __dirname, DB = path.join(DIR, "data.json"), PORT = process.env.PORT || 3000;
// EN LIGNE : définis la variable ACCESS_CODE (ex. ACCESS_CODE=monCode) pour protéger les données des élèves.
const CODE = process.env.ACCESS_CODE || "";

let db = { fiches: [], school: {} };
try { db = JSON.parse(fs.readFileSync(DB, "utf8")); } catch (e) {}
const save = () => fs.writeFileSync(DB, JSON.stringify(db));

const types = { ".html": "text/html; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp" };
const send = (res, code, body, type = "application/json") => {
  res.writeHead(code, { "Content-Type": type });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const readBody = req => new Promise(ok => {
  let s = "";
  req.on("data", c => { s += c; if (s.length > 50e6) req.destroy(); });
  req.on("end", () => { try { ok(JSON.parse(s || "{}")); } catch (e) { ok({}); } });
});

http.createServer(async (req, res) => {
  const u = decodeURI(req.url.split("?")[0]);
  if (u.startsWith("/api/") && CODE && req.headers["x-code"] !== CODE) return send(res, 401, { error: "code" });

  if (u === "/api/data" && req.method === "GET") return send(res, 200, db);

  if (u === "/api/fiches" && req.method === "POST") {      // ajouter / modifier une fiche
    const f = await readBody(req);
    if (!f.id) return send(res, 400, { error: "id manquant" });
    const i = db.fiches.findIndex(x => x.id === f.id);
    if (i >= 0) db.fiches[i] = f; else db.fiches.push(f);
    save(); return send(res, 200, { ok: 1 });
  }
  if (u === "/api/fiches" && req.method === "DELETE") {    // tout supprimer
    db.fiches = []; save(); return send(res, 200, { ok: 1 });
  }
  if (u.startsWith("/api/fiches/") && req.method === "DELETE") { // supprimer une fiche
    const id = +u.split("/").pop();
    db.fiches = db.fiches.filter(x => x.id !== id); save(); return send(res, 200, { ok: 1 });
  }
  if (u === "/api/school" && req.method === "PUT") {       // infos de l'école (mode 1)
    db.school = await readBody(req); save(); return send(res, 200, { ok: 1 });
  }

  // Fichiers du dossier (la page, armoiries.png, ...)
  const f = path.normalize(path.join(DIR, u === "/" ? "fiche-inscription-cep.html" : u));
  const name = path.basename(f);
  if (!f.startsWith(DIR) || name === "data.json" || name === "server.js") return send(res, 404, "Introuvable", "text/plain");
  fs.readFile(f, (e, d) => e ? send(res, 404, "Introuvable", "text/plain")
                              : send(res, 200, d, types[path.extname(f).toLowerCase()] || "application/octet-stream"));
}).listen(PORT, () => console.log("Fiches CEP : http://localhost:" + PORT));
