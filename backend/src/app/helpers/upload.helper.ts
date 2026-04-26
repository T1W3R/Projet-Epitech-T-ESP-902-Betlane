import multer from "multer";
import path from "path";
import fs from "fs";

export const UPLOADS_AUDIO_DIR = path.join(process.cwd(), "uploads", "audio");
export const UPLOADS_IMAGE_DIR = path.join(process.cwd(), "uploads", "images");

[UPLOADS_AUDIO_DIR, UPLOADS_IMAGE_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

const storageAudio = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_AUDIO_DIR),
  filename: (_req, file, cb) =>
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${path.extname(file.originalname) || ".m4a"}`),
});

const storageImage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_IMAGE_DIR),
  filename: (_req, file, cb) =>
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${path.extname(file.originalname) || ".jpg"}`),
});

export const uploadAudio = multer({ storage: storageAudio, limits: { fileSize: 10 * 1024 * 1024 } });
export const uploadImage = multer({ storage: storageImage, limits: { fileSize: 10 * 1024 * 1024 } });
