import { Router, type IRouter } from "express";
import {
  CreateLoanBody,
  CreateLoanResponse,
  CreateReturnBody,
  CreateReturnParams,
  CreateReturnResponse,
  GetLoanParams,
  GetLoanResponse,
  ListLoansQueryParams,
  ListLoansResponse,
} from "@workspace/api-zod";
import { equipmentStore } from "../lib/equipment-store";

const router: IRouter = Router();

router.get("/loans", (req, res): void => {
  const parsed = ListLoansQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  res.json(
    ListLoansResponse.parse(
      equipmentStore.listLoans(parsed.data.status ?? "all", parsed.data.responsible ?? ""),
    ),
  );
});

router.post("/loans", (req, res): void => {
  const parsed = CreateLoanBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  res.status(201).json(CreateLoanResponse.parse(equipmentStore.createLoan(parsed.data)));
});

router.get("/loans/:id", (req, res): void => {
  const params = GetLoanParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const loan = equipmentStore.getLoan(params.data.id);
  if (!loan) {
    res.status(404).json({ error: "Empréstimo não encontrado." });
    return;
  }
  res.json(GetLoanResponse.parse(loan));
});

router.post("/loans/:id/returns", (req, res): void => {
  const params = CreateReturnParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = CreateReturnBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  res.status(201).json(
    CreateReturnResponse.parse(
      equipmentStore.createReturn(params.data.id, parsed.data),
    ),
  );
});

export default router;
