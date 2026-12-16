import express from "express";
import authGuard from "../../shared/authGuard.js";
import { createVerdict } from "./boardroom.controller.js";

const router = express.Router();
router.post("/verdict", authGuard, createVerdict);

export default router;
