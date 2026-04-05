const router = require("express").Router();
const controller = require("../controllers/score.controller");

/**
 * @swagger
 * /scores/me:
 *   get:
 *     summary: Get my scores across all targets
 *     tags: [Scores]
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
 *       200: { description: Paginated scores }
 */
router.get("/me", controller.getMyScores);

/**
 * @swagger
 * /scores/target/{targetId}:
 *   get:
 *     summary: Get all scores for a target (target_owner only)
 *     tags: [Scores]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: targetId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Scores sorted by finalScore descending }
 *       403: { description: Forbidden }
 */
router.get("/target/:targetId", controller.getScoresForTarget);

module.exports = router;
