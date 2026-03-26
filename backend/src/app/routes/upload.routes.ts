import { Router } from "express";
import { authMiddleware } from "../helpers/auth.middleware";
import * as uploadController from "../controllers/upload.controller";

const router = Router();

/**
 * @swagger
 * /upload/audio:
 *   post:
 *     summary: Upload an audio file for voice messages
 *     tags: [Upload]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [audio]
 *             properties:
 *               audio:
 *                 type: string
 *                 format: binary
 *                 description: Audio file (m4a, mp3, etc.)
 *     responses:
 *       200:
 *         description: Upload successful, returns URL
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 url:
 *                   type: string
 *       400:
 *         description: No file or upload error
 *       401:
 *         description: Unauthorized
 */
router.post("/audio", authMiddleware, uploadController.postAudio);

/**
 * @swagger
 * /upload/image:
 *   post:
 *     summary: Upload an image file for chat
 *     tags: [Upload]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [image]
 *             properties:
 *               image:
 *                 type: string
 *                 format: binary
 *                 description: Image file (jpg, png, etc.)
 *     responses:
 *       200:
 *         description: Upload successful, returns URL
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 url:
 *                   type: string
 *       400:
 *         description: No file or upload error
 *       401:
 *         description: Unauthorized
 */
router.post("/image", authMiddleware, uploadController.postImage);

export default router;
