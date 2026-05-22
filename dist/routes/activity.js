"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const auth_js_1 = require("../middleware/auth.js");
const activityController_js_1 = require("../controllers/activityController.js");
const router = express_1.default.Router();
router.use(auth_js_1.auth);
router.post("/", activityController_js_1.logActivity);
exports.default = router;
