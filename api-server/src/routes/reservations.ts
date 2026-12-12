import { Router, type IRouter } from "express";
import {
  CancelReservationParams,
  CancelReservationResponse,
  CreateReservationBody,
  CreateReservationResponse,
  ListReservationsResponse,
} from "@workspace/api-zod";
import { equipmentStore } from "../lib/equipment-store";

const router: IRouter = Router();

router.get("/reservations", (_req, res): void => {
  res.json(ListReservationsResponse.parse(equipmentStore.listReservations()));
});

router.post("/reservations", (req, res): void => {
  const parsed = CreateReservationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  res.status(201).json(
    CreateReservationResponse.parse(
      equipmentStore.createReservation({
        ...parsed.data,
        reservedFor: parsed.data.reservedFor.toISOString(),
      }),
    ),
  );
});

router.post("/reservations/:id/cancel", (req, res): void => {
  const params = CancelReservationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  res.json(
    CancelReservationResponse.parse(equipmentStore.cancelReservation(params.data.id)),
  );
});

export default router;
