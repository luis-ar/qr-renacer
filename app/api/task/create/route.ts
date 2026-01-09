import { odooAuthenticate } from "@/utils/odoo";
import { type NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { id_proyecto, id_tarea, id_usuario, descripcion, horas, date } =
      await req.json();

    // 1. Autenticación dinámica (Caché implementada anteriormente)
    const auth = await odooAuthenticate();

    // 2. Variables de entorno
    const URL = process.env.NEXT_PUBLIC_ODOO_GENERAL; // https://renasur.odooperuerp.com/jsonrpc
    const DB = "renasur_test";
    const PASSWORD = process.env.NEXT_PUBLIC_PASSWORD_ODOO;

    // 3. Preparar la fecha actual en formato Odoo (YYYY-MM-DD)
    const today = new Date().toISOString().split("T")[0];

    // 4. Estructura JSON-RPC para crear el Timesheet
    const jsonSummary = {
      jsonrpc: "2.0",
      method: "call",
      params: {
        service: "object",
        method: "execute_kw",
        args: [
          DB,
          auth.uid,
          PASSWORD,
          "account.analytic.line", // Modelo de Hojas de Horas
          "create", // Método
          [
            {
              name: descripcion, // Descripción de la tarea
              project_id: Number(id_proyecto), // ID del proyecto (entero)
              task_id: Number(id_tarea), // ID de la tarea (entero)
              employee_id: Number(id_usuario), // ID del empleado (entero)
              unit_amount: Number(horas), // Cantidad de horas
              date: date, // Fecha de registro
            },
          ],
        ],
      },
      id: Date.now(),
    };

    // 5. Enviar a Odoo
    const response = await fetch(URL!, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: auth.sid || "",
      },
      body: JSON.stringify(jsonSummary),
    });

    const data = await response.json();

    if (data.error) {
      console.error(
        "Error al crear Timesheet:",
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

    // Odoo devuelve el ID del registro creado
    return NextResponse.json({
      success: true,
      id: data.result,
      message: "Hoja de horas guardada en Odoo",
    });
  } catch (error) {
    console.error("Error en timesheet route:", error);
    return NextResponse.json(
      { error: "Internal server error", details: String(error) },
      { status: 500 }
    );
  }
}
