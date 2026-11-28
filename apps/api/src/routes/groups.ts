import { Router, type Router as RouterType } from "express";
import { getGroup, getGroups } from "../controllers/groupsController.js";

const router: RouterType = Router();

router.get("/groups", getGroups);
router.get("/groups/:id", getGroup);

export default router;
