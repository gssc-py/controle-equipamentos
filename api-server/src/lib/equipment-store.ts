import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export class InventoryError extends Error {
  constructor(
    message: string,
    readonly statusCode = 400,
  ) {
    super(message);
    this.name = "InventoryError";
  }
}

export type Equipment = {
  id: number;
  name: string;
  category: string;
  totalQuantity: number;
  unavailableQuantity: number;
  checkedOutQuantity: number;
  availableQuantity: number;
  active: boolean;
  notes: string | null;
  updatedAt: string;
};

export type LoanItem = {
  equipmentId: number;
  equipmentName: string;
  quantity: number;
  returnedQuantity: number;
  remainingQuantity: number;
};

export type Loan = {
  id: number;
  issuedAt: string;
  responsible: string;
  room: string | null;
  notes: string | null;
  status: "open" | "partial" | "returned";
  items: LoanItem[];
};

export type Movement = {
  id: string;
  loanId: number;
  kind: "withdrawal" | "return";
  occurredAt: string;
  responsible: string;
  room: string | null;
  equipmentId: number;
  equipmentName: string;
  quantity: number;
  notes: string | null;
  status: "open" | "partial" | "returned";
  remainingQuantity: number;
};

export type Reservation = {
  id: number;
  reservedFor: string;
  responsible: string;
  room: string | null;
  notes: string | null;
  status: "planned" | "cancelled";
  items: {
    equipmentId: number;
    equipmentName: string;
    quantity: number;
    mayExceedAvailability: boolean;
    availableQuantity: number;
  }[];
};

type EquipmentInput = {
  name: string;
  category: string;
  totalQuantity: number;
  unavailableQuantity?: number;
  notes?: string | null;
};

type EquipmentUpdate = Partial<EquipmentInput> & { active?: boolean };
type LoanInput = {
  responsible: string;
  room?: string | null;
  notes?: string | null;
  items: { equipmentId: number; quantity: number }[];
};
type ReturnInput = {
  notes?: string | null;
  items: { equipmentId: number; quantity: number }[];
};
type ReservationInput = {
  reservedFor: string;
  responsible: string;
  room?: string | null;
  notes?: string | null;
  items: { equipmentId: number; quantity: number }[];
};

function idFrom(result: { lastInsertRowid: number | bigint }): number {
  return Number(result.lastInsertRowid);
}

function asNumber(value: unknown): number {
  return Number(value ?? 0);
}

function totalsByEquipment(db: DatabaseSync, equipmentId: number): {
  checkedOutQuantity: number;
} {
  const row = db
    .prepare(
      `SELECT COALESCE(SUM(
         li.quantity - COALESCE((
           SELECT SUM(ri.quantity)
           FROM return_items ri
           WHERE ri.loan_item_id = li.id
         ), 0)
       ), 0) AS checked_out
       FROM loan_items li
       WHERE li.equipment_id = ?`,
    )
    .get(equipmentId) as { checked_out?: number | bigint } | undefined;
  return { checkedOutQuantity: asNumber(row?.checked_out) };
}

function equipmentFromRow(
  db: DatabaseSync,
  row:
    | {
        id: number | bigint;
        name: string;
        category: string;
        total_quantity: number | bigint;
        unavailable_quantity: number | bigint;
        active: number | bigint;
        notes: string | null;
        updated_at: string;
      }
    | undefined,
): Equipment | undefined {
  if (!row) return undefined;
  const checkedOutQuantity = totalsByEquipment(db, Number(row.id)).checkedOutQuantity;
  const totalQuantity = Number(row.total_quantity);
  const unavailableQuantity = Number(row.unavailable_quantity);
  return {
    id: Number(row.id),
    name: row.name,
    category: row.category,
    totalQuantity,
    unavailableQuantity,
    checkedOutQuantity,
    availableQuantity: totalQuantity - unavailableQuantity - checkedOutQuantity,
    active: Boolean(row.active),
    notes: row.notes,
    updatedAt: row.updated_at,
  };
}

const EQUIPMENT_COLUMNS =
  "id, name, category, total_quantity, unavailable_quantity, active, notes, updated_at";

