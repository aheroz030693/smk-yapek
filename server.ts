import express, { Request, Response, NextFunction } from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const createRateLimiter = (maxRequests: number, windowMs: number) => {
  const store = new Map<string, RateLimitEntry>();

  // Periodic cleanup to keep memory bounded
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store.entries()) {
      if (now >= entry.resetAt) store.delete(key);
    }
  }, windowMs);
  if (typeof cleanupTimer.unref === "function") cleanupTimer.unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const forwarded = req.headers["x-forwarded-for"];
    const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(",")[0] || req.socket.remoteAddress || "unknown").trim();
    const now = Date.now();
    const existing = store.get(ip);

    if (!existing || now >= existing.resetAt) {
      store.set(ip, { count: 1, resetAt: now + windowMs });
      res.setHeader("X-RateLimit-Limit", String(maxRequests));
      res.setHeader("X-RateLimit-Remaining", String(maxRequests - 1));
      return next();
    }

    if (existing.count >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfterSec));
      res.setHeader("X-RateLimit-Limit", String(maxRequests));
      res.setHeader("X-RateLimit-Remaining", "0");
      return res.status(429).json({
        success: false,
        error: `Terlalu banyak permintaan. Silakan tunggu ${retryAfterSec} detik lalu coba lagi.`,
      });
    }

    existing.count += 1;
    res.setHeader("X-RateLimit-Limit", String(maxRequests));
    res.setHeader("X-RateLimit-Remaining", String(Math.max(0, maxRequests - existing.count)));
    return next();
  };
};

