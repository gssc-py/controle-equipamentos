import { Router, type IRouter } from "express";
import {
  CreateEquipmentBody,
  CreateEquipmentResponse,
  GetDashboardResponse,
  GetEquipmentParams,
  GetEquipmentResponse,
  ListEquipmentQueryParams,
  ListEquipmentResponse,
  ListMovementsQueryParams,
  ListMovementsResponse,
  UpdateEquipmentBody,
  UpdateEquipmentParams,
  UpdateEquipmentResponse,
} from "@workspace/api-zod";
import { equipmentStore } from "../lib/equipment-store";

const router: IRouter = Router();

router.get("/dashboard", (_req, res): void => {
  res.json(GetDashboardResponse.parse(equipmentStore.dashboard()));
});

router.get("/equipment", (req, res): void => {
  const parsed = ListEquipmentQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  res.json(
    ListEquipmentResponse.parse(
      equipmentStore.listEquipment(parsed.data.search ?? "", parsed.data.activeOnly ?? false),
    ),
  );
});

router.post("/equipment", (req, res): void => {
  const parsed = CreateEquipmentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  res.status(201).json(
    CreateEquipmentResponse.parse(equipmentStore.createEquipment(parsed.data)),
  );
});

router.get("/equipment/:id", (req, res): void => {
  const params = GetEquipmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const equipment = equipmentStore.getEquipment(params.data.id);
  if (!equipment) {
    res.status(404).json({ error: "Equipamento não encontrado." });
    return;
  }
  res.json(GetEquipmentResponse.parse(equipment));
});

router.patch("/equipment/:id", (req, res): void => {
  const params = UpdateEquipmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = UpdateEquipmentBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  res.json(
    UpdateEquipmentResponse.parse(
      equipmentStore.updateEquipment(params.data.id, body.data),
    ),
  );
});

router.get("/movements", (req, res): void => {
  const parsed = ListMovementsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  res.json(
    ListMovementsResponse.parse(
      equipmentStore.listMovements({
        ...parsed.data,
      }),
    ),
  );
});

export default router;
