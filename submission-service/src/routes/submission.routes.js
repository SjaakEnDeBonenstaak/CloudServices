const router = require("express").Router();
const controller = require("../controllers/submission.controller");
const upload = require("../utils/upload");

/**
 * @swagger
 * /submissions/register:
 *   post:
 *     summary: Register interest in a contest
 *     tags: [Submissions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [targetId, targetPhotoPath, userEmail]
 *             properties:
 *               targetId: { type: string }
 *               targetPhotoPath: { type: string }
 *               userEmail: { type: string }
 *     responses:
 *       201: { description: Registered }
 */
router.post("/register", controller.registerForContest);

/**
 * @swagger
 * /submissions:
 *   post:
 *     summary: Submit a photo for a target
 *     tags: [Submissions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [photo, targetId, targetPhotoPath]
 *             properties:
 *               photo: { type: string, format: binary }
 *               targetId: { type: string }
 *               targetPhotoPath: { type: string }
 *     responses:
 *       201: { description: Submission created }
 *       409: { description: Already submitted }
 */
router.post("/", upload.single("photo"), controller.submit);

/**
 * @swagger
 * /submissions/me:
 *   get:
 *     summary: Get my submissions
 *     tags: [Submissions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20 }
 *     responses:
 *       200: { description: Paginated submissions }
 */
router.get("/me", controller.getMySubmissions);

/**
 * @swagger
 * /submissions/target/{targetId}:
 *   get:
 *     summary: Get all submissions for a target (target_owner only)
 *     tags: [Submissions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: targetId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: List of submissions }
 *       403: { description: Forbidden }
 */
router.get("/target/:targetId", controller.getForTarget);

/**
 * @swagger
 * /submissions/{id}:
 *   delete:
 *     summary: Delete your own submission
 *     tags: [Submissions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       204: { description: Deleted }
 *       403: { description: Forbidden }
 */
router.delete("/:id", controller.remove);

/**
 * @swagger
 * /submissions/{id}/vote:
 *   post:
 *     summary: Vote on the target (thumbs up or down)
 *     tags: [Submissions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [vote]
 *             properties:
 *               vote: { type: string, enum: [up, down] }
 *     responses:
 *       200: { description: Vote saved }
 */
router.post("/:id/vote", controller.vote);

module.exports = router;
