import { Router, type Router as RouterType } from "express";
import { getUserByWallet, putUserByWallet } from "../controllers/usersController.js";

const router: RouterType = Router();

router.get("/users/:wallet", getUserByWallet);
router.put("/users/:wallet", putUserByWallet);

export default router;
