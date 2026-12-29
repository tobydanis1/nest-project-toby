const mongoose = require("mongoose");
const Quiz = require("../models/Quiz");
const Attempt = require("../models/Attempt");

const DEFAULT_QUIZZES = [
  {
    title: "JavaScript Fundamentals",
    description: "Test your core JavaScript knowledge covering types, closures, and async code.",
    category: "Programming",
    questions: [
      {
        text: "Which keyword declares a block-scoped variable that cannot be reassigned?",
        options: ["var", "let", "const", "static"],
        correctIndex: 2,
      },
      {
        text: "What does `typeof null` return in JavaScript?",
        options: ['"null"', '"undefined"', '"object"', '"boolean"'],
        correctIndex: 2,
      },
      {
        text: "Which array method creates a new array with elements that pass a test?",
        options: ["map()", "filter()", "reduce()", "forEach()"],
        correctIndex: 1,
      },
    ],
  },
  {
    title: "Cloud & AWS Basics",
    description: "Quick quiz on core AWS compute, container, and networking services.",
    category: "Cloud",
    questions: [
      {
        text: "Which AWS service stores Docker container images?",
        options: ["S3", "ECR", "RDS", "Route 53"],
        correctIndex: 1,
      },
      {
        text: "Which AWS service provides virtual servers in the cloud?",
        options: ["EC2", "SQS", "SNS", "CloudWatch"],
        correctIndex: 0,
      },
      {
        text: "Which port is standard for HTTP web traffic?",
        options: ["22", "80", "3000", "27017"],
        correctIndex: 1,
      },
    ],
  },
];

async function seedDefaultQuizzes() {
  const count = await Quiz.countDocuments();
  if (count === 0) {
    await Quiz.insertMany(DEFAULT_QUIZZES);
    console.log("Seeded default quizzes");
  }
}

function getHealthStatus(req, res) {
  const isDbReady = mongoose.connection.readyState === 1;
  if (!isDbReady) {
    return res.status(503).json({ status: "error", db: "disconnected" });
  }
  res.status(200).json({ status: "ok", db: "connected" });
}

async function listQuizzes(req, res, next) {
  try {
    const quizzes = await Quiz.find().sort({ createdAt: -1 }).lean();
    const sanitized = quizzes.map((q) => ({
      _id: q._id,
      title: q.title,
      description: q.description,
      category: q.category,
      questionCount: q.questions.length,
      createdAt: q.createdAt,
    }));
    res.json(sanitized);
  } catch (err) {
    next(err);
  }
}

async function getQuizById(req, res, next) {
  try {
    const quiz = await Quiz.findById(req.params.id).lean();
    if (!quiz) {
      return res.status(404).json({ message: "Quiz not found" });
    }
    res.json({
      _id: quiz._id,
      title: quiz.title,
      description: quiz.description,
      category: quiz.category,
      questions: quiz.questions.map((q) => ({
        _id: q._id,
        text: q.text,
        options: q.options,
      })),
    });
  } catch (err) {
    next(err);
  }
}

async function submitQuiz(req, res, next) {
  try {
    const quiz = await Quiz.findById(req.params.id).lean();
    if (!quiz) {
      return res.status(404).json({ message: "Quiz not found" });
    }

    const { answers = [], playerName = "Anonymous" } = req.body || {};
    let score = 0;

    const results = quiz.questions.map((question, idx) => {
      const selectedIndex =
        typeof answers[idx] === "number" ? answers[idx] : -1;
      const isCorrect = selectedIndex === question.correctIndex;
      if (isCorrect) score += 1;
      return {
        questionId: question._id,
        text: question.text,
        options: question.options,
        selectedIndex,
        correctIndex: question.correctIndex,
        isCorrect,
      };
    });

    const total = quiz.questions.length;
    const attempt = await Attempt.create({
      quiz: quiz._id,
      quizTitle: quiz.title,
      playerName: String(playerName).trim() || "Anonymous",
      score,
      total,
    });

    res.status(201).json({
      attemptId: attempt._id,
      quizTitle: quiz.title,
      playerName: attempt.playerName,
      score,
      total,
      percentage: total > 0 ? Math.round((score / total) * 100) : 0,
      results,
    });
  } catch (err) {
    next(err);
  }
}

async function createQuiz(req, res, next) {
  try {
    const { title, description, category, questions } = req.body || {};
    if (!title || !Array.isArray(questions) || questions.length === 0) {
      return res
        .status(400)
        .json({ message: "Title and at least one question are required" });
    }
    const quiz = await Quiz.create({ title, description, category, questions });
    res.status(201).json(quiz);
  } catch (err) {
    next(err);
  }
}

async function deleteQuiz(req, res, next) {
  try {
    const quiz = await Quiz.findByIdAndDelete(req.params.id);
    if (!quiz) {
      return res.status(404).json({ message: "Quiz not found" });
    }
    res.json({ message: "Quiz deleted" });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  seedDefaultQuizzes,
  getHealthStatus,
  listQuizzes,
  getQuizById,
  submitQuiz,
  createQuiz,
  deleteQuiz,
};
