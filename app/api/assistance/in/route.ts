import { odooAuthenticate } from "@/utils/odoo";
import { type NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    // 1. Obtener el ID del empleado desde el cuerpo de la petición
    const { userId } = await req.json();

    // 2. Generar fecha y hora actual en formato UTC (Requerido por Odoo)
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");

    // Construimos el string YYYY-MM-DD HH:MM:SS en UTC
    const checkInUTC =
      `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(
        now.getUTCDate()
      )} ` +
      `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(
        now.getUTCSeconds()
      )}`;

    // 3. Autenticación dinámica
    const auth = await odooAuthenticate();

    // 4. Variables de entorno
    const URL = process.env.NEXT_PUBLIC_ODOO_GENERAL; // https://renasur.odooperuerp.com/jsonrpc
    const DB = "renasur_test";
    const PASSWORD = process.env.NEXT_PUBLIC_PASSWORD_ODOO;

    if (!URL || !PASSWORD) {
      throw new Error(
        "Configuración de Odoo (URL o Password) no definida en el .env"
      );
    }

    // 5. Estructura JSON-RPC para crear el registro de asistencia
    const jsonSummary = {
      jsonrpc: "2.0",
      method: "call",
      params: {
        service: "object",
        method: "execute_kw",
        args: [
          DB,
          auth.uid, // UID obtenido dinámicamente
          PASSWORD, // Password del .env
          "hr.attendance", // Modelo de asistencias
          "create", // Método de creación
          [
            {
              employee_id: Number(userId), // Aseguramos que sea número
              check_in: checkInUTC, // Fecha en UTC
            },
          ],
        ],
      },
      id: Date.now(),
    };

    // 6. Petición a Odoo
    const response = await fetch(URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: auth.sid || "", // Pasamos la sesión para mayor estabilidad
      },
      body: JSON.stringify(jsonSummary),
    });

    const data = await response.json();

    // 7. Manejo de errores de Odoo
    if (data.error) {
      console.error(
        "Error en Check-in Odoo:",
        data.error.data || data.error.message
      );
      return NextResponse.json(
        {
          success: false,
          error: "No se pudo registrar la entrada",
          details: data.error.data?.message || data.error.message,
        },
        { status: 400 }
      );
    }

    // Odoo devuelve el ID del nuevo registro creado (importante para el Check-out)
    return NextResponse.json({
      success: true,
      id: data.result,
      message: "Entrada registrada exitosamente",
    });
  } catch (error) {
    console.error("Error in check-in route:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
