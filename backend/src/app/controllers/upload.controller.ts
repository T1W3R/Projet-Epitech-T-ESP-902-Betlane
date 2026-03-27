import { Request, Response } from "express";
import { uploadAudio, uploadImage } from "../helpers/upload.helper";

export function postAudio(req: Request, res: Response) {
  uploadAudio.single("audio")(req, res, (err: any) => {
    if (err) {
      console.error("Upload error:", err);
      return res.status(400).json({ error: err.message || "Erreur d'upload" });
    }
    if (!req.file) {
      return res.status(400).json({ error: "Aucun fichier audio reçu" });
    }
    res.json({ url: `/uploads/audio/${req.file.filename}` });
  });
}

export function postImage(req: Request, res: Response) {
  uploadImage.single("image")(req, res, (err: any) => {
    if (err) {
      console.error("Upload image error:", err);
      return res.status(400).json({ error: err.message || "Erreur d'upload" });
    }
    if (!req.file) {
      return res.status(400).json({ error: "Aucun fichier image reçu" });
    }
    res.json({ url: `/uploads/images/${req.file.filename}` });
  });
}