const isAllowedDbHost = (candidateHost: string): boolean => {
  const normalized = candidateHost.trim().toLowerCase();
  if (!normalized || normalized.length > 253) return false;

  // Reject URL schemes, paths, whitespace, or metadata endpoints
  if (/[:/?#@\s]/.test(normalized) && normalized !== "::1") return false;
  if (normalized === "169.254.169.254" || normalized.startsWith("169.254.")) return false;

  const allowed = new Set<string>(["127.0.0.1", "localhost", "::1"]);
  if (process.env.DB_HOST) {
    allowed.add(process.env.DB_HOST.trim().toLowerCase());
  }
  return allowed.has(normalized);
};

const isPathInsideDir = (targetPath: string, baseDir: string): boolean => {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  return resolvedTarget.startsWith(resolvedBase + path.sep);
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Hide server fingerprint header
  app.disable("x-powered-by");

  // Baseline HTTP security headers (iframe-safe: no X-Frame-Options)
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
    res.setHeader("X-XSS-Protection", "0");
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    next();
  });

  app.use(express.json({ limit: "6mb" }));
  app.use(express.urlencoded({ extended: true, limit: "6mb" }));

  // Clean error handler for malformed JSON bodies (no stack traces)
  app.use((err: Error & { status?: number; type?: string }, req: Request, res: Response, next: NextFunction) => {
    if (err?.type === "entity.parse.failed" || err?.status === 400) {
      return res.status(400).json({ success: false, error: "Format permintaan tidak valid." });
    }
    if (err?.type === "entity.too.large") {
      return res.status(413).json({ success: false, error: "Ukuran data permintaan melebihi batas aman (6 MB)." });
    }
    return next(err);
  });

  // Rate limiters for API protection
  const apiLimiter = createRateLimiter(60, 60_000);
  const dbTestLimiter = createRateLimiter(8, 60_000);
  const aiCameraLimiter = createRateLimiter(15, 60_000);
  app.use("/api", apiLimiter);

  // ==========================================
  // API ROUTES (Always placed before Vite)
  // ==========================================

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({
      status: "ok",
      time: new Date().toISOString(),
      appName: "SMK YAPEK Gombong Portal",
      database: "firebase-firestore",
      version: "2026.2",
    });
  });

  // ==========================================
  // SERVER-SIDE SUPER ADMIN PASSCODE AUTH (scrypt + HMAC Bearer Token)
  // Never hardcodes passwords in source code; reads SUPER_ADMIN_PASSWORD from env
  // or accepts one-time first-run claim when env is unset.
  // ==========================================
  const adminAuthLimiter = createRateLimiter(10, 60_000);
  const SESSION_SIGNING_KEY =
    process.env.ADMIN_SESSION_SECRET && process.env.ADMIN_SESSION_SECRET.length >= 16
      ? process.env.ADMIN_SESSION_SECRET
      : crypto.randomBytes(32).toString("hex");

  // In-memory claimed fallback hash (locked after first claim; env var always overrides)
  let claimedSuperAdminHash: { salt: string; hashHex: string } | null = null;

  const hashPasscodeScrypt = (plain: string, saltHex?: string) => {
    const salt = saltHex || crypto.randomBytes(16).toString("hex");
    const derived = crypto.scryptSync(plain, salt, 64);
    return { salt, hashHex: derived.toString("hex") };
  };

  const verifyPasscodeConstantTime = (plain: string, expectedSalt: string, expectedHashHex: string): boolean => {
    const derived = crypto.scryptSync(plain, expectedSalt, 64);
    const expected = Buffer.from(expectedHashHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  };

  const signAdminBearerToken = (email: string): string => {
    const payload = Buffer.from(
      JSON.stringify({
        sub: "super-admin-passcode",
        email,
        role: "Super Admin CMS",
        exp: Date.now() + 2 * 60 * 60 * 1000, // 2 hours
      })
    ).toString("base64url");
    const sig = crypto
      .createHmac("sha256", SESSION_SIGNING_KEY)
      .update(payload)
      .digest("base64url");
    return `${payload}.${sig}`;
  };

  const verifyAdminBearerToken = (token: string): { email: string; role: string } | null => {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [payloadB64, sigB64] = parts;
    const expectedSig = crypto
      .createHmac("sha256", SESSION_SIGNING_KEY)
      .update(payloadB64)
      .digest("base64url");
    const sigBuf = Buffer.from(sigB64);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }
    try {
      const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
      if (!parsed || typeof parsed.exp !== "number" || Date.now() > parsed.exp) return null;
      return { email: String(parsed.email || ""), role: String(parsed.role || "Super Admin CMS") };
    } catch {
      return null;
    }
  };

  app.get("/api/admin/auth/status", (req, res) => {
    const envConfigured = Boolean(process.env.SUPER_ADMIN_PASSWORD && process.env.SUPER_ADMIN_PASSWORD.length >= 6);
    if (envConfigured) {
      return res.json({ configured: true, source: "env" });
    }
    if (claimedSuperAdminHash) {
      return res.json({ configured: true, source: "claimed" });
    }
    return res.json({ configured: false, source: "unset" });
  });

  app.post("/api/admin/auth/claim", adminAuthLimiter, (req, res) => {
    const envConfigured = Boolean(process.env.SUPER_ADMIN_PASSWORD && process.env.SUPER_ADMIN_PASSWORD.length >= 6);
    if (envConfigured || claimedSuperAdminHash) {
      return res.status(409).json({
        success: false,
        error: "Sandi Super Admin sudah dikonfigurasi dan terkunci.",
      });
    }
    const rawPassword = typeof req.body?.password === "string" ? req.body.password : "";
    if (rawPassword.length < 8 || rawPassword.length > 128) {
      return res.status(400).json({
        success: false,
        error: "Sandi Super Admin harus terdiri dari 8–128 karakter.",
      });
    }
    claimedSuperAdminHash = hashPasscodeScrypt(rawPassword);
    const token = signAdminBearerToken("junimistikos@gmail.com");
    return res.json({
      success: true,
      token,
      admin: {
        id: "super-admin-server",
        name: "Super Admin SMK YAPEK",
        email: "junimistikos@gmail.com",
        role: "Super Admin CMS",
      },
    });
  });

  app.post("/api/admin/auth/verify", adminAuthLimiter, (req, res) => {
    const rawPassword = typeof req.body?.password === "string" ? req.body.password : "";
    if (!rawPassword || rawPassword.length > 128) {
      return res.status(400).json({ success: false, error: "Masukkan sandi Super Admin." });
    }

    const envPass = process.env.SUPER_ADMIN_PASSWORD;
    let valid = false;

    if (envPass && envPass.length >= 6) {
      const envHashed = hashPasscodeScrypt(envPass);
      valid = verifyPasscodeConstantTime(rawPassword, envHashed.salt, envHashed.hashHex);
    } else if (claimedSuperAdminHash) {
      valid = verifyPasscodeConstantTime(
        rawPassword,
        claimedSuperAdminHash.salt,
        claimedSuperAdminHash.hashHex
      );
    } else {
      return res.status(428).json({
        success: false,
        needsSetup: true,
        error: "Sandi Super Admin belum diatur. Lakukan pengaturan awal atau masuk dengan Google.",
      });
    }

    if (!valid) {
      return res.status(401).json({
        success: false,
        error: "Sandi Super Admin tidak sesuai.",
      });
    }

    const token = signAdminBearerToken("junimistikos@gmail.com");
    return res.json({
      success: true,
      token,
      admin: {
        id: "super-admin-server",
        name: "Super Admin SMK YAPEK",
        email: "junimistikos@gmail.com",
        role: "Super Admin CMS",
      },
    });
  });

  app.get("/api/admin/auth/me", (req, res) => {
    const authHeader = String(req.headers.authorization || "");
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const verified = token ? verifyAdminBearerToken(token) : null;
    if (!verified) {
      return res.status(401).json({ authenticated: false });
    }
    return res.json({ authenticated: true, admin: verified });
  });

  // AI Camera Attendance Verification (Server-Side Gemini Interactions API)
  app.post("/api/sia/verify-attendance-camera", aiCameraLimiter, async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          success: false,
          error: "Layanan verifikasi kamera AI belum siap karena kunci API server belum tersedia.",
        });
      }

      const { imageDataUrl, studentName = "Siswa" } = req.body || {};
      if (typeof imageDataUrl !== "string" || !imageDataUrl.startsWith("data:image/")) {
        return res.status(400).json({
          success: false,
          error: "Format gambar kamera tidak valid. Ambil ulang foto dari kamera.",
        });
      }

      const match = imageDataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/);
      if (!match) {
        return res.status(400).json({
          success: false,
          error: "Gunakan format foto JPG, PNG, atau WebP.",
        });
      }

      const mimeType = match[1] === "image/jpg" ? "image/jpeg" : match[1];
      const base64Data = match[2].replace(/\s+/g, "");
      if (base64Data.length > 2_000_000) {
        return res.status(413).json({
          success: false,
          error: "Ukuran gambar terlalu besar. Gunakan tangkapan kamera resolusi standar.",
        });
      }

      const safeStudentName = String(studentName).replace(/[\r\n<>]/g, "").trim().slice(0, 80) || "Siswa";

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction:
          "Anda adalah sistem verifikasi visual presensi siswa sekolah menengah kejuruan (SMK). Periksa foto kamera apakah menampilkan tepat 1 wajah manusia nyata secara jelas (bukan layar/foto di dalam layar, bukan ruangan kosong, bukan banyak orang), cek kualitas pencahayaan, dan periksa apakah tampak pakaian rapi/seragam sekolah. Berikan penilaian objektif dalam Bahasa Indonesia yang singkat dan sopan.",
        input: [
          {
            type: "image",
            mime_type: mimeType,
            data: base64Data,
          },
          {
            type: "text",
            text: `Evaluasi tangkapan kamera untuk presensi kehadiran siswa bernama "${safeStudentName}". Tentukan apakah foto layak diverifikasi sebagai bukti kehadiran.`,
          },
        ],
        generation_config: {
          thinking_level: "low",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              verified: {
                type: "boolean",
                description: "True hanya jika terlihat tepat 1 wajah manusia secara jelas, pencahayaan memadai, dan wajar (bukan layar/foto ulang).",
              },
              faceCount: {
                type: "integer",
                description: "Jumlah wajah manusia yang terlihat jelas di foto.",
              },
              lightingQuality: {
                type: "string",
                enum: ["Baik", "Cukup", "Kurang"],
                description: "Kualitas pencahayaan foto kamera.",
              },
              uniformDetected: {
                type: "boolean",
                description: "True jika terlihat pakaian rapi atau seragam sekolah.",
              },
              antiSpoofAssessment: {
                type: "string",
                enum: ["Wajar", "Perlu Cek Ulang"],
                description: "Penilaian kewajaran foto (Wajar jika tampak langsung di depan kamera, Perlu Cek Ulang jika tampak seperti layar/kertas foto).",
              },
              confidence: {
                type: "number",
                description: "Skor keyakinan verifikasi dari 0 sampai 100.",
              },
              summary: {
                type: "string",
                description: "Ringkasan 1 kalimat hasil verifikasi dalam Bahasa Indonesia.",
              },
              recommendation: {
                type: "string",
                description: "Saran singkat jika perlu pengambilan ulang atau catatan konfirmasi bila sudah terverifikasi.",
              },
            },
            required: [
              "verified",
              "faceCount",
              "lightingQuality",
              "uniformDetected",
              "antiSpoofAssessment",
              "confidence",
              "summary",
              "recommendation",
            ],
          },
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({
          success: false,
          error: "Sistem AI tidak mengembalikan hasil analisis. Silakan coba ambil foto ulang.",
        });
      }

      const parsed = JSON.parse(rawText);
      const confidence = Math.max(0, Math.min(100, Number(parsed.confidence) || 0));

      return res.json({
        success: true,
        result: {
          verified: Boolean(parsed.verified),
          faceCount: Math.max(0, Number.parseInt(String(parsed.faceCount ?? 0), 10) || 0),
          lightingQuality:
            parsed.lightingQuality === "Baik" || parsed.lightingQuality === "Cukup" || parsed.lightingQuality === "Kurang"
              ? parsed.lightingQuality
              : "Cukup",
          uniformDetected: Boolean(parsed.uniformDetected),
          antiSpoofAssessment: parsed.antiSpoofAssessment === "Wajar" ? "Wajar" : "Perlu Cek Ulang",
          confidence: Math.round(confidence * 10) / 10,
          summary: String(parsed.summary || "").slice(0, 220),
          recommendation: String(parsed.recommendation || "").slice(0, 220),
          checkedAt: new Date().toISOString(),
        },
      });
    } catch (err: any) {
      const statusCode = Number(err?.status || err?.code);
      console.error("AI camera attendance verification error:", statusCode || err?.message || "UNKNOWN");
      if (statusCode === 429) {
        return res.status(429).json({
          success: false,
          error: "Batas permintaan verifikasi AI sementara tercapai. Silakan tunggu beberapa saat lalu coba lagi.",
        });
      }
      if (statusCode === 400 || statusCode === 403) {
        return res.status(502).json({
          success: false,
          error: "Permintaan verifikasi AI gagal diproses. Periksa pengaturan kunci API pada Settings > Secrets.",
        });
      }
      return res.status(502).json({
        success: false,
        error: "Gagal menganalisis gambar kamera dengan layanan AI. Silakan coba kembali.",
      });
    }
  });

  // Helper parse data URL gambar
  const parseImageDataUrl = (raw: unknown): { mimeType: string; data: string } | null => {
    if (typeof raw !== "string") return null;
    const m = raw.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/);
    if (!m) return null;
    const data = m[2].replace(/\s+/g, "");
    if (!data || data.length > 1_800_000) return null;
    return { mimeType: m[1] === "image/jpg" ? "image/jpeg" : m[1], data };
  };

  // AI Face Enrollment & Matching per Student Data (Server-Side Gemini Interactions API)
  app.post("/api/sia/detect-face-match", aiCameraLimiter, async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          success: false,
          error: "Layanan deteksi AI wajah belum siap karena kunci API server belum tersedia.",
        });
      }

      const { mode = "match", probeImageDataUrl, candidates = [] } = req.body || {};
      const probe = parseImageDataUrl(probeImageDataUrl);
      if (!probe) {
        return res.status(400).json({
          success: false,
          error: "Format foto kamera/unggulan tidak valid atau terlalu besar. Gunakan JPG, PNG, atau WebP.",
        });
      }

      if (mode === "enroll") {
        const studentName = String(candidates?.[0]?.fullName || "Siswa").replace(/[\r\n<>]/g, "").trim().slice(0, 80);
        const interaction = await ai.interactions.create({
          model: "gemini-helium",
          system_instruction:
            "Anda adalah sistem kurasi foto referensi wajah siswa untuk basis data presensi sekolah. Periksa apakah foto menampilkan tepat 1 wajah manusia menghadap depan dengan pencahayaan cukup, tidak buram, dan layak dijadikan foto referensi. Jawab singkat dalam Bahasa Indonesia.",
          input: [
            { type: "image", mime_type: probe.mimeType, data: probe.data },
            { type: "text", text: `Evaluasi kelayakan foto referensi wajah untuk siswa "${studentName}".` },
          ],
          generation_config: { thinking_level: "low" },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                suitable: { type: "boolean" },
                faceCount: { type: "integer" },
                lightingQuality: { type: "string", enum: ["Baik", "Cukup", "Kurang"] },
                confidence: { type: "number" },
                summary: { type: "string" },
              },
              required: ["suitable", "faceCount", "lightingQuality", "confidence", "summary"],
            },
          },
          store: false,
        });

        const rawText = interaction.output_text?.trim();
        if (!rawText) {
          return res.status(502).json({ success: false, error: "AI tidak mengembalikan hasil evaluasi foto." });
        }
        const parsed = JSON.parse(rawText);
        return res.json({
          success: true,
          mode: "enroll",
          result: {
            suitable: Boolean(parsed.suitable),
            faceCount: Math.max(0, Number.parseInt(String(parsed.faceCount ?? 0), 10) || 0),
            lightingQuality:
              parsed.lightingQuality === "Baik" || parsed.lightingQuality === "Cukup" || parsed.lightingQuality === "Kurang"
                ? parsed.lightingQuality
                : "Cukup",
            confidence: Math.round(Math.max(0, Math.min(100, Number(parsed.confidence) || 0)) * 10) / 10,
            summary: String(parsed.summary || "").slice(0, 220),
          },
        });
      }

      // Mode "match": bandingkan foto kamera dengan foto referensi siswa di database
      const validCandidates = (Array.isArray(candidates) ? candidates : [])
        .slice(0, 6)
        .map((c: any) => {
          const parsedImg = parseImageDataUrl(c?.photoDataUrl);
          if (!parsedImg) return null;
          return {
            id: String(c.id || "").slice(0, 50),
            nis: String(c.nis || "").slice(0, 30),
            fullName: String(c.fullName || "Siswa").replace(/[\r\n<>]/g, "").trim().slice(0, 80),
            className: String(c.className || "-").slice(0, 40),
            img: parsedImg,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      if (validCandidates.length === 0) {
        return res.status(400).json({
          success: false,
          error: "Belum ada foto referensi wajah siswa yang terdaftar pada kandidat. Daftarkan foto siswa terlebih dahulu.",
        });
      }

      const contentBlocks: Array<any> = [
        { type: "text", text: "FOTO UJI (tangkapan kamera saat presensi):" },
        { type: "image", mime_type: probe.mimeType, data: probe.data },
        { type: "text", text: "DAFTAR FOTO REFERENSI SISWA DARI DATABASE:" },
      ];
      validCandidates.forEach((c, idx) => {
        contentBlocks.push({
          type: "text",
          text: `Kandidat #${idx + 1}: id="${c.id}", nis="${c.nis}", nama="${c.fullName}", kelas="${c.className}".`,
        });
        contentBlocks.push({
          type: "image",
          mime_type: c.img.mimeType,
          data: c.img.data,
        });
      });
      contentBlocks.push({
        type: "text",
        text: "Bandingkan wajah pada FOTO UJI dengan setiap foto referensi kandidat. Tentukan apakah ada kecocokan wajah yang jelas dan wajar (bukan layar/foto ulang). Kembalikan matchedStudentId sesuai id kandidat yang cocok, atau string kosong jika tidak ada yang cocok.",
      });

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction:
          "Anda adalah sistem pencocokan wajah AI untuk backend admin presensi SMK. Bandingkan fitur wajah utama secara objektif dan konservatif (hanya nyatakan cocok jika sangat yakin merupakan orang yang sama). Jawab singkat dalam Bahasa Indonesia.",
        input: contentBlocks,
        generation_config: { thinking_level: "low" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              matched: { type: "boolean" },
              matchedStudentId: { type: "string" },
              faceCount: { type: "integer" },
              lightingQuality: { type: "string", enum: ["Baik", "Cukup", "Kurang"] },
              antiSpoofAssessment: { type: "string", enum: ["Wajar", "Perlu Cek Ulang"] },
              confidence: { type: "number" },
              summary: { type: "string" },
              recommendation: { type: "string" },
            },
            required: [
              "matched",
              "matchedStudentId",
              "faceCount",
              "lightingQuality",
              "antiSpoofAssessment",
              "confidence",
              "summary",
              "recommendation",
            ],
          },
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({ success: false, error: "AI tidak mengembalikan hasil pencocokan wajah." });
      }
      const parsed = JSON.parse(rawText);
      const matchedCandidate = parsed.matched
        ? validCandidates.find((c) => c.id === String(parsed.matchedStudentId || "").trim())
        : null;

      return res.json({
        success: true,
        mode: "match",
        result: {
          matched: Boolean(matchedCandidate),
          matchedStudentId: matchedCandidate ? matchedCandidate.id : null,
          matchedStudentName: matchedCandidate ? matchedCandidate.fullName : null,
          matchedStudentNis: matchedCandidate ? matchedCandidate.nis : null,
          matchedStudentClass: matchedCandidate ? matchedCandidate.className : null,
          faceCount: Math.max(0, Number.parseInt(String(parsed.faceCount ?? 0), 10) || 0),
          lightingQuality:
            parsed.lightingQuality === "Baik" || parsed.lightingQuality === "Cukup" || parsed.lightingQuality === "Kurang"
              ? parsed.lightingQuality
              : "Cukup",
          antiSpoofAssessment: parsed.antiSpoofAssessment === "Wajar" ? "Wajar" : "Perlu Cek Ulang",
          confidence: Math.round(Math.max(0, Math.min(100, Number(parsed.confidence) || 0)) * 10) / 10,
          summary: String(parsed.summary || "").slice(0, 240),
          recommendation: String(parsed.recommendation || "").slice(0, 240),
          checkedAt: new Date().toISOString(),
        },
      });
    } catch (err: any) {
      const statusCode = Number(err?.status || err?.code);
      console.error("AI face match error:", statusCode || err?.message || "UNKNOWN");
      if (statusCode === 429) {
        return res.status(429).json({
          success: false,
          error: "Batas permintaan deteksi AI sementara tercapai. Tunggu beberapa saat lalu coba kembali.",
        });
      }
      return res.status(502).json({
        success: false,
        error: "Gagal menjalankan deteksi AI wajah. Periksa koneksi server atau Settings > Secrets.",
      });
    }
  });

  // Status konfigurasi WhatsApp Gateway server (tanpa membocorkan kredensial)
  app.get("/api/sia/wa-status", (req, res) => {
    const gatewayConfigured = Boolean(
      process.env.WHATSAPP_GATEWAY_URL &&
        process.env.WHATSAPP_GATEWAY_URL.startsWith("https://") &&
        process.env.WHATSAPP_API_TOKEN
    );
    res.json({
      gatewayConfigured,
      mode: gatewayConfigured ? "Gateway Server Aktif" : "Simulasi Lokal (Siap Dihubungkan ke Gateway)",
      timezone: "Asia/Jakarta",
    });
  });

  // Batch Dispatch Notifikasi WhatsApp Orang Tua (Jadwal Harian 08:00 WIB)
  const waLimiter = createRateLimiter(12, 60_000);
  app.post("/api/sia/send-whatsapp-batch", waLimiter, async (req, res) => {
    const { items = [], notificationDate = "", scheduledTime = "08:00" } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, error: "Daftar penerima notifikasi WA kosong." });
    }
    if (items.length > 200) {
      return res.status(400).json({ success: false, error: "Maksimal 200 penerima per batch." });
    }

    const gatewayUrl = process.env.WHATSAPP_GATEWAY_URL || "";
    const gatewayToken = process.env.WHATSAPP_API_TOKEN || "";
    const canSendLive = gatewayUrl.startsWith("https://") && Boolean(gatewayToken);

    const results = [];
    for (const rawItem of items) {
      const studentId = String(rawItem?.studentId || "").slice(0, 50);
      const nis = String(rawItem?.nis || "").slice(0, 30);
      const studentName = String(rawItem?.studentName || "Siswa").slice(0, 120);
      const className = String(rawItem?.className || "-").slice(0, 40);
      const attendanceStatus = String(rawItem?.attendanceStatus || "Tidak Hadir").slice(0, 40);
      const messageBody = String(rawItem?.messageBody || "").slice(0, 1000);
      const digits = String(rawItem?.parentPhone || "").replace(/\D/g, "");
      const phone = digits.startsWith("0") ? `62${digits.slice(1)}` : digits.startsWith("8") ? `62${digits}` : digits;

      if (!phone || phone.length < 9 || phone.length > 16 || !messageBody) {
        results.push({
          studentId,
          nis,
          studentName,
          className,
          parentPhone: phone || "-",
          notificationDate,
          scheduledTime: `${scheduledTime} WIB`,
          attendanceStatus,
          messageBody,
          deliveryStatus: "Gagal",
          gatewayResponse: "Nomor WA orang tua belum diisi atau tidak valid.",
        });
        continue;
      }

      if (canSendLive) {
        try {
          const gwRes = await fetch(gatewayUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: gatewayToken,
            },
            body: JSON.stringify({ target: phone, message: messageBody }),
          });
          results.push({
            studentId,
            nis,
            studentName,
            className,
            parentPhone: phone,
            notificationDate,
            scheduledTime: `${scheduledTime} WIB`,
            attendanceStatus,
            messageBody,
            deliveryStatus: gwRes.ok ? "Terkirim" : "Gagal",
            gatewayResponse: gwRes.ok
              ? `HTTP ${gwRes.status} terkirim via gateway`
              : `HTTP ${gwRes.status} ditolak gateway`,
          });
        } catch {
          results.push({
            studentId,
            nis,
            studentName,
            className,
            parentPhone: phone,
            notificationDate,
            scheduledTime: `${scheduledTime} WIB`,
            attendanceStatus,
            messageBody,
            deliveryStatus: "Gagal",
            gatewayResponse: "Gagal menghubungi server gateway WhatsApp.",
          });
        }
      } else {
        results.push({
          studentId,
          nis,
          studentName,
          className,
          parentPhone: phone,
          notificationDate,
          scheduledTime: `${scheduledTime} WIB`,
          attendanceStatus,
          messageBody,
          deliveryStatus: "Simulasi",
          gatewayResponse: "Dicatat di mode simulasi (hubungkan WHATSAPP_GATEWAY_URL & WHATSAPP_API_TOKEN untuk kirim otomatis).",
        });
      }
    }

    return res.json({
      success: true,
      liveMode: canSendLive,
      processed: results.length,
      results,
    });
  });

  // Active server-side security configuration summary (no secrets exposed)
  app.get("/api/security/status", (req, res) => {
    res.json({
      status: "active",
      headers: {
        xContentTypeOptions: "nosniff",
        referrerPolicy: "strict-origin-when-cross-origin",
        permissionsPolicy: "camera=(), microphone=(), geolocation=(), payment=()",
        poweredByHidden: true,
      },
      protections: {
        apiRateLimitPerMinute: 60,
        dbTestRateLimitPerMinute: 8,
        requestSizeLimit: "2 MB",
        dbHostAllowlistActive: true,
        fileDownloadAllowlistActive: true,
        pathConfinementActive: true,
        safeErrorMode: true,
      },
    });
  });

  // Get active database configuration summary (masked/non-secret only)
  app.get("/api/db/config", (req, res) => {
    const dbClient = process.env.DB_CLIENT || "mysql";
    const isMysql = dbClient.toLowerCase() === "mysql";

    res.json({
      client: isMysql ? "mysql" : "postgresql",
      host: process.env.DB_HOST || (isMysql ? "127.0.0.1" : "localhost"),
      port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : isMysql ? 3306 : 5432,
      database: process.env.DB_NAME || "smk_yapek_db",
      user: process.env.DB_USER || (isMysql ? "root" : "yapek_admin"),
      ssl: process.env.DB_SSL === "true",
      isXamppDefault: isMysql && (!process.env.DB_USER || process.env.DB_USER === "root"),
    });
  });

  // Test MySQL / XAMPP Database Connection (with rate limit + host allowlist)
  app.post("/api/db/test-connection", dbTestLimiter, async (req, res) => {
    const {
      client = "mysql",
      host = "127.0.0.1",
      port = 3306,
      user = "root",
      password = "",
      database = "smk_yapek_db",
    } = req.body || {};

    const cleanHost = String(host || "127.0.0.1").trim();
    const cleanPort = Number(port || 3306);
    const cleanUser = String(user || "root").trim().slice(0, 64);
    const cleanDb = String(database || "smk_yapek_db").trim().replace(/[^a-zA-Z0-9_$-]/g, "").slice(0, 64);

    if (!isAllowedDbHost(cleanHost)) {
      return res.status(403).json({
        success: false,
        message: "Alamat host database tidak diizinkan demi keamanan server. Gunakan localhost/127.0.0.1 atau konfigurasi DB_HOST di server.",
        code: "HOST_NOT_ALLOWED",
      });
    }

    if (!Number.isInteger(cleanPort) || cleanPort < 1 || cleanPort > 65535) {
      return res.status(400).json({
        success: false,
        message: "Nomor port database tidak valid.",
        code: "INVALID_PORT",
      });
    }

    if (client === "mysql") {
      try {
        const mysql = await import("mysql2/promise");

        const connection = await mysql.createConnection({
          host: cleanHost,
          port: cleanPort,
          user: cleanUser,
          password: String(password || ""),
          database: cleanDb,
          connectTimeout: 4000,
        });

        const [rows] = await connection.query(
          "SELECT VERSION() AS mysql_version, DATABASE() as db_name, NOW() as current_server_time"
        );
        await connection.end();

        return res.json({
          success: true,
          message: "Koneksi ke database MySQL / XAMPP berhasil!",
          data: rows,
          details: {
            host: cleanHost,
            port: cleanPort,
            user: cleanUser,
            database: cleanDb,
          },
        });
      } catch (err: any) {
        console.error("MySQL connection error:", err?.code || "UNKNOWN");
        return res.json({
          success: false,
          message: "Gagal terhubung ke layanan MySQL. Periksa status layanan dan kredensial database Anda.",
          code: err?.code || "CONNECTION_FAILED",
          hint:
            err?.code === "ECONNREFUSED"
              ? "Port database ditolak. Pastikan modul MySQL di XAMPP Control Panel sudah aktif."
              : err?.code === "ER_BAD_DB_ERROR"
                ? `Database '${cleanDb}' belum dibuat. Silakan buat database melalui phpMyAdmin terlebih dahulu.`
                : err?.code === "ER_ACCESS_DENIED_ERROR"
                  ? "Username atau password database tidak sesuai."
                  : "Pastikan XAMPP/MySQL berjalan pada host dan port yang dikonfigurasi.",
        });
      }
    }

    return res.status(400).json({
      success: false,
      message: "Driver database tidak didukung untuk tes koneksi langsung ini.",
    });
  });

  // Export MySQL SQL dump file directly (path-confined)
  app.get("/api/db/export/mysql", (req, res) => {
    const baseDir = process.cwd();
    const filePath = path.resolve(baseDir, "database_mysql_xampp.sql");
    if (isPathInsideDir(filePath, baseDir) && fs.existsSync(filePath)) {
      res.setHeader("Content-Disposition", 'attachment; filename="database_mysql_xampp.sql"');
      res.setHeader("Content-Type", "application/sql; charset=utf-8");
      res.setHeader("X-Content-Type-Options", "nosniff");
      return res.sendFile(filePath);
    }
    return res.status(404).json({ error: "File database_mysql_xampp.sql tidak ditemukan" });
  });

  // Export Native PHP files directly (strict allowlist + path confinement)
  app.get("/api/db/export/xampp-file", (req, res) => {
    const rawFile = String(req.query.file || "index.php");
    const filename = path.basename(rawFile).replace(/[^a-zA-Z0-9_.-]/g, "");
    const allowed = [
      "index.php",
      "koneksi.php",
      "ppdb.php",
      "admin.php",
      "berita.php",
      "README_XAMPP.md",
      "database_mysql_xampp.sql",
    ];

    if (!allowed.includes(filename)) {
      return res.status(400).json({ error: "File tidak diizinkan untuk diunduh." });
    }

    const baseDir = process.cwd();
    const xamppDir = path.resolve(baseDir, "xampp");
    const filePath = path.resolve(xamppDir, filename);
    const rootPath = path.resolve(baseDir, filename);

    let targetPath: string | null = null;
    if (isPathInsideDir(filePath, xamppDir) && fs.existsSync(filePath)) {
      targetPath = filePath;
    } else if (isPathInsideDir(rootPath, baseDir) && fs.existsSync(rootPath)) {
      targetPath = rootPath;
    }

    if (targetPath) {
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.setHeader("Content-Type", filename.endsWith(".sql") ? "application/sql" : "text/plain; charset=utf-8");
      res.setHeader("X-Content-Type-Options", "nosniff");
      return res.sendFile(targetPath);
    }
    return res.status(404).json({ error: "File yang diminta tidak ditemukan." });
  });

  // ==========================================
  // VITE OR STATIC FILE SERVING
  // ==========================================
  const isProd =
    process.env.NODE_ENV === "production" ||
    (Boolean(process.argv[1]) && process.argv[1].includes("dist"));

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});

