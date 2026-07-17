import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import ebookRouter from "./ebook";
import usersRouter from "./users";
import dashboardRouter from "./dashboard";
import aiRouter from "./ai";
import exportRouter from "./export";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/ebook", ebookRouter);
router.use("/ebook/export", exportRouter);
router.use("/users", usersRouter);
router.use("/dashboard", dashboardRouter);
router.use("/ai", aiRouter);

export default router;
