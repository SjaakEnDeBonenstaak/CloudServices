const router = require("express").Router();
const Contest = require("../models/contest.model");

/**
 * @swagger
 * /contests:
 *   get:
 *     summary: List active contests with time remaining
 *     tags: [Contests]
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
 *       200: { description: List of active contests }
 */
router.get("/", async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      Contest.find({ ended: false }).skip(skip).limit(limit),
      Contest.countDocuments({ ended: false }),
    ]);

    const now = new Date();
    const result = data.map((c) => ({
      targetId: c.targetId,
      deadline: c.deadline,
      startedAt: c.startedAt,
      msRemaining: Math.max(0, c.deadline - now),
    }));

    res.json({ data: result, total, page, limit });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
