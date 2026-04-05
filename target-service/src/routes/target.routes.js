const router = require("express").Router();
const controller = require("../controllers/target.controller");
const authorize = require("../middleware/authorize");
const upload = require("../utils/upload");

/**
 * @swagger
 * /targets:
 *   get:
 *     summary: List active targets with optional filters
 *     tags: [Targets]
 *     parameters:
 *       - in: query
 *         name: city
 *         schema: { type: string }
 *       - in: query
 *         name: lat
 *         schema: { type: number }
 *       - in: query
 *         name: lng
 *         schema: { type: number }
 *       - in: query
 *         name: radius
 *         schema: { type: number }
 *         description: Radius in meters
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20 }
 *     responses:
 *       200: { description: Paginated list of targets }
 */
router.get("/", controller.list);

/**
 * @swagger
 * /targets/{id}:
 *   get:
 *     summary: Get a single target
 *     tags: [Targets]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Target }
 *       404: { description: Not found }
 */
router.get("/:id", controller.getById);

/**
 * @swagger
 * /targets:
 *   post:
 *     summary: Create a new target (target_owner only)
 *     tags: [Targets]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [photo, title, city, lng, lat, radiusMeters, deadline]
 *             properties:
 *               photo: { type: string, format: binary }
 *               title: { type: string }
 *               description: { type: string }
 *               city: { type: string }
 *               lat: { type: number }
 *               lng: { type: number }
 *               radiusMeters: { type: integer }
 *               deadline: { type: string, format: date-time }
 *     responses:
 *       201: { description: Target created }
 *       403: { description: Forbidden }
 */
router.post("/", authorize("target_owner"), upload.single("photo"), controller.create);

/**
 * @swagger
 * /targets/{id}:
 *   patch:
 *     summary: Update target deadline or details (owner only)
 *     tags: [Targets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Updated target }
 */
router.patch("/:id", authorize("target_owner"), controller.update);

/**
 * @swagger
 * /targets/{id}:
 *   delete:
 *     summary: Delete a target and its submissions (owner only)
 *     tags: [Targets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       204: { description: Deleted }
 */
router.delete("/:id", authorize("target_owner"), controller.remove);

module.exports = router;