function migrate(db: DatabaseSync): void {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = DELETE;
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const migration = db
    .prepare("SELECT version FROM schema_migrations WHERE version = 1")
    .get();
  if (!migration) {
    db.exec(`
      CREATE TABLE equipment (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 100),
        category TEXT NOT NULL CHECK(length(trim(category)) BETWEEN 1 AND 80),
        total_quantity INTEGER NOT NULL CHECK(total_quantity >= 1),
        unavailable_quantity INTEGER NOT NULL DEFAULT 0 CHECK(unavailable_quantity >= 0),
        active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0, 1)),
        notes TEXT CHECK(notes IS NULL OR length(notes) <= 500),
        updated_at TEXT NOT NULL
      );
      CREATE TABLE loans (
        id INTEGER PRIMARY KEY,
        issued_at TEXT NOT NULL,
        responsible TEXT NOT NULL CHECK(length(trim(responsible)) BETWEEN 1 AND 120),
        room TEXT,
        notes TEXT,
        created_at TEXT NOT NULL
      );
      CREATE TABLE loan_items (
        id INTEGER PRIMARY KEY,
        loan_id INTEGER NOT NULL REFERENCES loans(id),
        equipment_id INTEGER NOT NULL REFERENCES equipment(id),
        quantity INTEGER NOT NULL CHECK(quantity > 0),
        UNIQUE(loan_id, equipment_id)
      );
      CREATE TABLE returns (
        id INTEGER PRIMARY KEY,
        loan_id INTEGER NOT NULL REFERENCES loans(id),
        returned_at TEXT NOT NULL,
        notes TEXT
      );
      CREATE TABLE return_items (
        id INTEGER PRIMARY KEY,
        return_id INTEGER NOT NULL REFERENCES returns(id),
        loan_item_id INTEGER NOT NULL REFERENCES loan_items(id),
        quantity INTEGER NOT NULL CHECK(quantity > 0)
      );
      CREATE TABLE reservations (
        id INTEGER PRIMARY KEY,
        reserved_for TEXT NOT NULL,
        responsible TEXT NOT NULL CHECK(length(trim(responsible)) BETWEEN 1 AND 120),
        room TEXT,
        notes TEXT,
        status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned', 'cancelled'))
      );
      CREATE TABLE reservation_items (
        id INTEGER PRIMARY KEY,
        reservation_id INTEGER NOT NULL REFERENCES reservations(id),
        equipment_id INTEGER NOT NULL REFERENCES equipment(id),
        quantity INTEGER NOT NULL CHECK(quantity > 0),
        UNIQUE(reservation_id, equipment_id)
      );
      CREATE TABLE app_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE INDEX idx_loan_items_equipment ON loan_items(equipment_id);
      CREATE INDEX idx_returns_loan ON returns(loan_id);
      CREATE INDEX idx_reservations_reserved_for ON reservations(reserved_for);
      INSERT INTO schema_migrations(version, applied_at)
      VALUES (1, '${new Date().toISOString()}');
    `);
  }
}

