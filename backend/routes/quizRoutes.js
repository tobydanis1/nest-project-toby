const express = require("express");
const {
  listQuizzes,
  getQuizById,
  submitQuiz,
  createQuiz,
  deleteQuiz,
} = require("../controllers/quizController");
const { requireAdminKey } = require("../middleware/errorMiddleware");

const router = express.Router();

router.get("/", listQuizzes);
router.get("/:id", getQuizById);
router.post("/:id/submit", submitQuiz);
router.post("/", requireAdminKey, createQuiz);
router.delete("/:id", requireAdminKey, deleteQuiz);

module.exports = router;
