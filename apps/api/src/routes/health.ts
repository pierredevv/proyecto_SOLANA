import { Router, type Router as RouterType } from "express";
import { health } from "../controllers/healthController.js";

const router: RouterType = Router();

router.get("/health", health);

export default router;