function seedFictionalSampleData(db: DatabaseSync): void {
  const alreadySeeded = db
    .prepare("SELECT value FROM app_meta WHERE key = 'demo_seed_completed'")
    .get();
  if (alreadySeeded) return;

  if (asNumber(db.prepare("SELECT COUNT(*) AS count FROM equipment").get()?.count) === 0) {
    const now = new Date();
    const issuedAt = new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString();
    const returnedAt = new Date(now.getTime() - 90 * 60 * 1000).toISOString();
    const insertEquipment = db.prepare(
      `INSERT INTO equipment
       (name, category, total_quantity, unavailable_quantity, active, notes, updated_at)
       VALUES (?, ?, ?, ?, 1, ?, ?)`,
    );
    const laptopId = idFrom(
      insertEquipment.run(
        "Notebook",
        "Informática",
        32,
        2,
        "Registro fictício de demonstração.",
        now.toISOString(),
      ),
    );
    const tabletId = idFrom(
      insertEquipment.run(
        "Tablet",
        "Informática",
        24,
        1,
        "Registro fictício de demonstração.",
        now.toISOString(),
      ),
    );
    insertEquipment.run(
      "Projetor",
      "Audiovisual",
      8,
      1,
      "Registro fictício de demonstração.",
      now.toISOString(),
    );
    const loanId = idFrom(
      db
        .prepare(
          `INSERT INTO loans(issued_at, responsible, room, notes, created_at)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .run(
          issuedAt,
          "Professora Ana (fictícia)",
          "Sala 8A",
          "Dado fictício para demonstrar empréstimos e devoluções.",
          issuedAt,
        ),
    );
    const insertLoanItem = db.prepare(
      "INSERT INTO loan_items(loan_id, equipment_id, quantity) VALUES (?, ?, ?)",
    );
    const laptopItemId = idFrom(insertLoanItem.run(loanId, laptopId, 3));
    insertLoanItem.run(loanId, tabletId, 2);
    const returnId = idFrom(
      db
        .prepare("INSERT INTO returns(loan_id, returned_at, notes) VALUES (?, ?, ?)")
        .run(loanId, returnedAt, "Devolução parcial fictícia."),
    );
    db.prepare(
      "INSERT INTO return_items(return_id, loan_item_id, quantity) VALUES (?, ?, ?)",
    ).run(returnId, laptopItemId, 1);
  }
  db.prepare("INSERT INTO app_meta(key, value) VALUES ('demo_seed_completed', 'true')").run();
}

export function createEquipmentStore(
  dbPath = process.env.EQUIPMENT_DB_PATH ??
    path.resolve(process.cwd(), "data", "equipamentos-escolares.sqlite"),
  options: { seed?: boolean } = {},
) {
  mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  migrate(db);
  if (options.seed !== false) seedFictionalSampleData(db);

  function transaction<T>(operation: () => T): T {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = operation();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  function getEquipment(id: number): Equipment | undefined {
    const row = db
      .prepare(`SELECT ${EQUIPMENT_COLUMNS} FROM equipment WHERE id = ?`)
      .get(id) as Parameters<typeof equipmentFromRow>[1];
    return equipmentFromRow(db, row);
  }

  function getLoan(id: number): Loan | undefined {
    const row = db
      .prepare("SELECT id, issued_at, responsible, room, notes FROM loans WHERE id = ?")
      .get(id) as
      | {
          id: number | bigint;
          issued_at: string;
          responsible: string;
          room: string | null;
          notes: string | null;
        }
      | undefined;
    if (!row) return undefined;
    const rows = db
      .prepare(
        `SELECT li.id AS loan_item_id, li.equipment_id, e.name AS equipment_name, li.quantity,
                COALESCE((SELECT SUM(ri.quantity) FROM return_items ri
                          WHERE ri.loan_item_id = li.id), 0) AS returned_quantity
         FROM loan_items li
         JOIN equipment e ON e.id = li.equipment_id
         WHERE li.loan_id = ?
         ORDER BY e.name`,
      )
      .all(id) as {
      loan_item_id: number | bigint;
      equipment_id: number | bigint;
      equipment_name: string;
      quantity: number | bigint;
      returned_quantity: number | bigint;
    }[];
    const items: LoanItem[] = rows.map((item) => {
      const quantity = Number(item.quantity);
      const returnedQuantity = Number(item.returned_quantity);
      return {
        equipmentId: Number(item.equipment_id),
        equipmentName: item.equipment_name,
        quantity,
        returnedQuantity,
        remainingQuantity: quantity - returnedQuantity,
      };
    });
    const totalIssued = items.reduce((sum, item) => sum + item.quantity, 0);
    const totalReturned = items.reduce((sum, item) => sum + item.returnedQuantity, 0);
    const totalRemaining = totalIssued - totalReturned;
    const status: Loan["status"] =
      totalRemaining === 0
        ? "returned"
        : totalReturned === 0
          ? "open"
          : "partial";
    return {
      id: Number(row.id),
      issuedAt: row.issued_at,
      responsible: row.responsible,
      room: row.room,
      notes: row.notes,
      status,
      items,
    };
  }

  function listMovements(filters: {
    from?: string;
    to?: string;
    equipmentId?: number;
    status?: string;
    responsible?: string;
  } = {}): Movement[] {
    const loanRows = db
      .prepare("SELECT id FROM loans ORDER BY issued_at DESC")
      .all() as { id: number | bigint }[];
    const movements: Movement[] = [];
    for (const loanRow of loanRows) {
      const loan = getLoan(Number(loanRow.id));
      if (!loan) continue;
      for (const item of loan.items) {
        movements.push({
          id: `withdrawal-${loan.id}-${item.equipmentId}`,
          loanId: loan.id,
          kind: "withdrawal",
          occurredAt: loan.issuedAt,
          responsible: loan.responsible,
          room: loan.room,
          equipmentId: item.equipmentId,
          equipmentName: item.equipmentName,
          quantity: item.quantity,
          notes: loan.notes,
          status: loan.status,
          remainingQuantity: item.remainingQuantity,
        });
      }
      const returnRows = db
        .prepare(
          `SELECT ri.id AS return_item_id, ri.quantity, r.returned_at, r.notes,
                  li.equipment_id, e.name AS equipment_name
           FROM returns r
           JOIN return_items ri ON ri.return_id = r.id
           JOIN loan_items li ON li.id = ri.loan_item_id
           JOIN equipment e ON e.id = li.equipment_id
           WHERE r.loan_id = ?
           ORDER BY r.returned_at DESC`,
        )
        .all(loan.id) as {
        return_item_id: number | bigint;
        quantity: number | bigint;
        returned_at: string;
        notes: string | null;
        equipment_id: number | bigint;
        equipment_name: string;
      }[];
      for (const returned of returnRows) {
        movements.push({
          id: `return-${Number(returned.return_item_id)}`,
          loanId: loan.id,
          kind: "return",
          occurredAt: returned.returned_at,
          responsible: loan.responsible,
          room: loan.room,
          equipmentId: Number(returned.equipment_id),
          equipmentName: returned.equipment_name,
          quantity: Number(returned.quantity),
          notes: returned.notes,
          status: loan.status,
          remainingQuantity:
            loan.items.find((item) => item.equipmentId === Number(returned.equipment_id))
              ?.remainingQuantity ?? 0,
        });
      }
    }

    const needle = filters.responsible?.trim().toLocaleLowerCase("pt-BR");
    return movements
      .filter((movement) => {
        const date = movement.occurredAt.slice(0, 10);
        if (filters.from && date < filters.from) return false;
        if (filters.to && date > filters.to) return false;
        if (filters.equipmentId && movement.equipmentId !== filters.equipmentId) return false;
        if (
          filters.status &&
          filters.status !== "all" &&
          movement.status !== filters.status &&
          movement.kind !== filters.status
        ) {
          return false;
        }
        if (needle && !movement.responsible.toLocaleLowerCase("pt-BR").includes(needle)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  }

  function reservationsWithWarnings(): Reservation[] {
    const reservationRows = db
      .prepare(
        `SELECT id, reserved_for, responsible, room, notes, status
         FROM reservations ORDER BY reserved_for ASC`,
      )
      .all() as {
      id: number | bigint;
      reserved_for: string;
      responsible: string;
      room: string | null;
      notes: string | null;
      status: "planned" | "cancelled";
    }[];

    return reservationRows.map((row) => {
      const id = Number(row.id);
      const items = db
        .prepare(
          `SELECT ri.equipment_id, ri.quantity, e.name
           FROM reservation_items ri
           JOIN equipment e ON e.id = ri.equipment_id
           WHERE ri.reservation_id = ?`,
        )
        .all(id) as {
        equipment_id: number | bigint;
        quantity: number | bigint;
        name: string;
      }[];
      return {
        id,
        reservedFor: row.reserved_for,
        responsible: row.responsible,
        room: row.room,
        notes: row.notes,
        status: row.status,
        items: items.map((item) => {
          const equipmentId = Number(item.equipment_id);
          const quantity = Number(item.quantity);
          const availableQuantity = getEquipment(equipmentId)?.availableQuantity ?? 0;
          const sameDayReservations = db
            .prepare(
              `SELECT COALESCE(SUM(ri.quantity), 0) AS quantity
               FROM reservation_items ri
               JOIN reservations r ON r.id = ri.reservation_id
               WHERE ri.equipment_id = ? AND r.id != ? AND r.status = 'planned'
                 AND date(r.reserved_for) = date(?)`,
            )
            .get(equipmentId, id, row.reserved_for) as { quantity?: number | bigint } | undefined;
          const plannedWithOthers =
            quantity + (row.status === "planned" ? asNumber(sameDayReservations?.quantity) : 0);
          return {
            equipmentId,
            equipmentName: item.name,
            quantity,
            availableQuantity,
            mayExceedAvailability:
              row.status === "planned" && plannedWithOthers > availableQuantity,
          };
        }),
      };
    });
  }

  return {
    close: () => db.close(),
    listEquipment(search = "", activeOnly = false): Equipment[] {
      const pattern = `%${search.trim()}%`;
      const rows = db
        .prepare(
          `SELECT ${EQUIPMENT_COLUMNS} FROM equipment
           WHERE (? = 0 OR active = 1)
             AND (? = '%%' OR lower(name || ' ' || category) LIKE lower(?))
           ORDER BY active DESC, category, name`,
        )
        .all(activeOnly ? 1 : 0, pattern, pattern) as Parameters<
        typeof equipmentFromRow
      >[1][];
      return rows.map((row) => equipmentFromRow(db, row)!).filter(Boolean);
    },
    getEquipment,
    createEquipment(input: EquipmentInput): Equipment {
      const unavailable = input.unavailableQuantity ?? 0;
      if (input.totalQuantity < 1 || unavailable < 0 || unavailable > input.totalQuantity) {
        throw new InventoryError("Confira as quantidades informadas.");
      }
      const now = new Date().toISOString();
      const result = db
        .prepare(
          `INSERT INTO equipment
           (name, category, total_quantity, unavailable_quantity, notes, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run(
          input.name.trim(),
          input.category.trim(),
          input.totalQuantity,
          unavailable,
          input.notes ?? null,
          now,
        );
      return getEquipment(idFrom(result))!;
    },
    updateEquipment(id: number, input: EquipmentUpdate): Equipment {
      const current = getEquipment(id);
      if (!current) throw new InventoryError("Equipamento não encontrado.", 404);
      const nextTotal = input.totalQuantity ?? current.totalQuantity;
      const nextUnavailable = input.unavailableQuantity ?? current.unavailableQuantity;
      const nextActive = input.active ?? current.active;
      if (
        nextTotal < 1 ||
        nextUnavailable < 0 ||
        nextTotal < nextUnavailable + current.checkedOutQuantity
      ) {
        throw new InventoryError(
          "A quantidade total deve cobrir os empréstimos em aberto e os itens indisponíveis.",
        );
      }
      if (!nextActive && current.checkedOutQuantity > 0) {
        throw new InventoryError(
          "Devolva os equipamentos emprestados antes de desativar este tipo.",
        );
      }
      db.prepare(
        `UPDATE equipment
         SET name = ?, category = ?, total_quantity = ?, unavailable_quantity = ?,
             active = ?, notes = ?, updated_at = ?
         WHERE id = ?`,
      ).run(
        input.name?.trim() ?? current.name,
        input.category?.trim() ?? current.category,
        nextTotal,
        nextUnavailable,
        nextActive ? 1 : 0,
        input.notes === undefined ? current.notes : input.notes,
        new Date().toISOString(),
        id,
      );
      return getEquipment(id)!;
    },
    listLoans(status = "all", responsible = ""): Loan[] {
      const rows = db.prepare("SELECT id FROM loans ORDER BY issued_at DESC").all() as {
        id: number | bigint;
      }[];
      const needle = responsible.trim().toLocaleLowerCase("pt-BR");
      return rows
        .map((row) => getLoan(Number(row.id)))
        .filter((loan): loan is Loan => Boolean(loan))
        .filter(
          (loan) =>
            (status === "all" || loan.status === status) &&
            (!needle || loan.responsible.toLocaleLowerCase("pt-BR").includes(needle)),
        );
    },
    getLoan,
    createLoan(input: LoanInput): Loan {
      const quantities = new Map<number, number>();
      for (const item of input.items) {
        quantities.set(item.equipmentId, (quantities.get(item.equipmentId) ?? 0) + item.quantity);
      }
      return transaction(() => {
        for (const [equipmentId, quantity] of quantities) {
          const equipment = getEquipment(equipmentId);
          if (!equipment || !equipment.active) {
            throw new InventoryError("Um dos equipamentos não está ativo.");
          }
          if (quantity > equipment.availableQuantity) {
            throw new InventoryError(
              `Disponibilidade insuficiente para ${equipment.name}: há ${equipment.availableQuantity} disponível(is).`,
            );
          }
        }
        const now = new Date().toISOString();
        const loanId = idFrom(
          db
            .prepare(
              `INSERT INTO loans(issued_at, responsible, room, notes, created_at)
               VALUES (?, ?, ?, ?, ?)`,
            )
            .run(now, input.responsible.trim(), input.room ?? null, input.notes ?? null, now),
        );
        const insert = db.prepare(
          "INSERT INTO loan_items(loan_id, equipment_id, quantity) VALUES (?, ?, ?)",
        );
        for (const [equipmentId, quantity] of quantities) {
          insert.run(loanId, equipmentId, quantity);
        }
        return getLoan(loanId)!;
      });
    },
    createReturn(loanId: number, input: ReturnInput): Loan {
      const quantities = new Map<number, number>();
      for (const item of input.items) {
        quantities.set(item.equipmentId, (quantities.get(item.equipmentId) ?? 0) + item.quantity);
      }
      return transaction(() => {
        const loan = getLoan(loanId);
        if (!loan) throw new InventoryError("Empréstimo não encontrado.", 404);
        for (const [equipmentId, quantity] of quantities) {
          const item = loan.items.find((candidate) => candidate.equipmentId === equipmentId);
          if (!item || quantity > item.remainingQuantity) {
            throw new InventoryError(
              "A devolução não pode ultrapassar a quantidade pendente deste empréstimo.",
            );
          }
        }
        const returnedAt = new Date().toISOString();
        const returnId = idFrom(
          db
            .prepare("INSERT INTO returns(loan_id, returned_at, notes) VALUES (?, ?, ?)")
            .run(loanId, returnedAt, input.notes ?? null),
        );
        const insert = db.prepare(
          `INSERT INTO return_items(return_id, loan_item_id, quantity)
           SELECT ?, id, ? FROM loan_items WHERE loan_id = ? AND equipment_id = ?`,
        );
        for (const [equipmentId, quantity] of quantities) {
          insert.run(returnId, quantity, loanId, equipmentId);
        }
        return getLoan(loanId)!;
      });
    },
    listMovements,
    dashboard() {
      const equipment = this.listEquipment("", true);
      const totalRegistered = equipment.reduce((sum, item) => sum + item.totalQuantity, 0);
      const totalAvailable = equipment.reduce((sum, item) => sum + item.availableQuantity, 0);
      const totalCheckedOut = equipment.reduce((sum, item) => sum + item.checkedOutQuantity, 0);
      const totalUnavailable = equipment.reduce(
        (sum, item) => sum + item.unavailableQuantity,
        0,
      );
      const movements = listMovements();
      const today = new Date();
      const weeklyMovements = Array.from({ length: 7 }, (_, index) => {
        const day = new Date(today);
        day.setUTCDate(day.getUTCDate() - (6 - index));
        const date = day.toISOString().slice(0, 10);
        const daysMovements = movements.filter((movement) => movement.occurredAt.slice(0, 10) === date);
        return {
          date,
          withdrawals: daysMovements
            .filter((movement) => movement.kind === "withdrawal")
            .reduce((sum, movement) => sum + movement.quantity, 0),
          returns: daysMovements
            .filter((movement) => movement.kind === "return")
            .reduce((sum, movement) => sum + movement.quantity, 0),
        };
      });
      return {
        totalRegistered,
        totalAvailable,
        totalCheckedOut,
        totalUnavailable,
        equipmentCount: equipment.length,
        recentMovements: movements.slice(0, 8),
        weeklyMovements,
        equipmentUsage: equipment
          .filter((item) => item.checkedOutQuantity > 0 || item.availableQuantity > 0)
          .sort((a, b) => b.checkedOutQuantity - a.checkedOutQuantity)
          .slice(0, 8)
          .map((item) => ({
            equipmentId: item.id,
            equipmentName: item.name,
            checkedOutQuantity: item.checkedOutQuantity,
            availableQuantity: item.availableQuantity,
          })),
      };
    },
    listReservations: reservationsWithWarnings,
    createReservation(input: ReservationInput): Reservation {
      const quantities = new Map<number, number>();
      for (const item of input.items) {
        quantities.set(item.equipmentId, (quantities.get(item.equipmentId) ?? 0) + item.quantity);
      }
      const reservationId = transaction(() => {
        for (const equipmentId of quantities.keys()) {
          const equipment = getEquipment(equipmentId);
          if (!equipment || !equipment.active) {
            throw new InventoryError("Um dos equipamentos não está ativo.");
          }
        }
        const id = idFrom(
          db
            .prepare(
              `INSERT INTO reservations(reserved_for, responsible, room, notes)
               VALUES (?, ?, ?, ?)`,
            )
            .run(
              new Date(input.reservedFor).toISOString(),
              input.responsible.trim(),
              input.room ?? null,
              input.notes ?? null,
            ),
        );
        const insert = db.prepare(
          "INSERT INTO reservation_items(reservation_id, equipment_id, quantity) VALUES (?, ?, ?)",
        );
        for (const [equipmentId, quantity] of quantities) {
          insert.run(id, equipmentId, quantity);
        }
        return id;
      });
      return reservationsWithWarnings().find((reservation) => reservation.id === reservationId)!;
    },
    cancelReservation(id: number): Reservation {
      const existing = reservationsWithWarnings().find((reservation) => reservation.id === id);
      if (!existing) throw new InventoryError("Reserva não encontrada.", 404);
      db.prepare("UPDATE reservations SET status = 'cancelled' WHERE id = ?").run(id);
      return reservationsWithWarnings().find((reservation) => reservation.id === id)!;
    },
  };
}

export const equipmentStore = createEquipmentStore(undefined, {
  seed: process.env.EQUIPMENT_SEED_DEMO !== "false",
});
