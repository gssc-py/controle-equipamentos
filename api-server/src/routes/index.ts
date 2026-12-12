import { Router, type IRouter } from "express";
import healthRouter from "./health";
import equipmentRouter from "./equipment";
import loansRouter from "./loans";
import reservationsRouter from "./reservations";

const router: IRouter = Router();

router.use(healthRouter);
router.use(equipmentRouter);
router.use(loansRouter);
router.use(reservationsRouter);

export default router;
