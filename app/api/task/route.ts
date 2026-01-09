import { odooAuthenticate } from "@/utils/odoo";
import { type NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    // 1. Obtener el ID del empleado desde el cuerpo de la petición
    const { userId } = await req.json();
    const employeeId = Number(userId);

    if (isNaN(employeeId)) {
      return NextResponse.json(
        { error: "El userId debe ser un número válido" },
        { status: 400 }
      );
    }

    // 2. Autenticación dinámica para obtener el UID actual
    const auth = await odooAuthenticate();

    // 3. Variables de entorno (Configuradas en tu .env)
    const URL = process.env.NEXT_PUBLIC_ODOO_GENERAL; // https://renasur.odooperuerp.com/jsonrpc
    const DB = "renasur_test";
    const PASSWORD = process.env.NEXT_PUBLIC_PASSWORD_ODOO;

    if (!URL || !PASSWORD) {
      throw new Error(
        "Faltan variables de entorno NEXT_PUBLIC_ODOO o NEXT_PUBLIC_PASSWORD_ODOO"
      );
    }

    // 4. Estructura para buscar registros (search_read) en account.analytic.line
    const jsonSummary = {
      jsonrpc: "2.0",
      method: "call",
      params: {
        service: "object",
        method: "execute_kw",
        args: [
          DB,
          auth.uid, // UID obtenido dinámicamente
          PASSWORD, // Password desde el .env
          "account.analytic.line", // Modelo de partes de horas (timesheets)
          "search_read", // Método de búsqueda y lectura
          [
            [
              ["employee_id", "=", employeeId], // Filtro por ID de empleado
            ],
          ],
          {
            fields: [
              "date",
              "project_id",
              "task_id",
              "name",
              "unit_amount",
              "so_line",
            ],
            limit: 100,
          },
        ],
      },
      id: Date.now(), // ID único de transacción
    };

    // 5. Petición a Odoo
    const response = await fetch(URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: auth.sid || "", // Pasamos la sesión para mayor estabilidad
      },
      body: JSON.stringify(jsonSummary),
    });

    const data = await response.json();

    // 6. Manejo de errores de Odoo
    if (data.error) {
      console.error(
        "Error en búsqueda de Odoo:",
        data.error.data || data.error.message
      );
      return NextResponse.json(
        {
          success: false,
          error: data.error.message,
          details: data.error.data?.message,
        },
        { status: 400 }
      );
    }

    // data.result contiene el array de registros encontrados
    console.log("data.result", data.result);
    return NextResponse.json({
      success: true,
      data: data.result,
    });
  } catch (error) {
    console.error("Error in timesheet route:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
